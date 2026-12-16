import express from "express";

import {
    addSubject,
    getSubjects
} from "../controllers/subjectController.js";

const router = express.Router();

router.post("/", addSubject);

router.get("/:studentId", getSubjects);

export default router;