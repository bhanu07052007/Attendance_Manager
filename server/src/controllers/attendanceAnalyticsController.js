import AttendanceSettings from "../models/AttendanceSettings.js";
import CalendarException from "../models/CalendarException.js";
import Timetable from "../models/Timetable.js";
import ExtraClass from "../models/ExtraClass.js";
import Attendance from "../models/Attendance.js";
import Subject from "../models/Subject.js";

// Day mapping
const dayMap = {
    Sunday: 0,
    Monday: 1,
    Tuesday: 2,
    Wednesday: 3,
    Thursday: 4,
    Friday: 5,
    Saturday: 6
};

// Date helpers
const getDateKey = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
};

const getExceptionDateKey = (date) => {
    const value = new Date(date);

    return [
        value.getUTCFullYear(),
        String(value.getUTCMonth() + 1).padStart(2, "0"),
        String(value.getUTCDate()).padStart(2, "0")
    ].join("-");
};


// ==========================================
// SAVE GLOBAL ATTENDANCE SETTINGS
// ==========================================

export const saveAttendanceSettings = async (req, res) => {
    try {
        const {
            requiredPercentage,
            safetyMargin,
            semesterEndDate
        } = req.body;

        if (
            requiredPercentage === undefined ||
            safetyMargin === undefined ||
            !semesterEndDate
        ) {
            return res.status(400).json({
                success: false,
                message: "All settings are required"
            });
        }

        const required = Number(requiredPercentage);
        const margin = Number(safetyMargin);

        if (
            !Number.isFinite(required) ||
            !Number.isFinite(margin) ||
            required < 1 ||
            required > 100 ||
            margin < 0 ||
            required + margin > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid attendance percentages"
            });
        }

        const endDate = new Date(semesterEndDate);

        if (Number.isNaN(endDate.getTime())) {
            return res.status(400).json({
                success: false,
                message: "Invalid semester end date"
            });
        }

        const studentId = req.user.id;

        if (!studentId) {
            return res.status(401).json({
                success: false,
                message: "Student authentication failed"
            });
        }

        const settings = await AttendanceSettings.findOneAndUpdate(
            { student: studentId },
            {
                $set: {
                    student: studentId,
                    requiredPercentage: required,
                    safetyMargin: margin,
                    semesterEndDate: endDate
                }
            },
            {
                new: true,
                upsert: true,
                runValidators: true,
                setDefaultsOnInsert: true
            }
        );

        return res.status(200).json({
            success: true,
            message: "Attendance settings saved successfully",
            data: settings
        });

    } catch (error) {
        console.error("Save Settings Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to save attendance settings"
        });
    }
};


// ==========================================
// GET GLOBAL ATTENDANCE SETTINGS
// ==========================================

export const getAttendanceSettings = async (req, res) => {
    try {
        const studentId = req.user.id;

        const settings = await AttendanceSettings.findOne({
            student: studentId
        });

        if (!settings) {
            return res.status(404).json({
                success: false,
                message: "Attendance settings not found"
            });
        }

        return res.status(200).json({
            success: true,
            data: settings
        });

    } catch (error) {
        console.error("Get Settings Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve attendance settings"
        });
    }
};


// ==========================================
// CALCULATE REMAINING CLASSES
// ==========================================

