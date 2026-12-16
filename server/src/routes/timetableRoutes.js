import express from "express";

import {
    addTimetable,
    getTimetable
} from "../controllers/timetableController.js";

const router = express.Router();

router.post("/", addTimetable);

router.get("/:studentId", getTimetable);

export default router;