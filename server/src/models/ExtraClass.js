import mongoose from "mongoose";

const extraClassSchema = new mongoose.Schema(
    {
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        subject: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Subject",
            required: true
        },

        date: {
            type: Date,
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
            trim: true,
            default: ""
        },

        classType: {
            type: String,
            enum: ["EXTRA"],
            default: "EXTRA"
        },

        isCancelled: {
            type: Boolean,
            default: false
        }
    },
    { timestamps: true }
);

extraClassSchema.index({ student: 1, date: 1, startTime: 1 });

const ExtraClass = mongoose.model("ExtraClass", extraClassSchema);

export default ExtraClass;
