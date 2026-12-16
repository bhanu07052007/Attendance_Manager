import { attendanceRecords } from "../data/store.js";

export const markAttendance = (req, res) => {

    const { studentId, subjectId, date, status } = req.body;

    const validStatuses = ["Present", "Absent", "Cancelled"];

    if (!studentId || !subjectId || !date || !validStatuses.includes(status)) {
        return res.status(400).json({
            success: false,
            message: "Invalid attendance information"
        });
    }

    const record = {
        id: Date.now().toString(),
        studentId,
        subjectId,
        date,
        status
    };

    attendanceRecords.push(record);

    res.status(201).json({
        success: true,
        data: record
    });
};

export const getAttendance = (req, res) => {

    const records = attendanceRecords.filter(
        record => record.studentId === req.params.studentId
    );

    res.json({
        success: true,
        data: records
    });
};