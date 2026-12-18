
import User from "../models/User.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import OTPVerification from "../models/OTPVerification.js";

import {
    generateOTP,
    hashOTP,
    verifyOTP
} from "../utils/otpUtils.js";

import sendOTPEmail from "../utils/sendOTPEmail.js";
const OTP_EXPIRY_MS = 5 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const IIITDM_EMAIL_REGEX = /^[^\s@]+@iiitdm\.ac\.in$/;

// ==========================================
// 1. STUDENT REGISTRATION
// ==========================================

export const registerStudent = async (req, res) => {
    try {
        const { name, email, password } = req.body ?? {};

        // 1. Validate input
        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string" ||
            !name.trim() ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                message: "All fields are required"
            });
        }

        // 2. Normalize email
        const normalizedEmail = email.trim().toLowerCase();

        // 3. Validate college email
        if (!IIITDM_EMAIL_REGEX.test(normalizedEmail)) {
            return res.status(400).json({
                message: "Please use your IIITDM college email"
            });
        }

        // 4. Validate password
        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must contain at least 8 characters"
            });
        }

        // 5. Check existing user
        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                message: "Email already registered"
            });
        }

        // 6. Rate-limit OTP resends for active verification records
        const existingVerification = await OTPVerification.findOne({
            email: normalizedEmail
        });

        if (
            existingVerification &&
            existingVerification.expiresAt > new Date() &&
            Date.now() - existingVerification.updatedAt.getTime() < OTP_RESEND_COOLDOWN_MS
        ) {
            return res.status(429).json({
                message: "Please wait before requesting a new OTP"
            });
        }

        // 7. Generate OTP
        const otp = generateOTP();

        // 8. Hash OTP
        const otpHash = hashOTP(otp);

        // 9. Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        // 10. Set expiration (5 minutes)
        const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS);

        // 11. Store temporary verification details
        await OTPVerification.findOneAndUpdate(
            { email: normalizedEmail },
            {
                name: name.trim(),
                email: normalizedEmail,
                password: hashedPassword,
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

        // 12. Send OTP email
        try {
            await sendOTPEmail(normalizedEmail, otp);
        } catch (emailError) {
            await OTPVerification.deleteOne({
                email: normalizedEmail,
                otpHash
            });

            console.error("Email Error:", emailError);

            return res.status(500).json({
                message: "Unable to send verification email"
            });
        }

        return res.status(200).json({
            message: "OTP sent successfully. Please verify your email."
        });

    } catch (error) {
        console.error("Registration Error:", error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};

export const verifyStudentOTP = async (req, res) => {
    try {
        const { email, otp } = req.body ?? {};

        // 1. Validate input
        if (
            typeof email !== "string" ||
            typeof otp !== "string" ||
            !email.trim() ||
            !otp.trim()
        ) {
            return res.status(400).json({
                message: "Email and OTP are required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const trimmedOtp = otp.trim();

        // 2. Find temporary verification record
        const verification = await OTPVerification.findOne({
            email: normalizedEmail
        });

        if (!verification) {
            return res.status(404).json({
                message: "OTP not found or expired. Please register again."
            });
        }

        // 3. Check expiration explicitly (independent of MongoDB TTL deletion)
        if (verification.expiresAt <= new Date()) {
            await OTPVerification.deleteOne({
                _id: verification._id
            });

            return res.status(400).json({
                message: "OTP has expired. Please request a new one."
            });
        }

        // 4. Limit incorrect attempts
        if (verification.attempts >= MAX_OTP_ATTEMPTS) {
            await OTPVerification.deleteOne({
                _id: verification._id
            });

            return res.status(429).json({
                message: "Too many incorrect attempts. Please register again."
            });
        }

        // 5. Verify OTP using timing-safe comparison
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
                await OTPVerification.deleteOne({
                    _id: verification._id
                });

                return res.status(429).json({
                    message: "Too many incorrect attempts. Please register again."
                });
            }

            return res.status(400).json({
                message: "Invalid OTP"
            });
        }

        // 6. Atomically consume the OTP record to prevent reuse and concurrent verification races
        const consumedVerification = await OTPVerification.findOneAndDelete({
            _id: verification._id,
            otpHash: verification.otpHash,
            expiresAt: { $gt: new Date() },
            attempts: { $lt: MAX_OTP_ATTEMPTS }
        });

        if (!consumedVerification) {
            const existingUser = await User.findOne({
                email: normalizedEmail
            });

            if (existingUser) {
                return res.status(409).json({
                    message: "Email already registered"
                });
            }

            return res.status(404).json({
                message: "OTP not found or expired. Please register again."
            });
        }

        // 7. Check whether user already exists
        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                message: "Email already registered"
            });
        }

        // 8. Create verified user
        const newUser = await User.create({
            name: consumedVerification.name,
            email: consumedVerification.email,
            password: consumedVerification.password,
            role: "student",
            isEmailVerified: true
        });

        return res.status(201).json({
            message: "Email verified and student registered successfully",
            user: {
                id: newUser._id,
                name: newUser.name,
                email: newUser.email,
                role: newUser.role,
                isEmailVerified: newUser.isEmailVerified
            }
        });

    } catch (error) {
        if (error?.code === 11000) {
            return res.status(409).json({
                message: "Email already registered"
            });
        }

        console.error("OTP Verification Error:", error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};

// ==========================================
// 2. STUDENT LOGIN
// ==========================================

export const loginStudent = async (req, res) => {
    try {
        const { email, password } = req.body ?? {};

        // Validate input
        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        // Find user
        const user = await User.findOne({
            email: email.trim().toLowerCase()
        });

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        // Compare passwords
        const isPasswordCorrect = await bcrypt.compare(
            password,
            user.password
        );

        if (!isPasswordCorrect) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        // Reject unverified accounts
        if (!user.isEmailVerified) {
            return res.status(403).json({
                message: "Please verify your email before logging in"
            });
        }

        // Generate JWT
        const token = jwt.sign(
            {
                id: user._id,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "1d"
            }
        );

        // Return response
        return res.status(200).json({
            message: "Login successful",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error("Login Error:", error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};
