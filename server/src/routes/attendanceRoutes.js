import express from "express";

import {
    markAttendance,
    getAttendance,
    updateAttendance,
    deleteAttendance
} from "../controllers/attendanceController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// CREATE
router.post("/", authMiddleware, markAttendance);

// READ
router.get("/", authMiddleware, getAttendance);

// UPDATE
router.put("/:id", authMiddleware, updateAttendance);

// DELETE
router.delete("/:id", authMiddleware, deleteAttendance);

export default router;