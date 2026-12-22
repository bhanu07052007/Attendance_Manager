import mongoose from "mongoose";

const subjectSchema = new mongoose.Schema({

    name: {
        type: String,
        required: true,
        trim: true
    },

    code: {
        type: String,
        required: true,
        trim: true,
        uppercase: true
    },

    student: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    credits: {
        type: Number,
        default: 0,
        min: 0
    }

}, { timestamps: true });

subjectSchema.index(
    { student: 1, code: 1 },
    { unique: true }
);

const Subject = mongoose.model("Subject", subjectSchema);

export default Subject;