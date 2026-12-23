import Timetable from "../models/Timetable.js";
import Subject from "../models/Subject.js";


// ==========================================
// 1. CREATE TIMETABLE ENTRY
// ==========================================

export const createTimetable = async (req, res) => {

    try {

        const {
            subjectId,
            day,
            startTime,
            endTime,
            classroom
        } = req.body ?? {};

        // Validate required fields

        if (
            !subjectId ||
            !day ||
            !startTime ||
            !endTime
        ) {
            return res.status(400).json({
                success: false,
                message: "All required fields must be provided"
            });
        }

        // Validate time format

        const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

        if (
            !timeRegex.test(startTime) ||
            !timeRegex.test(endTime)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid time format. Use HH:mm"
            });
        }

        if (startTime >= endTime) {
            return res.status(400).json({
                success: false,
                message: "End time must be after start time"
            });
        }

        // Verify subject belongs to logged-in student

        const subject = await Subject.findOne({
            _id: subjectId,
            student: req.user.id
        });

        if (!subject) {
            return res.status(404).json({
                success: false,
                message: "Subject not found"
            });
        }

        // Create timetable entry

        const timetable = await Timetable.create({

            student: req.user.id,

            subject: subjectId,

            day,

            startTime,

            endTime,

            classroom

        });

        return res.status(201).json({
            success: true,
            message: "Timetable entry created successfully",
            data: timetable
        });

    } catch (error) {

        console.error("Create Timetable Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create timetable entry"
        });

    }
};


// ==========================================
// 2. GET STUDENT TIMETABLE
// ==========================================

export const getTimetable = async (req, res) => {

    try {

        const timetable = await Timetable.find({
            student: req.user.id
        })
            .populate("subject", "name code credits")
            .sort({
                day: 1,
                startTime: 1
            });

        return res.status(200).json({
            success: true,
            count: timetable.length,
            data: timetable
        });

    } catch (error) {

        console.error("Get Timetable Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch timetable"
        });

    }
};


// ==========================================
// 3. UPDATE TIMETABLE ENTRY
// ==========================================

export const updateTimetable = async (req, res) => {

    try {

        const { id } = req.params;

        const {
            subjectId,
            day,
            startTime,
            endTime,
            classroom
        } = req.body ?? {};

        // Find timetable belonging to logged-in student

        const timetable = await Timetable.findOne({
            _id: id,
            student: req.user.id
        });

        if (!timetable) {
            return res.status(404).json({
                success: false,
                message: "Timetable entry not found"
            });
        }

        // Validate subject ownership if subject is changing

        if (subjectId !== undefined) {

            const subject = await Subject.findOne({
                _id: subjectId,
                student: req.user.id
            });

            if (!subject) {
                return res.status(404).json({
                    success: false,
                    message: "Subject not found"
                });
            }

            timetable.subject = subjectId;
        }

        const newDay = day ?? timetable.day;
        const newStartTime = startTime ?? timetable.startTime;
        const newEndTime = endTime ?? timetable.endTime;

        const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

        if (
            !timeRegex.test(newStartTime) ||
            !timeRegex.test(newEndTime) ||
            newStartTime >= newEndTime
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid timetable time range"
            });
        }

        timetable.day = newDay;
        timetable.startTime = newStartTime;
        timetable.endTime = newEndTime;

        if (classroom !== undefined) {
            timetable.classroom = classroom;
        }

        await timetable.save();

        return res.status(200).json({
            success: true,
            message: "Timetable updated successfully",
            data: timetable
        });

    } catch (error) {

        console.error("Update Timetable Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update timetable"
        });

    }
};


// ==========================================
// 4. DELETE TIMETABLE ENTRY
// ==========================================

export const deleteTimetable = async (req, res) => {

    try {

        const { id } = req.params;

        const timetable = await Timetable.findOneAndDelete({
            _id: id,
            student: req.user.id
        });

        if (!timetable) {
            return res.status(404).json({
                success: false,
                message: "Timetable entry not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Timetable entry deleted successfully"
        });

    } catch (error) {

        console.error("Delete Timetable Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete timetable entry"
        });

    }
};