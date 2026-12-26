import express from "express";

import {
    markAttendance,
    getAttendance,
    updateAttendance,
    deleteAttendance,
    getPendingAttendance
} from "../controllers/attendanceController.js";

import {
    saveAttendanceSettings,
    getAttendanceSettings,
    getAttendanceAnalytics
} from "../controllers/attendanceAnalyticsController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Pending attendance reminders API
router.get("/pending", authMiddleware, getPendingAttendance);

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

// Attendance CRUD APIs
router.post("/", authMiddleware, markAttendance);

router.get("/", authMiddleware, getAttendance);

router.put("/:id", authMiddleware, updateAttendance);

router.delete("/:id", authMiddleware, deleteAttendance);

export default router;
