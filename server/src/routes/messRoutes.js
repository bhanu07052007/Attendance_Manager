import express from "express";

import {
    getMessMenu,
    updateMessMenu
} from "../controllers/messController.js";

const router = express.Router();

router.get("/", getMessMenu);

router.put("/", updateMessMenu);

export default router;