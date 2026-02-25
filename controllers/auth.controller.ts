import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "../database/db";
import { UserRow } from "../types";
import { sendMail } from "../services/mail.service";
import {
    exchangeGoogleAuthCode,
    getGoogleCalendarConnectUrl,
    isGoogleCalendarConnected,
} from "../services/meet.service";

export const register = async (req: Request, res: Response) => {
    const { name, email, password } = req.body;

    try {
        if (!name || !email || !password) {
            return res.status(400).json({ message: "Missing required fields" });
        }

        const [existingRows] = await db.execute(
            "SELECT id FROM users WHERE email = ?",
            [email]
        );
        if ((existingRows as any[]).length > 0) {
            return res.status(409).json({ message: "Email already exists" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await db.execute(
            "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, 'counsellor')",
            [name, email, hashedPassword]
        );

        res.status(201).json({ message: "Counsellor registered successfully" });
    } catch (error: any) {
        console.error("Registration failed:", error);

        if (error?.code === "ER_ACCESS_DENIED_ERROR") {
            return res.status(500).json({ message: "Database access denied. Check DB_USER/DB_PASSWORD." });
        }

        if (error?.code === "ER_BAD_DB_ERROR") {
            return res.status(500).json({ message: "Database does not exist. Check DB_NAME." });
        }

        if (error?.code === "ER_NO_SUCH_TABLE") {
            return res.status(500).json({ message: "Missing required table(s). Run schema SQL first." });
        }

        res.status(500).json({
            message:
                process.env.NODE_ENV === "production"
                    ? "Registration failed"
                    : `Registration failed: ${error?.message || "Unknown server error"}`,
        });
    }
};

export const login = async (req: Request, res: Response) => {
    const { email, password } = req.body;

    try {
        if (!email || !password) {
            return res.status(400).json({ message: "Email and password required" });
        }

        const [rows] = await db.execute(
            "SELECT * FROM users WHERE email = ?",
            [email]
        );

        if ((rows as UserRow[]).length === 0)
            return res.status(404).json({ message: "User not found" });

        const user = (rows as UserRow[])[0];

        if (user.account_status === "inactive")
            return res.status(403).json({ message: "Account inactive" });

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch)
            return res.status(400).json({ message: "Invalid credentials" });

        const token = jwt.sign(
            { id: user.id, role: user.role },
            process.env.JWT_SECRET as string,
            { expiresIn: "1d" }
        );

        res.json({
            token,
            user: { id: user.id, name: user.name, email: user.email, role: user.role },
        });
    } catch {
        res.status(500).json({ message: "Login failed" });
    }
};

const generateSixDigitOtp = () =>
    String(Math.floor(100000 + Math.random() * 900000));

export const requestPasswordResetOtp = async (req: Request, res: Response) => {
    const { email } = req.body;

    try {
        if (!email) {
            return res.status(400).json({ message: "Email is required" });
        }

        const [rows] = await db.execute("SELECT id, name FROM users WHERE email = ?", [
            email,
        ]);
        const user = (rows as any[])[0];

        if (!user) {
            return res.json({
                message:
                    "If your email exists in the system, an OTP has been sent.",
            });
        }

        const otp = generateSixDigitOtp();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

        await db.execute("DELETE FROM password_reset_otps WHERE email = ?", [email]);
        await db.execute(
            "INSERT INTO password_reset_otps (email, otp_code, expires_at, verified) VALUES (?, ?, ?, 0)",
            [email, otp, expiresAt]
        );

        await sendMail(
            email,
            "MWPMS Password Reset OTP",
            `<p>Hello ${user.name || "User"},</p>
             <p>Your password reset OTP is:</p>
             <h2 style="letter-spacing:4px;">${otp}</h2>
             <p>This OTP expires in 10 minutes.</p>`,
            { throwOnMissingConfig: true }
        );

        return res.json({ message: "OTP sent to your email." });
    } catch (error: any) {
        console.error("requestPasswordResetOtp error:", error);
        return res.status(500).json({
            message:
                process.env.NODE_ENV === "production"
                    ? "Failed to send OTP"
                    : `Failed to send OTP: ${error?.message || "Unknown error"}`,
        });
    }
};

export const verifyPasswordResetOtp = async (req: Request, res: Response) => {
    const { email, otp } = req.body;

    try {
        if (!email || !otp) {
            return res.status(400).json({ message: "Email and OTP are required" });
        }

        const [rows] = await db.execute(
            `SELECT id, expires_at
             FROM password_reset_otps
             WHERE email = ? AND otp_code = ?
             ORDER BY created_at DESC
             LIMIT 1`,
            [email, otp]
        );
        const otpRow = (rows as any[])[0];

        if (!otpRow) {
            return res.status(400).json({ message: "Invalid OTP" });
        }

        if (new Date(otpRow.expires_at).getTime() < Date.now()) {
            return res.status(400).json({ message: "OTP expired" });
        }

        await db.execute("UPDATE password_reset_otps SET verified = 1 WHERE id = ?", [
            otpRow.id,
        ]);

        const resetToken = jwt.sign(
            { email, purpose: "password_reset" },
            process.env.JWT_SECRET as string,
            { expiresIn: "15m" }
        );

        return res.json({ message: "OTP verified", resetToken });
    } catch (error: any) {
        console.error("verifyPasswordResetOtp error:", error);
        return res.status(500).json({
            message:
                process.env.NODE_ENV === "production"
                    ? "Failed to verify OTP"
                    : `Failed to verify OTP: ${error?.message || "Unknown error"}`,
        });
    }
};

export const resetPasswordWithOtp = async (req: Request, res: Response) => {
    const { resetToken, newPassword } = req.body;

    try {
        if (!resetToken || !newPassword) {
            return res
                .status(400)
                .json({ message: "resetToken and newPassword are required" });
        }

        const decoded = jwt.verify(
            resetToken,
            process.env.JWT_SECRET as string
        ) as { email: string; purpose: string };

        if (decoded.purpose !== "password_reset") {
            return res.status(400).json({ message: "Invalid reset token" });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await db.execute("UPDATE users SET password = ? WHERE email = ?", [
            hashedPassword,
            decoded.email,
        ]);
        await db.execute("DELETE FROM password_reset_otps WHERE email = ?", [
            decoded.email,
        ]);

        return res.json({ message: "Password reset successful" });
    } catch (error: any) {
        console.error("resetPasswordWithOtp error:", error);
        return res.status(400).json({
            message:
                process.env.NODE_ENV === "production"
                    ? "Password reset failed"
                    : `Password reset failed: ${error?.message || "Invalid token"}`,
        });
    }
};

export const getGoogleConnectUrl = async (req: Request, res: Response) => {
    try {
        const url = getGoogleCalendarConnectUrl();
        res.json({ url });
    } catch (error: any) {
        res.status(500).json({ message: error?.message || "Failed to generate Google connect URL" });
    }
};

export const googleOAuthCallback = async (req: Request, res: Response) => {
    const code = req.query.code as string | undefined;
    if (!code) {
        return res.status(400).send("Missing Google OAuth code");
    }

    try {
        await exchangeGoogleAuthCode(code);
        res.send(
            "Google Calendar connected successfully. You can close this tab and return to MWPMS."
        );
    } catch (error: any) {
        res.status(500).send(error?.message || "Google OAuth callback failed");
    }
};

export const googleConnectStatus = async (req: Request, res: Response) => {
    try {
        const connected = await isGoogleCalendarConnected();
        res.json({ connected });
    } catch (error: any) {
        res.status(500).json({ message: error?.message || "Failed to check Google connection status" });
    }
};
