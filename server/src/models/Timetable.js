import mongoose from "mongoose";

const timetableSchema = new mongoose.Schema({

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

    day: {
        type: String,
        enum: [
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
            "Sunday"
        ],
        required: true
    },

    startTime: {
        type: String,
        required: true
    },

    endTime: {
        type: String,
        required: true
    },

    classroom: {
        type: String,
        default: ""
    }

}, { timestamps: true });

timetableSchema.index({
    student: 1,
    day: 1
});

const Timetable = mongoose.model("Timetable", timetableSchema);

export default Timetable;