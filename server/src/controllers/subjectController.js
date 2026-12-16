import { subjects } from "../data/store.js";

export const addSubject = (req, res) => {

    const { studentId, subjectName, subjectCode } = req.body;

    if (!studentId || !subjectName || !subjectCode) {
        return res.status(400).json({
            success: false,
            message: "All fields are required"
        });
    }

    const subject = {
        id: Date.now().toString(),
        studentId,
        subjectName,
        subjectCode
    };

    subjects.push(subject);

    res.status(201).json({
        success: true,
        data: subject
    });
};

export const getSubjects = (req, res) => {

    const studentSubjects = subjects.filter(
        subject => subject.studentId === req.params.studentId
    );

    res.json({
        success: true,
        data: studentSubjects
    });
};