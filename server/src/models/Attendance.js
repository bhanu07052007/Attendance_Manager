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

        classType: {
            type: String,
            enum: ["REGULAR", "EXTRA"],
            default: "REGULAR"
        },

        timetable: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Timetable",
            default: null
        },

        extraClass: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "ExtraClass",
            default: null
        },

        date: {
            type: Date,
            required: true
        },

        status: {
            type: String,
            enum: ["Present", "Absent", "Cancelled"],
            required: true
        }
    },
    {
        timestamps: true
    }
);

// Prevent duplicate attendance for the same regular timetable class on the same date.
attendanceSchema.index(
    {
        student: 1,
        timetable: 1,
        date: 1
    },
    {
        unique: true,
        partialFilterExpression: {
            timetable: { $type: "objectId" }
        }
    }
);

// Prevent duplicate attendance for the same one-time extra class occurrence.
attendanceSchema.index(
    {
        student: 1,
        extraClass: 1,
        date: 1
    },
    {
        unique: true,
        partialFilterExpression: {
            extraClass: { $type: "objectId" }
        }
    }
);

const Attendance = mongoose.model("Attendance", attendanceSchema);

export default Attendance;
