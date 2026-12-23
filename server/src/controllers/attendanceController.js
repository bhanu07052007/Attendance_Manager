import Attendance from "../models/Attendance.js";
import Subject from "../models/Subject.js";
import Timetable from "../models/Timetable.js";

// Helper: normalize date to midnight UTC
const normalizeDate = (dateValue) => {
    const date = new Date(dateValue);

    if (isNaN(date.getTime())) {
        return null;
    }

    return new Date(Date.UTC(
        date.getUTCFullYear(),
        date.getUTCMonth(),
        date.getUTCDate()
    ));
};


// CREATE - Mark Attendance
export const markAttendance = async (req, res) => {
    try {
        const studentId = req.user.id;

        const { subjectId, timetableId, date, status } = req.body;

        if (!subjectId || !timetableId || !date) {
            return res.status(400).json({
                message: "Subject, timetable and date are required."
            });
        }

        if (!["Present", "Absent"].includes(status || "Present")) {
            return res.status(400).json({
                message: "Status must be Present or Absent."
            });
        }

        const normalizedDate = normalizeDate(date);

        if (!normalizedDate) {
            return res.status(400).json({
                message: "Invalid date."
            });
        }

        // Verify subject belongs to the logged-in student
        const subject = await Subject.findOne({
            _id: subjectId,
            student: studentId
        });

        if (!subject) {
            return res.status(404).json({
                message: "Subject not found."
            });
        }

        // Verify timetable belongs to the student and subject
        const timetable = await Timetable.findOne({
            _id: timetableId,
            student: studentId,
            subject: subjectId
        });

        if (!timetable) {
            return res.status(404).json({
                message: "Timetable entry not found."
            });
        }

        // Check duplicate attendance
        const existingAttendance = await Attendance.findOne({
            student: studentId,
            timetable: timetableId,
            date: normalizedDate
        });

        if (existingAttendance) {
            return res.status(409).json({
                message: "Attendance already marked for this class."
            });
        }

        const attendance = await Attendance.create({
            student: studentId,
            subject: subjectId,
            timetable: timetableId,
            date: normalizedDate,
            status: status || "Present"
        });

        return res.status(201).json({
            message: "Attendance marked successfully.",
            attendance
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "Attendance already exists for this class and date."
            });
        }

        console.error("Mark Attendance Error:", error);

        return res.status(500).json({
            message: "Server error while marking attendance."
        });
    }
};


// READ - Get Attendance
export const getAttendance = async (req, res) => {
    try {
        const studentId = req.user.id;

        const { subjectId, timetableId, date } = req.query;

        const filter = {
            student: studentId
        };

        if (subjectId) {
            filter.subject = subjectId;
        }

        if (timetableId) {
            filter.timetable = timetableId;
        }

        if (date) {
            const normalizedDate = normalizeDate(date);

            if (!normalizedDate) {
                return res.status(400).json({
                    message: "Invalid date."
                });
            }

            filter.date = normalizedDate;
        }

        const attendance = await Attendance.find(filter)
            .populate("subject", "name code")
            .populate("timetable", "day startTime endTime classroom")
            .sort({ date: -1 });

        return res.status(200).json({
            count: attendance.length,
            attendance
        });

    } catch (error) {
        console.error("Get Attendance Error:", error);

        return res.status(500).json({
            message: "Server error while fetching attendance."
        });
    }
};


// UPDATE - Update Attendance
export const updateAttendance = async (req, res) => {
    try {
        const studentId = req.user.id;

        const { id } = req.params;
        const { status } = req.body;

        if (!["Present", "Absent"].includes(status)) {
            return res.status(400).json({
                message: "Status must be Present or Absent."
            });
        }

        const attendance = await Attendance.findOne({
            _id: id,
            student: studentId
        });

        if (!attendance) {
            return res.status(404).json({
                message: "Attendance record not found."
            });
        }

        attendance.status = status;

        await attendance.save();

        return res.status(200).json({
            message: "Attendance updated successfully.",
            attendance
        });

    } catch (error) {
        console.error("Update Attendance Error:", error);

        return res.status(500).json({
            message: "Server error while updating attendance."
        });
    }
};


// DELETE - Delete Attendance
export const deleteAttendance = async (req, res) => {
    try {
        const studentId = req.user.id;

        const { id } = req.params;

        const attendance = await Attendance.findOneAndDelete({
            _id: id,
            student: studentId
        });

        if (!attendance) {
            return res.status(404).json({
                message: "Attendance record not found."
            });
        }

        return res.status(200).json({
            message: "Attendance deleted successfully."
        });

    } catch (error) {
        console.error("Delete Attendance Error:", error);

        return res.status(500).json({
            message: "Server error while deleting attendance."
        });
    }
};