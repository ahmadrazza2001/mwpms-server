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
exports.sendMail = void 0;
const nodemailer_1 = __importDefault(require("nodemailer"));
const transport = nodemailer_1.default.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER && process.env.SMTP_PASS
        ? {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
        }
        : undefined,
});
const canSendEmails = () => Boolean(process.env.SMTP_HOST && process.env.MAIL_FROM);
const sendMail = (to, subject, html, options) => __awaiter(void 0, void 0, void 0, function* () {
    if (!canSendEmails()) {
        if (options === null || options === void 0 ? void 0 : options.throwOnMissingConfig) {
            throw new Error("SMTP is not configured. Please set SMTP_HOST and MAIL_FROM.");
        }
        console.warn("SMTP not configured. Skipping email delivery.");
        return;
    }
    yield transport.sendMail({
        from: process.env.MAIL_FROM,
        to,
        subject,
        html,
    });
});
exports.sendMail = sendMail;
