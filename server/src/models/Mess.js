import mongoose from "mongoose";

const messSchema = new mongoose.Schema({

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
        required: true,
        unique: true
    },

    breakfast: [{
        type: String
    }],

    lunch: [{
        type: String
    }],

    snacks: [{
        type: String
    }],

    dinner: [{
        type: String
    }]

}, { timestamps: true });

const Mess = mongoose.model("Mess", messSchema);

export default Mess;