import express from "express";

import {
    sendLoginOTP,
    verifyStudentOTP,
    getCurrentSession,
    logoutStudent
} from "../controllers/authController.js";

import authMiddleware from "../middleware/authMiddleware.js";
import {
    sendOtpIpLimiter,
    sendOtpEmailLimiter,
    verifyOtpIpLimiter
} from "../middleware/rateLimitMiddleware.js";

const router = express.Router();

router.post("/send-otp", sendOtpIpLimiter, sendOtpEmailLimiter, sendLoginOTP);

router.post("/verify-otp", verifyOtpIpLimiter, verifyStudentOTP);

router.get("/me", authMiddleware, getCurrentSession);

router.post("/logout", authMiddleware, logoutStudent);

export default router;
