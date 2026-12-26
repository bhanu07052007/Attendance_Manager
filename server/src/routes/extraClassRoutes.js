import express from "express";

import {
    createExtraClass,
    getExtraClasses,
    updateExtraClass,
    cancelExtraClass,
    deleteExtraClass
} from "../controllers/extraClassController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(authMiddleware);

router.post("/", createExtraClass);
router.get("/", getExtraClasses);
router.put("/:id", updateExtraClass);
router.patch("/:id/cancel", cancelExtraClass);
router.delete("/:id", deleteExtraClass);

export default router;