const calculateRemainingClasses = (
    subjectTimetable,
    subjectExtras,
    subjectAttendance,
    exceptions,
    subjectId,
    endDate
) => {

    const today = new Date();

    const startDate = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate()
    );

    const lastDate = new Date(
        endDate.getUTCFullYear(),
        endDate.getUTCMonth(),
        endDate.getUTCDate()
    );

    let remaining = 0;

    const holidayDates = new Set();
    const cancelledClasses = new Set();

    exceptions.forEach(exception => {
        const dateKey = getExceptionDateKey(exception.date);

        if (exception.type === "HOLIDAY") {
            holidayDates.add(dateKey);
        }

        if (exception.type === "CANCELLED" && exception.subject) {
            cancelledClasses.add(
                `${dateKey}_${exception.subject.toString()}`
            );
        }
    });

    // Exclude any occurrence that already has an attendance record (Present, Absent, or Cancelled)
    const finalizedRegular = new Set();
    const finalizedExtra = new Set();

    subjectAttendance.forEach(rec => {
        const dateKey = getExceptionDateKey(rec.date);
        if (rec.timetable) {
            finalizedRegular.add(`${dateKey}_${rec.timetable.toString()}`);
        }
        if (rec.extraClass) {
            finalizedExtra.add(`${dateKey}_${rec.extraClass.toString()}`);
        }
    });

    const date = new Date(startDate);

    while (date <= lastDate) {
        const currentDay = date.getDay();
        const dateKey = getDateKey(date);

        if (!holidayDates.has(dateKey)) {
            const matchingClasses = subjectTimetable.filter(
                item => dayMap[item.day] === currentDay
            );

            matchingClasses.forEach(item => {
                const cancellationKey = `${dateKey}_${subjectId.toString()}`;
                const occurrenceKey = `${dateKey}_${item._id.toString()}`;

                if (
                    cancelledClasses.has(cancellationKey) ||
                    finalizedRegular.has(occurrenceKey)
                ) {
                    return;
                }

                const [hours, minutes] = item.startTime
                    .split(":")
                    .map(Number);

                const classStart = new Date(date);
                classStart.setHours(hours, minutes, 0, 0);

                if (classStart > today) {
                    remaining++;
                }
            });
        }

        date.setDate(date.getDate() + 1);
    }

    // Include future, non-cancelled, non-finalized one-time EXTRA classes
    const todayKey = getDateKey(startDate);
    const lastKey = getDateKey(lastDate);

    subjectExtras.forEach(extra => {
        if (extra.isCancelled) return;
        const dateKey = getExceptionDateKey(extra.date);

        if (dateKey < todayKey || dateKey > lastKey) return;
        if (holidayDates.has(dateKey)) return;
        if (cancelledClasses.has(`${dateKey}_${subjectId.toString()}`)) return;
        if (finalizedExtra.has(`${dateKey}_${extra._id.toString()}`)) return;

        const [year, month, day] = dateKey.split("-").map(Number);
        const [hours, minutes] = extra.startTime.split(":").map(Number);
        const classStart = new Date(year, month - 1, day, hours, minutes, 0, 0);

        if (classStart > today) {
            remaining++;
        }
    });

    return remaining;
};


// ==========================================
// CALCULATE CLASSES NEEDED TO REACH TARGET
// ==========================================

const calculateClassesNeeded = (
    attended,
    totalConducted,
    target
) => {
    const absent = totalConducted - attended;

    if (
        totalConducted > 0 &&
        (attended / totalConducted) * 100 >= target
    ) {
        return 0;
    }

    if (target === 100) {
        return absent === 0 ? 0 : null;
    }

    const requiredClasses = Math.ceil(
        (
            target * totalConducted -
            100 * attended
        ) / (100 - target)
    );

    return Math.max(0, requiredClasses);
};


// ==========================================
// CALCULATE MAXIMUM SAFE BUNKS
// ==========================================

const calculateSafeBunks = (
    attended,
    totalConducted,
    remaining,
    target
) => {
    const futureClassesToAttend = remaining;

    const maximumMisses = Math.floor(
        attended +
        futureClassesToAttend -
        (target / 100) * (totalConducted + futureClassesToAttend)
        + 1e-9
    );

    return Math.max(
        0,
        Math.min(remaining, maximumMisses)
    );
};


// ==========================================
// ATTENDANCE ANALYTICS FOR ALL SUBJECTS + OVERALL
// ==========================================

