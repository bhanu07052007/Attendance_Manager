import { students } from "../data/store.js";

export const createStudent = (req, res) => {

    const { name, email, rollNumber, department, semester } = req.body;

    if (!name || !email || !rollNumber || !department || !semester) {
        return res.status(400).json({
            success: false,
            message: "All fields are required"
        });
    }

    const student = {
        id: Date.now().toString(),
        name,
        email,
        rollNumber,
        department,
        semester
    };

    students.push(student);

    res.status(201).json({
        success: true,
        message: "Student created successfully",
        data: student
    });
};

export const getStudents = (req, res) => {

    res.json({
        success: true,
        data: students
    });

};