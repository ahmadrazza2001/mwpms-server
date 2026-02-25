"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.googleConnectStatus = exports.googleOAuthCallback = exports.getGoogleConnectUrl = exports.resetPasswordWithOtp = exports.verifyPasswordResetOtp = exports.requestPasswordResetOtp = exports.login = exports.register = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const db_1 = require("../database/db");
const mail_service_1 = require("../services/mail.service");
const meet_service_1 = require("../services/meet.service");
const register = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { name, email, password } = req.body;
    try {
        if (!name || !email || !password) {
            return res.status(400).json({ message: "Missing required fields" });
        }
        const [existingRows] = yield db_1.db.execute("SELECT id FROM users WHERE email = ?", [email]);
        if (existingRows.length > 0) {
            return res.status(409).json({ message: "Email already exists" });
        }
        const hashedPassword = yield bcryptjs_1.default.hash(password, 10);
        yield db_1.db.execute("INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, 'counsellor')", [name, email, hashedPassword]);
        res.status(201).json({ message: "Counsellor registered successfully" });
    }
    catch (error) {
        console.error("Registration failed:", error);
        if ((error === null || error === void 0 ? void 0 : error.code) === "ER_ACCESS_DENIED_ERROR") {
            return res.status(500).json({ message: "Database access denied. Check DB_USER/DB_PASSWORD." });
        }
        if ((error === null || error === void 0 ? void 0 : error.code) === "ER_BAD_DB_ERROR") {
            return res.status(500).json({ message: "Database does not exist. Check DB_NAME." });
        }
        if ((error === null || error === void 0 ? void 0 : error.code) === "ER_NO_SUCH_TABLE") {
            return res.status(500).json({ message: "Missing required table(s). Run schema SQL first." });
        }
        res.status(500).json({
            message: process.env.NODE_ENV === "production"
                ? "Registration failed"
                : `Registration failed: ${(error === null || error === void 0 ? void 0 : error.message) || "Unknown server error"}`,
        });
    }
});
exports.register = register;
const login = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { email, password } = req.body;
    try {
        if (!email || !password) {
            return res.status(400).json({ message: "Email and password required" });
        }
        const [rows] = yield db_1.db.execute("SELECT * FROM users WHERE email = ?", [email]);
        if (rows.length === 0)
            return res.status(404).json({ message: "User not found" });
        const user = rows[0];
        if (user.account_status === "inactive")
            return res.status(403).json({ message: "Account inactive" });
        const isMatch = yield bcryptjs_1.default.compare(password, user.password);
        if (!isMatch)
            return res.status(400).json({ message: "Invalid credentials" });
        const token = jsonwebtoken_1.default.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "1d" });
        res.json({
            token,
            user: { id: user.id, name: user.name, email: user.email, role: user.role },
        });
    }
    catch (_a) {
        res.status(500).json({ message: "Login failed" });
    }
});
exports.login = login;
const generateSixDigitOtp = () => String(Math.floor(100000 + Math.random() * 900000));
const requestPasswordResetOtp = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { email } = req.body;
    try {
        if (!email) {
            return res.status(400).json({ message: "Email is required" });
        }
        const [rows] = yield db_1.db.execute("SELECT id, name FROM users WHERE email = ?", [
            email,
        ]);
        const user = rows[0];
        if (!user) {
            return res.json({
                message: "If your email exists in the system, an OTP has been sent.",
            });
        }
        const otp = generateSixDigitOtp();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
        yield db_1.db.execute("DELETE FROM password_reset_otps WHERE email = ?", [email]);
        yield db_1.db.execute("INSERT INTO password_reset_otps (email, otp_code, expires_at, verified) VALUES (?, ?, ?, 0)", [email, otp, expiresAt]);
        yield (0, mail_service_1.sendMail)(email, "MWPMS Password Reset OTP", `<p>Hello ${user.name || "User"},</p>
             <p>Your password reset OTP is:</p>
             <h2 style="letter-spacing:4px;">${otp}</h2>
             <p>This OTP expires in 10 minutes.</p>`, { throwOnMissingConfig: true });
        return res.json({ message: "OTP sent to your email." });
    }
    catch (error) {
        console.error("requestPasswordResetOtp error:", error);
        return res.status(500).json({
            message: process.env.NODE_ENV === "production"
                ? "Failed to send OTP"
                : `Failed to send OTP: ${(error === null || error === void 0 ? void 0 : error.message) || "Unknown error"}`,
        });
    }
});
exports.requestPasswordResetOtp = requestPasswordResetOtp;
const verifyPasswordResetOtp = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { email, otp } = req.body;
    try {
        if (!email || !otp) {
            return res.status(400).json({ message: "Email and OTP are required" });
        }
        const [rows] = yield db_1.db.execute(`SELECT id, expires_at
             FROM password_reset_otps
             WHERE email = ? AND otp_code = ?
             ORDER BY created_at DESC
             LIMIT 1`, [email, otp]);
        const otpRow = rows[0];
        if (!otpRow) {
            return res.status(400).json({ message: "Invalid OTP" });
        }
        if (new Date(otpRow.expires_at).getTime() < Date.now()) {
            return res.status(400).json({ message: "OTP expired" });
        }
        yield db_1.db.execute("UPDATE password_reset_otps SET verified = 1 WHERE id = ?", [
            otpRow.id,
        ]);
        const resetToken = jsonwebtoken_1.default.sign({ email, purpose: "password_reset" }, process.env.JWT_SECRET, { expiresIn: "15m" });
        return res.json({ message: "OTP verified", resetToken });
    }
    catch (error) {
        console.error("verifyPasswordResetOtp error:", error);
        return res.status(500).json({
            message: process.env.NODE_ENV === "production"
                ? "Failed to verify OTP"
                : `Failed to verify OTP: ${(error === null || error === void 0 ? void 0 : error.message) || "Unknown error"}`,
        });
    }
});
exports.verifyPasswordResetOtp = verifyPasswordResetOtp;
const resetPasswordWithOtp = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { resetToken, newPassword } = req.body;
    try {
        if (!resetToken || !newPassword) {
            return res
                .status(400)
                .json({ message: "resetToken and newPassword are required" });
        }
        const decoded = jsonwebtoken_1.default.verify(resetToken, process.env.JWT_SECRET);
        if (decoded.purpose !== "password_reset") {
            return res.status(400).json({ message: "Invalid reset token" });
        }
        const hashedPassword = yield bcryptjs_1.default.hash(newPassword, 10);
        yield db_1.db.execute("UPDATE users SET password = ? WHERE email = ?", [
            hashedPassword,
            decoded.email,
        ]);
        yield db_1.db.execute("DELETE FROM password_reset_otps WHERE email = ?", [
            decoded.email,
        ]);
        return res.json({ message: "Password reset successful" });
    }
    catch (error) {
        console.error("resetPasswordWithOtp error:", error);
        return res.status(400).json({
            message: process.env.NODE_ENV === "production"
                ? "Password reset failed"
                : `Password reset failed: ${(error === null || error === void 0 ? void 0 : error.message) || "Invalid token"}`,
        });
    }
});
exports.resetPasswordWithOtp = resetPasswordWithOtp;
const getGoogleConnectUrl = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const url = (0, meet_service_1.getGoogleCalendarConnectUrl)();
        res.json({ url });
    }
    catch (error) {
        res.status(500).json({ message: (error === null || error === void 0 ? void 0 : error.message) || "Failed to generate Google connect URL" });
    }
});
exports.getGoogleConnectUrl = getGoogleConnectUrl;
const googleOAuthCallback = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const code = req.query.code;
    if (!code) {
        return res.status(400).send("Missing Google OAuth code");
    }
    try {
        yield (0, meet_service_1.exchangeGoogleAuthCode)(code);
        res.send("Google Calendar connected successfully. You can close this tab and return to MWPMS.");
    }
    catch (error) {
        res.status(500).send((error === null || error === void 0 ? void 0 : error.message) || "Google OAuth callback failed");
    }
});
exports.googleOAuthCallback = googleOAuthCallback;
const googleConnectStatus = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const connected = yield (0, meet_service_1.isGoogleCalendarConnected)();
        res.json({ connected });
    }
    catch (error) {
        res.status(500).json({ message: (error === null || error === void 0 ? void 0 : error.message) || "Failed to check Google connection status" });
    }
});
exports.googleConnectStatus = googleConnectStatus;
