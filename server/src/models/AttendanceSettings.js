import mongoose from "mongoose";

const attendanceSettingsSchema = new mongoose.Schema(
    {
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        requiredPercentage: {
            type: Number,
            required: true,
            min: 1,
            max: 100
        },

        safetyMargin: {
            type: Number,
            required: true,
            min: 0,
            max: 99
        },

        semesterEndDate: {
            type: Date,
            required: true
        }
    },
    {
        timestamps: true
    }
);

attendanceSettingsSchema.index(
    { student: 1 },
    { unique: true }
);

const AttendanceSettings = mongoose.model(
    "AttendanceSettings",
    attendanceSettingsSchema
);

export default AttendanceSettings;