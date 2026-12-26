import mongoose from "mongoose";
import Attendance from "../models/Attendance.js";
import Subject from "../models/Subject.js";
import Timetable from "../models/Timetable.js";
import ExtraClass from "../models/ExtraClass.js";
import CalendarException from "../models/CalendarException.js";

const VALID_STATUSES = ["Present", "Absent", "Cancelled"];

const DAY_NAMES = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday"
];

// Normalize any date or YYYY-MM-DD string to midnight UTC
const normalizeDate = (dateValue) => {
    if (typeof dateValue === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateValue.trim())) {
        const [y, m, d] = dateValue.trim().split("-").map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d));
        if (
            dt.getUTCFullYear() !== y ||
            dt.getUTCMonth() !== m - 1 ||
            dt.getUTCDate() !== d
        ) {
            return null;
        }
        return dt;
    }

    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) {
        return null;
    }

    return new Date(Date.UTC(
        date.getUTCFullYear(),
        date.getUTCMonth(),
        date.getUTCDate()
    ));
};

const toDateKey = (dateValue) => {
    const d = new Date(dateValue);
    return [
        d.getUTCFullYear(),
        String(d.getUTCMonth() + 1).padStart(2, "0"),
        String(d.getUTCDate()).padStart(2, "0")
    ].join("-");
};

