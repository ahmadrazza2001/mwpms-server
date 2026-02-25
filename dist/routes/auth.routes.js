"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const auth_controller_1 = require("../controllers/auth.controller");
const authRouter = express_1.default.Router();
authRouter.post("/register", auth_controller_1.register);
authRouter.post("/login", auth_controller_1.login);
authRouter.post("/forgot-password/request-otp", auth_controller_1.requestPasswordResetOtp);
authRouter.post("/forgot-password/verify-otp", auth_controller_1.verifyPasswordResetOtp);
authRouter.post("/forgot-password/reset", auth_controller_1.resetPasswordWithOtp);
authRouter.get("/google/connect-url", auth_controller_1.getGoogleConnectUrl);
authRouter.get("/google/callback", auth_controller_1.googleOAuthCallback);
authRouter.get("/google/status", auth_controller_1.googleConnectStatus);
exports.default = authRouter;
