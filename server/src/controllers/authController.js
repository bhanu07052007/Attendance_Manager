import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import OTPVerification from "../models/OTPVerification.js";
import Session from "../models/Session.js";

import {
    generateOTP,
    hashOTP,
    verifyOTP
} from "../utils/otpUtils.js";

import sendOTPEmail from "../utils/sendOTPEmail.js";

const OTP_EXPIRY_MS = 5 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

// Session policy:
// - Remember Me CHECKED: 7 days exact (localStorage + 7d JWT + 7d server session)
// - Remember Me UNCHECKED: 12 hours max (sessionStorage + 12h JWT + 12h server session)
const REMEMBER_ME_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
const SESSION_DURATION_MS = 12 * 60 * 60 * 1000;

// Accept any valid local part ending strictly with @iiitdm.ac.in
const IIITDM_EMAIL_REGEX = /^[^\s@]+@iiitdm\.ac\.in$/;

const normalizeCollegeEmail = (email) => email.trim().toLowerCase();

// ==========================================
// 1. SEND LOGIN / REGISTRATION OTP
// ==========================================

export const sendLoginOTP = async (req, res) => {
    try {
        const { email, name } = req.body ?? {};

        if (typeof email !== "string" || !email.trim()) {
            return res.status(400).json({
                success: false,
                message: "College email is required"
            });
        }

        const normalizedEmail = normalizeCollegeEmail(email);

        if (!IIITDM_EMAIL_REGEX.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Only official @iiitdm.ac.in email addresses are accepted"
            });
        }

        const existingUser = await User.findOne({ email: normalizedEmail });
        const isNewUser = !existingUser;
        const providedName = typeof name === "string" ? name.trim() : "";

        if (isNewUser && !providedName) {
            return res.status(400).json({
                success: false,
                requiresName: true,
                message: "New account detected. Please enter your full name to receive your OTP."
            });
        }

        // Enforce 60-second resend cooldown for active verification records
        const existingVerification = await OTPVerification.findOne({
            email: normalizedEmail
        });

        if (
            existingVerification &&
            existingVerification.expiresAt > new Date() &&
            Date.now() - existingVerification.updatedAt.getTime() < OTP_RESEND_COOLDOWN_MS
        ) {
            const retryAfterSeconds = Math.ceil(
                (OTP_RESEND_COOLDOWN_MS - (Date.now() - existingVerification.updatedAt.getTime())) / 1000
            );
            res.setHeader("Retry-After", String(retryAfterSeconds));
            return res.status(429).json({
                success: false,
                retryAfterSeconds,
                message: `Please wait ${retryAfterSeconds} seconds before requesting a new OTP`
            });
        }

        const otp = generateOTP();
        const otpHash = hashOTP(otp);
        const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS);

        await OTPVerification.findOneAndUpdate(
            { email: normalizedEmail },
            {
                name: existingUser ? existingUser.name : providedName,
                email: normalizedEmail,
                otpHash,
                expiresAt,
                attempts: 0
            },
            {
                upsert: true,
                new: true,
                runValidators: true,
                setDefaultsOnInsert: true
            }
        );

        try {
            await sendOTPEmail(normalizedEmail, otp);
        } catch (emailError) {
            await OTPVerification.deleteOne({
                email: normalizedEmail,
                otpHash
            });

            console.error("Email Error:", emailError?.message || "Failed to send verification email");

            return res.status(500).json({
                success: false,
                message: "Unable to send verification email"
            });
        }

        return res.status(200).json({
            success: true,
            isNewUser,
            message: "OTP sent successfully. Please check your college email."
        });

    } catch (error) {
        console.error("Send OTP Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// ==========================================
// 2. VERIFY OTP & CREATE SERVER SESSION + JWT
// ==========================================

export const verifyStudentOTP = async (req, res) => {
    try {
        const { email, otp, rememberMe } = req.body ?? {};

        if (
            typeof email !== "string" ||
            typeof otp !== "string" ||
            !email.trim() ||
            !otp.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Email and OTP are required"
            });
        }

        const normalizedEmail = normalizeCollegeEmail(email);

        if (!IIITDM_EMAIL_REGEX.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Only official @iiitdm.ac.in email addresses are accepted"
            });
        }

        const trimmedOtp = otp.trim();

        const verification = await OTPVerification.findOne({
            email: normalizedEmail
        });

        if (!verification) {
            return res.status(404).json({
                success: false,
                message: "OTP not found or expired. Please request a new OTP."
            });
        }

        if (verification.expiresAt <= new Date()) {
            await OTPVerification.deleteOne({ _id: verification._id });

            return res.status(400).json({
                success: false,
                message: "OTP has expired. Please request a new OTP."
            });
        }

        if (verification.attempts >= MAX_OTP_ATTEMPTS) {
            await OTPVerification.deleteOne({ _id: verification._id });

            return res.status(429).json({
                success: false,
                message: "Too many incorrect attempts. Please request a new OTP."
            });
        }

        const isValidOTP = verifyOTP(trimmedOtp, verification.otpHash);

        if (!isValidOTP) {
            const updated = await OTPVerification.findOneAndUpdate(
                {
                    _id: verification._id,
                    otpHash: verification.otpHash
                },
                {
                    $inc: { attempts: 1 }
                },
                { new: true }
            );

            if (updated && updated.attempts >= MAX_OTP_ATTEMPTS) {
                await OTPVerification.deleteOne({ _id: verification._id });

                return res.status(429).json({
                    success: false,
                    message: "Too many incorrect attempts. Please request a new OTP."
                });
            }

            const remainingAttempts = updated
                ? Math.max(0, MAX_OTP_ATTEMPTS - updated.attempts)
                : 0;

            return res.status(400).json({
                success: false,
                remainingAttempts,
                message: `Invalid OTP. ${remainingAttempts} ${remainingAttempts === 1 ? "attempt" : "attempts"} remaining.`
            });
        }

        // Atomically consume the OTP record so it cannot be reused
        const consumedVerification = await OTPVerification.findOneAndDelete({
            _id: verification._id,
            otpHash: verification.otpHash,
            expiresAt: { $gt: new Date() },
            attempts: { $lt: MAX_OTP_ATTEMPTS }
        });

        if (!consumedVerification) {
            return res.status(404).json({
                success: false,
                message: "OTP not found or expired. Please request a new OTP."
            });
        }

        let user = await User.findOne({ email: normalizedEmail });

        if (!user) {
            const fallbackName =
                consumedVerification.name?.trim() ||
                normalizedEmail.split("@")[0];

            user = await User.create({
                name: fallbackName,
                email: normalizedEmail,
                role: "student",
                isEmailVerified: true
            });
        } else if (!user.isEmailVerified) {
            user.isEmailVerified = true;
            await user.save();
        }

        const isPersistent = Boolean(rememberMe);
        const durationMs = isPersistent ? REMEMBER_ME_DURATION_MS : SESSION_DURATION_MS;
        const expiresIn = isPersistent ? "7d" : "12h";
        const jti = crypto.randomUUID();
        const expiresAt = new Date(Date.now() + durationMs);

        // Track session server-side to support immediate logout revocation & strict expiry
        await Session.create({
            jti,
            student: user._id,
            rememberMe: isPersistent,
            expiresAt
        });

        const token = jwt.sign(
            {
                id: user._id,
                role: user.role,
                jti,
                rememberMe: isPersistent
            },
            process.env.JWT_SECRET,
            {
                algorithm: "HS256",
                expiresIn
            }
        );

        return res.status(200).json({
            success: true,
            message: "Authentication successful",
            token,
            expiresAt: expiresAt.toISOString(),
            rememberMe: isPersistent,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                isEmailVerified: user.isEmailVerified
            }
        });

    } catch (error) {
        if (error?.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Account conflict. Please try verifying again."
            });
        }

        console.error("OTP Verification Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// ==========================================
// 3. GET CURRENT VERIFIED SESSION
// ==========================================

export const getCurrentSession = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select("-password").lean();

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "User account not found."
            });
        }

        return res.status(200).json({
            success: true,
            rememberMe: Boolean(req.session?.rememberMe),
            expiresAt: req.session?.expiresAt ? new Date(req.session.expiresAt).toISOString() : null,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                isEmailVerified: user.isEmailVerified
            }
        });
    } catch (error) {
        console.error("Get Session Error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// ==========================================
// 4. LOGOUT (IMMEDIATE SERVER-SIDE REVOCATION)
// ==========================================

export const logoutStudent = async (req, res) => {
    try {
        if (req.user?.jti) {
            await Session.findOneAndUpdate(
                {
                    jti: req.user.jti,
                    student: req.user.id,
                    revokedAt: null
                },
                {
                    $set: { revokedAt: new Date() }
                }
            );
        }

        return res.status(200).json({
            success: true,
            message: "Logged out successfully. Session revoked."
        });
    } catch (error) {
        console.error("Logout Error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};
