import jwt from "jsonwebtoken";
import Session from "../models/Session.js";

const authMiddleware = async (req, res, next) => {
    try {
        // Extract token from Authorization header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Access denied. No token provided."
            });
        }

        const token = authHeader.split(" ")[1];

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Access denied. No token provided."
            });
        }

        // Verify JWT signature and expiration using explicit algorithm
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            { algorithms: ["HS256"] }
        );

        const studentId =
            decoded.id ||
            decoded._id ||
            decoded.userId ||
            decoded.sub;

        if (!studentId || !decoded.jti) {
            return res.status(401).json({
                success: false,
                message: "Invalid authentication token."
            });
        }

        // Verify server-side session exists, belongs to this student, and is not revoked or expired
        const session = await Session.findOne({
            jti: decoded.jti,
            student: studentId,
            revokedAt: null,
            expiresAt: { $gt: new Date() }
        }).lean();

        if (!session) {
            return res.status(401).json({
                success: false,
                message: "Session has expired or been revoked. Please sign in again."
            });
        }

        // Attach verified student identity and session metadata
        req.user = {
            id: studentId.toString(),
            role: decoded.role,
            rememberMe: Boolean(session.rememberMe),
            jti: decoded.jti
        };
        req.session = session;

        return next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token."
        });
    }
};

export default authMiddleware;
