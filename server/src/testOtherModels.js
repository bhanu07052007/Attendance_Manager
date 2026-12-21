import "dotenv/config";
import mongoose from "mongoose";

import connectDB from "./db.js";

import User from "./models/User.js";
import Subject from "./models/Subject.js";
import Timetable from "./models/Timetable.js";
import Attendance from "./models/Attendance.js";
import Mess from "./models/Mess.js";

const testOtherModels = async () => {
    let timetableId;
    let attendanceId;
    let temporaryMessId;

    try {
        // Connect to MongoDB
        await connectDB();

        console.log("Database connected!");

        // Find existing student
        const student = await User.findOne();

        if (!student) {
            throw new Error("No student found!");
        }

        // Find previously created test subject
        const subject = await Subject.findOne({
            student: student._id,
            code: "TEST-DAY2"
        });

        if (!subject) {
            throw new Error("Test subject not found!");
        }

        // 1. Test Timetable
        const timetable = await Timetable.create({
            student: student._id,
            subject: subject._id,
            day: "Sunday",
            startTime: "10:00",
            endTime: "11:00",
            classroom: "TEST-ROOM"
        });

        timetableId = timetable._id;

        const savedTimetable = await Timetable.findById(
            timetableId
        ).populate("subject");

        console.log("Timetable saved and retrieved!");
        console.log(savedTimetable);

        // 2. Test Attendance
        const attendance = await Attendance.create({
            student: student._id,
            subject: subject._id,
            date: new Date("2099-01-01T00:00:00.000Z"),
            status: "Present"
        });

        attendanceId = attendance._id;

        const savedAttendance = await Attendance.findById(
            attendanceId
        ).populate("subject");

        console.log("Attendance saved and retrieved!");
        console.log(savedAttendance);

        // 3. Test Mess schema
        const messData = {
            day: "Monday",
            breakfast: ["Idli", "Sambar"],
            lunch: ["Rice", "Dal"],
            snacks: ["Fruit"],
            dinner: ["Chapati", "Curry"]
        };

        // Validate the schema without changing an existing menu
        const mess = new Mess(messData);

        await mess.validate();

        console.log("Mess schema validation successful!");

        // Save a temporary menu only if Monday is unused
        const existingMenu = await Mess.findOne({
            day: "Monday"
        });

        if (!existingMenu) {
            const savedMess = await Mess.create(messData);

            temporaryMessId = savedMess._id;

            const retrievedMess = await Mess.findById(
                temporaryMessId
            );

            console.log("Temporary mess menu saved!");
            console.log(retrievedMess);
        } else {
            console.log(
                "Monday menu already exists. Skipping insertion."
            );
        }

        console.log("All model tests completed!");

    } catch (error) {
        console.error("Testing failed:", error.message);

    } finally {
        // Remove temporary test records
        if (timetableId) {
            await Timetable.findByIdAndDelete(timetableId);
        }

        if (attendanceId) {
            await Attendance.findByIdAndDelete(attendanceId);
        }

        if (temporaryMessId) {
            await Mess.findByIdAndDelete(temporaryMessId);
        }

        await mongoose.disconnect();

        console.log("Database connection closed.");
    }
};

testOtherModels();