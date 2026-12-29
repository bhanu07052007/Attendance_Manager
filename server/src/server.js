import "dotenv/config";
import express from "express";
import cors from "cors";

import connectDB from "./db.js";

// Import Routes
import subjectRoutes from "./routes/subjectRoutes.js";
import timetableRoutes from "./routes/timetableRoutes.js";
import attendanceRoutes from "./routes/attendanceRoutes.js";
import extraClassRoutes from "./routes/extraClassRoutes.js";
import authRoutes from "./routes/authRoutes.js";

const app = express();

// CORS Configuration: restrict origins via ALLOWED_ORIGINS and/or FRONTEND_URL
const normalizeOrigin = (value) => value.trim().replace(/\/+$/, "");

const defaultDevOrigins = [
    "http://localhost:8443",
    "http://localhost:5173",
    "http://127.0.0.1:8443",
    "http://127.0.0.1:5173"
];

const parseOrigins = (value = "") =>
    value
        .split(",")
        .map(normalizeOrigin)
        .filter(Boolean);

const configuredOrigins = [
    ...new Set([
        ...parseOrigins(process.env.ALLOWED_ORIGINS),
        ...parseOrigins(process.env.FRONTEND_URL)
    ])
];

const allowedOrigins =
    process.env.NODE_ENV === "production"
        ? configuredOrigins
        : configuredOrigins.length > 0
            ? configuredOrigins
            : defaultDevOrigins;

const corsOptions = {
    origin(origin, callback) {
        // Allow requests without Origin header (e.g. curl, health checks, server-to-server)
        if (!origin) {
            return callback(null, true);
        }
        if (allowedOrigins.includes(normalizeOrigin(origin))) {
            return callback(null, true);
        }
        return callback(new Error("Origin not allowed by CORS policy"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    optionsSuccessStatus: 204
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));

// Middleware
app.use(express.json());

// Health Check
app.get("/", (req, res) => {
    res.send("Attendance Manager API is running!");
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/subjects", subjectRoutes);
app.use("/api/timetable", timetableRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/extra-classes", extraClassRoutes);

// CORS / JSON error handler (prevents stack trace leakage)
app.use((err, req, res, next) => {
    if (err?.message === "Origin not allowed by CORS policy") {
        return res.status(403).json({
            success: false,
            message: "Origin not allowed."
        });
    }
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
        return res.status(400).json({
            success: false,
            message: "Invalid JSON payload."
        });
    }
    console.error("Unhandled Server Error:", err);
    return res.status(500).json({
        success: false,
        message: "Internal server error."
    });
});

// Server Configuration
const PORT = Number(process.env.PORT) || 5000;
const HOST = "0.0.0.0";

const REQUIRED_ENV_VARS = ["MONGO_URI", "JWT_SECRET", "OTP_SECRET"];

// Start Server
const startServer = async () => {
    try {
        const missing = REQUIRED_ENV_VARS.filter((key) => !process.env[key]);
        if (missing.length > 0) {
            throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
        }

        await connectDB();

        app.listen(PORT, HOST, () => {
            console.log(`Server running on http://${HOST}:${PORT}`);
        });

    } catch (error) {
        console.error("Failed to start server:", error.message);
        process.exit(1);
    }
};

startServer();
