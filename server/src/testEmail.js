import "dotenv/config";
import transporter from "./config/emailConfig.js";

const testEmailConnection = async () => {
    try {
        await transporter.verify();
        console.log("Gmail connection successful!");
    } catch (error) {
        console.error("Gmail connection failed:", error.message);
    }
};

testEmailConnection();