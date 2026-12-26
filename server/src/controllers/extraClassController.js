import mongoose from "mongoose";
import ExtraClass from "../models/ExtraClass.js";
import Subject from "../models/Subject.js";
import Attendance from "../models/Attendance.js";

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const normalizeDate = (dateValue) => {
    if (typeof dateValue === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateValue.trim())) {
        const [y, m, d] = dateValue.trim().split("-").map(Number);
        return new Date(Date.UTC(y, m - 1, d));
    }
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return null;
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
};

// CREATE ONE-TIME EXTRA CLASS
export const createExtraClass = async (req, res) => {
    try {
        const { subjectId, date, startTime, endTime, classroom } = req.body ?? {};

        if (!subjectId || !date || !startTime || !endTime) {
            return res.status(400).json({
                success: false,
                message: "Subject, date, start time, and end time are required."
            });
        }

        if (!mongoose.isValidObjectId(subjectId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid subject ID."
            });
        }

        if (!TIME_REGEX.test(startTime) || !TIME_REGEX.test(endTime)) {
            return res.status(400).json({
                success: false,
                message: "Invalid time format. Use HH:mm."
            });
        }

        if (startTime >= endTime) {
            return res.status(400).json({
                success: false,
                message: "End time must be after start time."
            });
        }

        const normalizedDate = normalizeDate(date);
        if (!normalizedDate) {
            return res.status(400).json({
                success: false,
                message: "Invalid date."
            });
        }

        const subject = await Subject.findOne({
            _id: subjectId,
            student: req.user.id
        });

        if (!subject) {
            return res.status(404).json({
                success: false,
                message: "Subject not found."
            });
        }

        const extraClass = await ExtraClass.create({
            student: req.user.id,
            subject: subjectId,
            date: normalizedDate,
            startTime,
            endTime,
            classroom: typeof classroom === "string" ? classroom.trim() : "",
            classType: "EXTRA",
            isCancelled: false
        });

        const populated = await extraClass.populate("subject", "name code credits");

        return res.status(201).json({
            success: true,
            message: "Extra class created successfully.",
            data: populated
        });
    } catch (error) {
        console.error("Create Extra Class Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to create extra class."
        });
    }
};

// GET EXTRA CLASSES (optional ?date=YYYY-MM-DD or ?from=&to=)
export const getExtraClasses = async (req, res) => {
    try {
        const filter = { student: req.user.id };
        const { date, from, to } = req.query;

        if (date) {
            const d = normalizeDate(date);
            if (!d) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid date."
                });
            }
            filter.date = d;
        } else if (from || to) {
            filter.date = {};
            if (from) {
                const f = normalizeDate(from);
                if (!f) return res.status(400).json({ success: false, message: "Invalid from date." });
                filter.date.$gte = f;
            }
            if (to) {
                const t = normalizeDate(to);
                if (!t) return res.status(400).json({ success: false, message: "Invalid to date." });
                filter.date.$lte = t;
            }
        }

        const items = await ExtraClass.find(filter)
            .populate("subject", "name code credits")
            .sort({ date: 1, startTime: 1 });

        return res.status(200).json({
            success: true,
            count: items.length,
            data: items
        });
    } catch (error) {
        console.error("Get Extra Classes Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch extra classes."
        });
    }
};

// UPDATE EXTRA CLASS
export const updateExtraClass = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid extra class ID."
            });
        }

        const extraClass = await ExtraClass.findOne({
            _id: id,
            student: req.user.id
        });

        if (!extraClass) {
            return res.status(404).json({
                success: false,
                message: "Extra class not found."
            });
        }

        const { subjectId, date, startTime, endTime, classroom, isCancelled } = req.body ?? {};

        if (subjectId !== undefined) {
            if (!mongoose.isValidObjectId(subjectId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid subject ID."
                });
            }
            const subject = await Subject.findOne({
                _id: subjectId,
                student: req.user.id
            });
            if (!subject) {
                return res.status(404).json({
                    success: false,
                    message: "Subject not found."
                });
            }
            extraClass.subject = subjectId;
        }

        if (date !== undefined) {
            const normalizedDate = normalizeDate(date);
            if (!normalizedDate) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid date."
                });
            }
            extraClass.date = normalizedDate;
        }

        const nextStart = startTime ?? extraClass.startTime;
        const nextEnd = endTime ?? extraClass.endTime;

        if (!TIME_REGEX.test(nextStart) || !TIME_REGEX.test(nextEnd) || nextStart >= nextEnd) {
            return res.status(400).json({
                success: false,
                message: "Invalid extra class time range."
            });
        }

        extraClass.startTime = nextStart;
        extraClass.endTime = nextEnd;

        if (classroom !== undefined) {
            extraClass.classroom = typeof classroom === "string" ? classroom.trim() : "";
        }

        if (isCancelled !== undefined) {
            extraClass.isCancelled = Boolean(isCancelled);
        }

        await extraClass.save();

        // Keep any linked attendance record aligned when subject/date changes
        await Attendance.updateMany(
            { student: req.user.id, extraClass: extraClass._id },
            {
                $set: {
                    subject: extraClass.subject,
                    date: extraClass.date,
                    ...(isCancelled === true ? { status: "Cancelled" } : {})
                }
            }
        );

        const populated = await extraClass.populate("subject", "name code credits");

        return res.status(200).json({
            success: true,
            message: "Extra class updated successfully.",
            data: populated
        });
    } catch (error) {
        console.error("Update Extra Class Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update extra class."
        });
    }
};

// CANCEL EXTRA CLASS (also records Cancelled attendance so it stays excluded & auditable)
export const cancelExtraClass = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid extra class ID."
            });
        }

        const extraClass = await ExtraClass.findOne({
            _id: id,
            student: req.user.id
        });

        if (!extraClass) {
            return res.status(404).json({
                success: false,
                message: "Extra class not found."
            });
        }

        extraClass.isCancelled = true;
        await extraClass.save();

        await Attendance.findOneAndUpdate(
            {
                student: req.user.id,
                extraClass: extraClass._id,
                date: extraClass.date
            },
            {
                $set: {
                    student: req.user.id,
                    subject: extraClass.subject,
                    classType: "EXTRA",
                    timetable: null,
                    extraClass: extraClass._id,
                    date: extraClass.date,
                    status: "Cancelled"
                }
            },
            { upsert: true, new: true, runValidators: true }
        );

        const populated = await extraClass.populate("subject", "name code credits");

        return res.status(200).json({
            success: true,
            message: "Extra class cancelled successfully.",
            data: populated
        });
    } catch (error) {
        console.error("Cancel Extra Class Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to cancel extra class."
        });
    }
};

// DELETE EXTRA CLASS (and remove any linked attendance records so calculations stay consistent)
export const deleteExtraClass = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid extra class ID."
            });
        }

        const extraClass = await ExtraClass.findOneAndDelete({
            _id: id,
            student: req.user.id
        });

        if (!extraClass) {
            return res.status(404).json({
                success: false,
                message: "Extra class not found."
            });
        }

        await Attendance.deleteMany({
            student: req.user.id,
            extraClass: extraClass._id
        });

        return res.status(200).json({
            success: true,
            message: "Extra class deleted successfully."
        });
    } catch (error) {
        console.error("Delete Extra Class Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete extra class."
        });
    }
};
