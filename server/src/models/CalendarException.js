import mongoose from "mongoose";

const calendarExceptionSchema = new mongoose.Schema(
    {
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        date: {
            type: Date,
            required: true
        },

        type: {
            type: String,
            enum: ["HOLIDAY", "CANCELLED"],
            required: true
        },

        subject: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Subject",
            default: null
        },

        reason: {
            type: String,
            trim: true
        }
    },
    { timestamps: true }
);

const CalendarException = mongoose.model(
    "CalendarException",
    calendarExceptionSchema
);

export default CalendarException;