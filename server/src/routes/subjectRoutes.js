import express from "express";

import {
    addSubject,
    getSubjects,
    updateSubject,
    deleteSubject
} from "../controllers/subjectController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Authentication for all subject routes
router.use(authMiddleware);

// CREATE SUBJECT
router.post("/", addSubject);

// GET ALL SUBJECTS
router.get("/", getSubjects);

// UPDATE SUBJECT
router.put("/:id", updateSubject);

// DELETE SUBJECT
router.delete("/:id", deleteSubject);

export default router;