// CREATE - Mark Attendance (REGULAR timetable slot or one-time EXTRA class)
export const markAttendance = async (req, res) => {
    try {
        const studentId = req.user.id;
        const {
            subjectId,
            timetableId,
            extraClassId,
            classType,
            date,
            status
        } = req.body ?? {};

        const resolvedType =
            classType === "EXTRA" || Boolean(extraClassId) ? "EXTRA" : "REGULAR";

        if (!subjectId || !date) {
            return res.status(400).json({
                message: "Subject and date are required."
            });
        }

        if (!VALID_STATUSES.includes(status)) {
            return res.status(400).json({
                message: "Status must be Present, Absent, or Cancelled."
            });
        }

        if (!mongoose.isValidObjectId(subjectId)) {
            return res.status(400).json({
                message: "Invalid subject ID."
            });
        }

        const normalizedDate = normalizeDate(date);
        if (!normalizedDate) {
            return res.status(400).json({
                message: "Invalid date."
            });
        }

        const subject = await Subject.findOne({
            _id: subjectId,
            student: studentId
        });

        if (!subject) {
            return res.status(404).json({
                message: "Subject not found."
            });
        }

        if (resolvedType === "EXTRA") {
            if (!extraClassId || !mongoose.isValidObjectId(extraClassId)) {
                return res.status(400).json({
                    message: "Valid extraClassId is required for extra class attendance."
                });
            }

            const extraClass = await ExtraClass.findOne({
                _id: extraClassId,
                student: studentId,
                subject: subjectId
            });

            if (!extraClass) {
                return res.status(404).json({
                    message: "Extra class not found."
                });
            }

            const existingAttendance = await Attendance.findOne({
                student: studentId,
                extraClass: extraClassId,
                date: extraClass.date
            });

            if (existingAttendance) {
                return res.status(409).json({
                    message: "Attendance already marked for this extra class."
                });
            }

            const attendance = await Attendance.create({
                student: studentId,
                subject: subjectId,
                classType: "EXTRA",
                timetable: null,
                extraClass: extraClassId,
                date: extraClass.date,
                status
            });

            // Sync cancellation flag on extra class occurrence
            extraClass.isCancelled = status === "Cancelled";
            await extraClass.save();

            const populated = await Attendance.findById(attendance._id)
                .populate("subject", "name code")
                .populate("timetable", "day startTime endTime classroom")
                .populate("extraClass", "date startTime endTime classroom isCancelled classType");

            return res.status(201).json({
                message: "Attendance marked successfully.",
                attendance: populated
            });
        }

        // REGULAR class attendance
        if (!timetableId || !mongoose.isValidObjectId(timetableId)) {
            return res.status(400).json({
                message: "Valid timetableId is required for regular class attendance."
            });
        }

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
            classType: "REGULAR",
            timetable: timetableId,
            extraClass: null,
            date: normalizedDate,
            status
        });

        const populated = await Attendance.findById(attendance._id)
            .populate("subject", "name code")
            .populate("timetable", "day startTime endTime classroom")
            .populate("extraClass", "date startTime endTime classroom isCancelled classType");

        return res.status(201).json({
            message: "Attendance marked successfully.",
            attendance: populated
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

// READ - Get Attendance (supports subjectId, timetableId, extraClassId, date, from, to, month, status, classType)
export const getAttendance = async (req, res) => {
    try {
        const studentId = req.user.id;
        const {
            subjectId,
            timetableId,
            extraClassId,
            date,
            from,
            to,
            month,
            status,
            classType
        } = req.query;

        const filter = {
            student: studentId
        };

        if (subjectId) {
            if (!mongoose.isValidObjectId(subjectId)) {
                return res.status(400).json({ message: "Invalid subjectId." });
            }
            filter.subject = subjectId;
        }

        if (timetableId) {
            if (!mongoose.isValidObjectId(timetableId)) {
                return res.status(400).json({ message: "Invalid timetableId." });
            }
            filter.timetable = timetableId;
        }

        if (extraClassId) {
            if (!mongoose.isValidObjectId(extraClassId)) {
                return res.status(400).json({ message: "Invalid extraClassId." });
            }
            filter.extraClass = extraClassId;
        }

        if (classType && ["REGULAR", "EXTRA"].includes(classType)) {
            filter.classType = classType;
        }

        if (status) {
            if (!VALID_STATUSES.includes(status)) {
                return res.status(400).json({
                    message: "Status filter must be Present, Absent, or Cancelled."
                });
            }
            filter.status = status;
        }

        if (date) {
            const normalizedDate = normalizeDate(date);
            if (!normalizedDate) {
                return res.status(400).json({ message: "Invalid date." });
            }
            filter.date = normalizedDate;
        } else {
            const range = {};

            if (month) {
                const match = String(month).match(/^(\d{4})-(\d{2})$/);
                if (!match) {
                    return res.status(400).json({ message: "Invalid month format. Use YYYY-MM." });
                }
                const year = Number(match[1]);
                const monthIdx = Number(match[2]) - 1;
                if (monthIdx < 0 || monthIdx > 11) {
                    return res.status(400).json({ message: "Invalid month value." });
                }
                range.$gte = new Date(Date.UTC(year, monthIdx, 1));
                range.$lte = new Date(Date.UTC(year, monthIdx + 1, 0));
            }

            if (from) {
                const f = normalizeDate(from);
                if (!f) return res.status(400).json({ message: "Invalid from date." });
                range.$gte = range.$gte && range.$gte > f ? range.$gte : f;
            }

            if (to) {
                const t = normalizeDate(to);
                if (!t) return res.status(400).json({ message: "Invalid to date." });
                range.$lte = range.$lte && range.$lte < t ? range.$lte : t;
            }

            if (Object.keys(range).length > 0) {
                filter.date = range;
            }
        }

        const attendance = await Attendance.find(filter)
            .populate("subject", "name code")
            .populate("timetable", "day startTime endTime classroom")
            .populate("extraClass", "date startTime endTime classroom isCancelled classType")
            .sort({ date: -1, createdAt: -1 });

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

// UPDATE - Update Attendance status (Present / Absent / Cancelled)
export const updateAttendance = async (req, res) => {
    try {
        const studentId = req.user.id;
        const { id } = req.params;
        const { status } = req.body ?? {};

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid attendance ID."
            });
        }

        if (!VALID_STATUSES.includes(status)) {
            return res.status(400).json({
                message: "Status must be Present, Absent, or Cancelled."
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

        if (attendance.classType === "EXTRA" && attendance.extraClass) {
            await ExtraClass.findOneAndUpdate(
                { _id: attendance.extraClass, student: studentId },
                { $set: { isCancelled: status === "Cancelled" } }
            );
        }

        const populated = await Attendance.findById(attendance._id)
            .populate("subject", "name code")
            .populate("timetable", "day startTime endTime classroom")
            .populate("extraClass", "date startTime endTime classroom isCancelled classType");

        return res.status(200).json({
            message: "Attendance updated successfully.",
            attendance: populated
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

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid attendance ID."
            });
        }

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

// GET PENDING ATTENDANCE REMINDERS (previous days only: date < today)
export const getPendingAttendance = async (req, res) => {
    try {
        const studentId = req.user.id;
        const todayParam = req.query.today;
        const todayDate = todayParam ? normalizeDate(todayParam) : normalizeDate(new Date());

        if (!todayDate) {
            return res.status(400).json({
                success: false,
                message: "Invalid today date."
            });
        }

        const todayKey = toDateKey(todayDate);
        const yesterday = new Date(todayDate);
        yesterday.setUTCDate(yesterday.getUTCDate() - 1);

        // Cap lookback window to 180 days to prevent runaway scans
        const maxLookback = new Date(todayDate);
        maxLookback.setUTCDate(maxLookback.getUTCDate() - 180);

        const [timetable, extraClasses, attendanceRecords, exceptions] = await Promise.all([
            Timetable.find({ student: studentId }).populate("subject", "name code"),
            ExtraClass.find({
                student: studentId,
                date: { $lt: todayDate, $gte: maxLookback },
                isCancelled: false
            }).populate("subject", "name code"),
            Attendance.find({
                student: studentId,
                date: { $lt: todayDate, $gte: maxLookback }
            }).lean(),
            CalendarException.find({
                student: studentId,
                date: { $lt: todayDate, $gte: maxLookback }
            }).lean()
        ]);

        const holidayDates = new Set();
        const cancelledSubjectDates = new Set();

        for (const ex of exceptions) {
            const key = toDateKey(ex.date);
            if (ex.type === "HOLIDAY") {
                holidayDates.add(key);
            } else if (ex.type === "CANCELLED" && ex.subject) {
                cancelledSubjectDates.add(`${key}_${ex.subject.toString()}`);
            }
        }

        const recordedRegularKeys = new Set();
        const recordedExtraKeys = new Set();

        for (const rec of attendanceRecords) {
            const key = toDateKey(rec.date);
            if (rec.timetable) {
                recordedRegularKeys.add(`${key}_${rec.timetable.toString()}`);
            }
            if (rec.extraClass) {
                recordedExtraKeys.add(`${key}_${rec.extraClass.toString()}`);
            }
        }

        const pending = [];

        // 1. Check REGULAR timetable occurrences from each entry's creation date up to yesterday
        for (const entry of timetable) {
            if (!entry.subject) continue;

            const createdDate = normalizeDate(entry.createdAt || todayDate);
            const startDate = createdDate < maxLookback ? maxLookback : createdDate;

            if (startDate > yesterday) continue;

            const cursor = new Date(startDate);
            while (cursor <= yesterday) {
                const dateKey = toDateKey(cursor);
                const dayName = DAY_NAMES[cursor.getUTCDay()];

                if (
                    dayName === entry.day &&
                    !holidayDates.has(dateKey) &&
                    !cancelledSubjectDates.has(`${dateKey}_${entry.subject._id.toString()}`) &&
                    !recordedRegularKeys.has(`${dateKey}_${entry._id.toString()}`)
                ) {
                    pending.push({
                        occurrenceId: `REG_${entry._id.toString()}_${dateKey}`,
                        classType: "REGULAR",
                        timetableId: entry._id,
                        extraClassId: null,
                        subject: {
                            _id: entry.subject._id,
                            name: entry.subject.name,
                            code: entry.subject.code
                        },
                        date: dateKey,
                        day: dayName,
                        startTime: entry.startTime,
                        endTime: entry.endTime,
                        classroom: entry.classroom || ""
                    });
                }

                cursor.setUTCDate(cursor.getUTCDate() + 1);
            }
        }

        // 2. Check one-time EXTRA classes scheduled before today
        for (const extra of extraClasses) {
            if (!extra.subject) continue;
            const dateKey = toDateKey(extra.date);

            if (
                holidayDates.has(dateKey) ||
                cancelledSubjectDates.has(`${dateKey}_${extra.subject._id.toString()}`) ||
                recordedExtraKeys.has(`${dateKey}_${extra._id.toString()}`)
            ) {
                continue;
            }

            const d = normalizeDate(dateKey);
            pending.push({
                occurrenceId: `EXT_${extra._id.toString()}_${dateKey}`,
                classType: "EXTRA",
                timetableId: null,
                extraClassId: extra._id,
                subject: {
                    _id: extra.subject._id,
                    name: extra.subject.name,
                    code: extra.subject.code
                },
                date: dateKey,
                day: DAY_NAMES[d.getUTCDay()],
                startTime: extra.startTime,
                endTime: extra.endTime,
                classroom: extra.classroom || ""
            });
        }

        // Sort newest date first, then earliest startTime first
        pending.sort((a, b) => {
            if (a.date !== b.date) return a.date < b.date ? 1 : -1;
            return a.startTime.localeCompare(b.startTime);
        });

        // Group by date for UI convenience
        const groupMap = new Map();
        for (const item of pending) {
            const list = groupMap.get(item.date) || [];
            list.push(item);
            groupMap.set(item.date, list);
        }

        const groupedByDate = [...groupMap.entries()].map(([date, classes]) => ({
            date,
            day: classes[0].day,
            classes
        }));

        return res.status(200).json({
            success: true,
            today: todayKey,
            count: pending.length,
            pending,
            groupedByDate
        });

    } catch (error) {
        console.error("Pending Attendance Error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load pending attendance reminders."
        });
    }
};
