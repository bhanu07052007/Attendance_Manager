import express from "express";

import {
    registerStudent,
    loginStudent,
    verifyStudentOTP
} from "../controllers/authController.js";

const router = express.Router();

router.post("/register", registerStudent);

router.post("/verify-otp", verifyStudentOTP);

router.post("/login", loginStudent);

export default router;