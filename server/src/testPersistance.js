import "dotenv/config";
import mongoose from "mongoose";

import connectDB from "./db.js";

import User from "./models/User.js";
import Subject from "./models/Subject.js";

const testPersistence = async () => {
    try {
        // Step 1: Connect to MongoDB
        await connectDB();

        console.log("Database connection established!");

        // Step 2: Find an existing student
        const student = await User.findOne();

        if (!student) {
            throw new Error(
                "No student found. Register a student first."
            );
        }

        console.log("Student found:", student.email);

        // Step 3: Insert a test subject
        const subject = await Subject.findOneAndUpdate(
            {
                student: student._id,
                code: "TEST-DAY2"
            },
            {
                $set: {
                    name: "Database Testing",
                    credits: 4
                }
            },
            {
                new: true,
                upsert: true,
                runValidators: true,
                setDefaultsOnInsert: true
            }
        );

        console.log("Subject inserted successfully!");

        // Step 4: Retrieve the subject
        const savedSubject = await Subject.findOne({
            student: student._id,
            code: "TEST-DAY2"
        }).populate("student", "name email");

        console.log("Retrieved Subject:");
        console.log(savedSubject);

        console.log("MongoDB persistence test completed!");

    } catch (error) {
        console.error("Testing failed:", error.message);

    } finally {
        await mongoose.disconnect();
        console.log("Database connection closed.");
    }
};

testPersistence();