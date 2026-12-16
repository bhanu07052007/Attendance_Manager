import { timetables } from "../data/store.js";

export const addTimetable = (req, res) => {

    const { studentId, day, subjectId, startTime, endTime } = req.body;

    if (!studentId || !day || !subjectId || !startTime || !endTime) {
        return res.status(400).json({
            success: false,
            message: "All fields are required"
        });
    }

    const entry = {
        id: Date.now().toString(),
        studentId,
        day,
        subjectId,
        startTime,
        endTime
    };

    timetables.push(entry);

    res.status(201).json({
        success: true,
        data: entry
    });
};

export const getTimetable = (req, res) => {

    const schedule = timetables.filter(
        item => item.studentId === req.params.studentId
    );

    res.json({
        success: true,
        data: schedule
    });
};