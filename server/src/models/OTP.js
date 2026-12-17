import mongoose from "mongoose";

const otpSchema = new mongoose.Schema({

    email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true
    },

    name: {
        type: String,
        required: true
    },

    passwordHash: {
        type: String,
        required: true
    },

    otpHash: {
        type: String,
        required: true
    },

    attempts: {
        type: Number,
        default: 0
    },

    expiresAt: {
        type: Date,
        required: true,
        expires: 0
    }

}, {
    timestamps: true
});

const OTP = mongoose.model("OTP", otpSchema);

export default OTP;