export const getAttendanceAnalytics = async (req, res) => {
    try {
        const studentId = req.user.id;

        if (!studentId) {
            return res.status(401).json({
                success: false,
                message: "Student authentication failed"
            });
        }

        const settings = await AttendanceSettings.findOne({
            student: studentId
        });

        if (!settings) {
            return res.status(400).json({
                success: false,
                message: "Please configure attendance settings first"
            });
        }

        const required = settings.requiredPercentage;
        const safeTarget = required + settings.safetyMargin;

        const [subjects, timetable, extraClasses, allAttendance, exceptions] = await Promise.all([
            Subject.find({ student: studentId }),
            Timetable.find({ student: studentId }),
            ExtraClass.find({ student: studentId }),
            Attendance.find({ student: studentId }),
            CalendarException.find({ student: studentId })
        ]);

        const analytics = [];

        let overallConducted = 0;
        let overallAttended = 0;
        let overallAbsent = 0;
        let overallCancelled = 0;
        let overallRemaining = 0;

        for (const subject of subjects) {
            const subjectIdStr = subject._id.toString();

            const subjectTimetable = timetable.filter(
                item => item.subject.toString() === subjectIdStr
            );

            const subjectExtras = extraClasses.filter(
                item => item.subject.toString() === subjectIdStr
            );

            const attendanceRecords = allAttendance.filter(
                record => record.subject.toString() === subjectIdStr
            );

            // Cancelled classes are excluded from both numerator and denominator
            const attended = attendanceRecords.filter(
                record => record.status === "Present"
            ).length;

            const absent = attendanceRecords.filter(
                record => record.status === "Absent"
            ).length;

            const cancelled = attendanceRecords.filter(
                record => record.status === "Cancelled"
            ).length;

            const totalConducted = attended + absent;

            const currentPercentage =
                totalConducted > 0
                    ? (attended / totalConducted) * 100
                    : 0;

            const remaining = calculateRemainingClasses(
                subjectTimetable,
                subjectExtras,
                attendanceRecords,
                exceptions,
                subject._id,
                settings.semesterEndDate
            );

            const safeBunks = calculateSafeBunks(
                attended,
                totalConducted,
                remaining,
                safeTarget
            );

            const requiredClasses = calculateClassesNeeded(
                attended,
                totalConducted,
                required
            );

            const safeRequiredClasses = calculateClassesNeeded(
                attended,
                totalConducted,
                safeTarget
            );

            overallConducted += totalConducted;
            overallAttended += attended;
            overallAbsent += absent;
            overallCancelled += cancelled;
            overallRemaining += remaining;

            analytics.push({
                subjectId: subject._id,
                subjectName: subject.name,
                subjectCode: subject.code,
                totalConducted,
                attended,
                absent,
                cancelled,
                currentPercentage: Number(currentPercentage.toFixed(2)),
                requiredPercentage: required,
                safeTarget,
                remainingClasses: remaining,
                safeBunks,
                classesToAttendForRequired: requiredClasses,
                classesToAttendForSafeTarget: safeRequiredClasses,
                canReachRequiredTarget:
                    requiredClasses !== null &&
                    requiredClasses <= remaining,
                canReachSafeTarget:
                    safeRequiredClasses !== null &&
                    safeRequiredClasses <= remaining
            });
        }

        // Single authoritative overall calculation: (Total Attended / Total Conducted) * 100
        const overallPct =
            overallConducted > 0
                ? Number(((overallAttended / overallConducted) * 100).toFixed(2))
                : 0;

        return res.status(200).json({
            success: true,
            settings: {
                requiredPercentage: required,
                safetyMargin: settings.safetyMargin,
                safeTarget,
                semesterEndDate: settings.semesterEndDate
            },
            overall: {
                conducted: overallConducted,
                attended: overallAttended,
                absent: overallAbsent,
                cancelled: overallCancelled,
                remaining: overallRemaining,
                pct: overallPct,
                requiredPercentage: required,
                safeTarget
            },
            data: analytics
        });

    } catch (error) {
        console.error("Attendance Analytics Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to calculate attendance analytics"
        });
    }
};
