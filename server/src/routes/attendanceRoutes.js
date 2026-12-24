import express from "express";

import {
    markAttendance,
    getAttendance
} from "../controllers/attendanceController.js";

import {
    saveAttendanceSettings,
    getAttendanceSettings,
    getAttendanceAnalytics
} from "../controllers/attendanceAnalyticsController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Existing attendance APIs
router.post("/", authMiddleware, markAttendance);

router.get("/", authMiddleware, getAttendance);

// Attendance settings APIs
router.post(
    "/settings",
    authMiddleware,
    saveAttendanceSettings
);

router.get(
    "/settings",
    authMiddleware,
    getAttendanceSettings
);

// Attendance analytics API
router.get(
    "/analytics",
    authMiddleware,
    getAttendanceAnalytics
);

export default router;