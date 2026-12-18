import "dotenv/config";

import generateOTP from "./utils/otpGenerator.js";
import sendOTPEmail from "./utils/sendOTPEmail.js";

const testOTPEmail = async () => {
    try {
        // Generate OTP
        const otp = generateOTP();

        console.log("Generated OTP:", otp);

        // Send OTP to your email
        await sendOTPEmail("cs24b1032@iiitdm.ac.in", otp);

        console.log("OTP email sent successfully!");

    } catch (error) {
        console.error("Failed to send OTP:", error.message);
    }
};

testOTPEmail();