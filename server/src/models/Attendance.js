import mongoose from "mongoose";

const attendanceSchema = new mongoose.Schema(
    {
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        subject: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Subject",
            required: true
        },

        timetable: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Timetable",
            required: true
        },

        date: {
            type: Date,
            required: true
        },

        status: {
            type: String,
            enum: ["Present", "Absent"],
            required: true,
            default: "Present"
        }
    },
    {
        timestamps: true
    }
);

// Prevent duplicate attendance for the same class on the same date.
attendanceSchema.index(
    {
        student: 1,
        timetable: 1,
        date: 1
    },
    {
        unique: true
    }
);

const Attendance = mongoose.model("Attendance", attendanceSchema);

export default Attendance;