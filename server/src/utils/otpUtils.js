import crypto from "node:crypto";

export const generateOTP = () => {
    return crypto.randomInt(100000, 1000000).toString();
};

export const hashOTP = (otp) => {
    if (!process.env.OTP_SECRET) {
        throw new Error("OTP_SECRET is not configured");
    }

    return crypto
        .createHmac("sha256", process.env.OTP_SECRET)
        .update(otp)
        .digest("hex");
};

export const verifyOTP = (otp, storedHash) => {
    if (typeof otp !== "string" || typeof storedHash !== "string" || !otp || !storedHash) {
        return false;
    }

    const inputHash = hashOTP(otp);

    const inputBuffer = Buffer.from(inputHash, "hex");
    const storedBuffer = Buffer.from(storedHash, "hex");

    if (inputBuffer.length === 0 || inputBuffer.length !== storedBuffer.length) {
        return false;
    }

    return crypto.timingSafeEqual(inputBuffer, storedBuffer);
};