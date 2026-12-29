import "dotenv/config";

import generateOTP from "./utils/otpGenerator.js";
import sendOTPEmail from "./utils/sendOTPEmail.js";

const testOTPEmail = async () => {
    const recipient = process.argv[2] || "cs24b1032@iiitdm.ac.in";

    try {
        // Generate OTP (never log OTP values)
        const otp = generateOTP();

        const result = await sendOTPEmail(recipient, otp);

        console.log("OTP email sent successfully! Gmail Message ID:", result?.id);
    } catch (error) {
        console.error("Failed to send OTP:", error?.message || "Unknown email error");
        process.exitCode = 1;
    }
};

testOTPEmail();
