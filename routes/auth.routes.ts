import express from "express";
import {
    register,
    login,
    requestPasswordResetOtp,
    verifyPasswordResetOtp,
    resetPasswordWithOtp,
    getGoogleConnectUrl,
    googleOAuthCallback,
    googleConnectStatus,
} from "../controllers/auth.controller";

const authRouter = express.Router();

authRouter.post("/register", register);
authRouter.post("/login", login);
authRouter.post("/forgot-password/request-otp", requestPasswordResetOtp);
authRouter.post("/forgot-password/verify-otp", verifyPasswordResetOtp);
authRouter.post("/forgot-password/reset", resetPasswordWithOtp);
authRouter.get("/google/connect-url", getGoogleConnectUrl);
authRouter.get("/google/callback", googleOAuthCallback);
authRouter.get("/google/status", googleConnectStatus);

export default authRouter;
