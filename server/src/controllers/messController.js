import { messMenu } from "../data/store.js";

export const getMessMenu = (req, res) => {

    res.json({
        success: true,
        data: messMenu
    });

};

export const updateMessMenu = (req, res) => {

    messMenu.week = req.body.week;

    res.json({
        success: true,
        message: "Mess menu updated successfully",
        data: messMenu
    });

};