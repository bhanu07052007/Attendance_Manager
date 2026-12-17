import transporter from "../config/emailConfig.js";

const sendOTPEmail = async (email, otp) => {

    await transporter.sendMail({
        from: `"Attendance Manager" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: "Attendance Manager - Email Verification",

        html: `
            <div style="font-family: Arial; padding: 20px;">
                <h2>Attendance Manager</h2>

                <p>Hello,</p>

                <p>Your email verification OTP is:</p>

                <h1 style="letter-spacing: 8px;">
                    ${otp}
                </h1>

                <p>This OTP expires in 5 minutes.</p>

                <p>Do not share this OTP with anyone.</p>

                <p>Regards,<br>Attendance Manager Team</p>
            </div>
        `
    });
};

export default sendOTPEmail;