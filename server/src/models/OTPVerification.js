import mongoose from "mongoose";

const otpVerificationSchema = new mongoose.Schema({

    name: {
        type: String,
        trim: true,
        default: ""
    },

    email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        unique: true
    },

    otpHash: {
        type: String,
        required: true
    },

    expiresAt: {
        type: Date,
        required: true,
        expires: 0
    },

    attempts: {
        type: Number,
        default: 0
    }

}, {
    timestamps: true
});

const OTPVerification = mongoose.model(
    "OTPVerification",
    otpVerificationSchema
);

export default OTPVerification;
