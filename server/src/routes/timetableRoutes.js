import express from "express";

import {
    createTimetable,
    getTimetable,
    updateTimetable,
    deleteTimetable
} from "../controllers/timetableController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// All timetable operations require authentication

router.use(authMiddleware);

// CREATE
router.post("/", createTimetable);

// READ
router.get("/", getTimetable);

// UPDATE
router.put("/:id", updateTimetable);

// DELETE
router.delete("/:id", deleteTimetable);

export default router;