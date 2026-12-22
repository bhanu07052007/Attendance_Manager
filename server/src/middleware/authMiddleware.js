import jwt from "jsonwebtoken";

const authMiddleware = (req, res, next) => {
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

        // Verify JWT
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Extract authenticated student ID
        const studentId =
            decoded.id ||
            decoded._id ||
            decoded.userId ||
            decoded.sub;

        if (!studentId) {
            return res.status(401).json({
                success: false,
                message: "Invalid authentication token."
            });
        }

        // Attach authenticated student information
        req.user = {
            ...decoded,
            id: studentId
        };

        next();

    } catch (error) {

        return res.status(401).json({
            success: false,
            message: "Invalid or expired token."
        });

    }
};

export default authMiddleware;