import mongoose from "mongoose";
import Subject from "../models/Subject.js";

// ADD SUBJECT
export const addSubject = async (req, res) => {

    try {

        const { name, code, credits } = req.body ?? {};

        // Validate required fields
        if (
            typeof name !== "string" ||
            typeof code !== "string" ||
            !name.trim() ||
            !code.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Subject name and code are required"
            });
        }

        // Validate credits
        if (
            credits !== undefined &&
            (!Number.isFinite(credits) || credits < 0)
        ) {
            return res.status(400).json({
                success: false,
                message: "Credits must be a non-negative number"
            });
        }

        const subject = await Subject.create({

            name: name.trim(),
            code: code.trim().toUpperCase(),
            credits: credits ?? 0,

            // Get student ID from verified JWT
            student: req.user.id

        });

        res.status(201).json({
            success: true,
            message: "Subject added successfully",
            data: subject
        });

    } catch (error) {

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Subject code already exists"
            });
        }

        console.error(error);

        res.status(500).json({
            success: false,
            message: "Server error while adding subject"
        });
    }
};


// GET ALL SUBJECTS
export const getSubjects = async (req, res) => {

    try {

        const subjects = await Subject.find({
            student: req.user.id
        }).sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: subjects.length,
            data: subjects
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            success: false,
            message: "Server error while fetching subjects"
        });
    }
};


// UPDATE SUBJECT
export const updateSubject = async (req, res) => {

    try {

        const { id } = req.params;
        const { name, code, credits } = req.body ?? {};

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid subject ID"
            });
        }

        const updates = {};

        if (name !== undefined) {
            if (typeof name !== "string" || !name.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Subject name cannot be empty"
                });
            }

            updates.name = name.trim();
        }

        if (code !== undefined) {
            if (typeof code !== "string" || !code.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Subject code cannot be empty"
                });
            }

            updates.code = code.trim().toUpperCase();
        }

        if (credits !== undefined) {
            if (!Number.isFinite(credits) || credits < 0) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid credits value"
                });
            }

            updates.credits = credits;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "Provide at least one field to update"
            });
        }

        const subject = await Subject.findOneAndUpdate(
            {
                _id: id,
                student: req.user.id
            },
            updates,
            {
                new: true,
                runValidators: true
            }
        );

        if (!subject) {
            return res.status(404).json({
                success: false,
                message: "Subject not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Subject updated successfully",
            data: subject
        });

    } catch (error) {

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Subject code already exists"
            });
        }

        console.error(error);

        res.status(500).json({
            success: false,
            message: "Server error while updating subject"
        });
    }
};


// DELETE SUBJECT
export const deleteSubject = async (req, res) => {

    try {

        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid subject ID"
            });
        }

        const subject = await Subject.findOneAndDelete({
            _id: id,
            student: req.user.id
        });

        if (!subject) {
            return res.status(404).json({
                success: false,
                message: "Subject not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Subject deleted successfully",
            data: subject
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            success: false,
            message: "Server error while deleting subject"
        });
    }
};