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
exports.createGoogleMeetLink = exports.exchangeGoogleAuthCode = exports.getGoogleCalendarConnectUrl = exports.isGoogleCalendarConnected = void 0;
const crypto_1 = __importDefault(require("crypto"));
const db_1 = require("../database/db");
let googleApis = null;
try {
    googleApis = require("googleapis");
}
catch (_a) {
    googleApis = null;
}
const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events";
const getOAuthClient = () => {
    const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI;
    if (!(googleApis === null || googleApis === void 0 ? void 0 : googleApis.google) || !clientId || !clientSecret || !redirectUri) {
        return null;
    }
    return new googleApis.google.auth.OAuth2(clientId, clientSecret, redirectUri);
};
const getSavedOAuthToken = () => __awaiter(void 0, void 0, void 0, function* () {
    const [rows] = yield db_1.db.execute(`SELECT access_token, refresh_token, expiry_date
         FROM google_calendar_oauth_tokens
         ORDER BY id DESC
         LIMIT 1`);
    return rows[0];
});
const isGoogleCalendarConnected = () => __awaiter(void 0, void 0, void 0, function* () {
    const token = yield getSavedOAuthToken();
    return Boolean(token === null || token === void 0 ? void 0 : token.refresh_token);
});
exports.isGoogleCalendarConnected = isGoogleCalendarConnected;
const getGoogleCalendarConnectUrl = () => {
    const oauthClient = getOAuthClient();
    if (!oauthClient) {
        throw new Error("Google OAuth is not configured. Set GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET and GOOGLE_OAUTH_REDIRECT_URI.");
    }
    return oauthClient.generateAuthUrl({
        access_type: "offline",
        prompt: "consent",
        scope: [CALENDAR_SCOPE],
    });
};
exports.getGoogleCalendarConnectUrl = getGoogleCalendarConnectUrl;
const exchangeGoogleAuthCode = (code) => __awaiter(void 0, void 0, void 0, function* () {
    const oauthClient = getOAuthClient();
    if (!oauthClient) {
        throw new Error("Google OAuth is not configured. Set GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET and GOOGLE_OAUTH_REDIRECT_URI.");
    }
    const { tokens } = yield oauthClient.getToken(code);
    if (!tokens.refresh_token) {
        throw new Error("Google did not return a refresh token. Reconnect with prompt=consent.");
    }
    yield db_1.db.execute("DELETE FROM google_calendar_oauth_tokens");
    yield db_1.db.execute(`INSERT INTO google_calendar_oauth_tokens
        (access_token, refresh_token, scope, token_type, expiry_date)
        VALUES (?, ?, ?, ?, ?)`, [
        tokens.access_token || null,
        tokens.refresh_token,
        tokens.scope || null,
        tokens.token_type || null,
        tokens.expiry_date || null,
    ]);
});
exports.exchangeGoogleAuthCode = exchangeGoogleAuthCode;
const createGoogleMeetLink = (title_1, startDateTime_1, ...args_1) => __awaiter(void 0, [title_1, startDateTime_1, ...args_1], void 0, function* (title, startDateTime, attendeeEmails = []) {
    var _a, _b, _c, _d, _e, _f;
    const oauthClient = getOAuthClient();
    if (!oauthClient) {
        throw new Error("Google OAuth is not configured. Set GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET and GOOGLE_OAUTH_REDIRECT_URI.");
    }
    const savedToken = yield getSavedOAuthToken();
    if (!(savedToken === null || savedToken === void 0 ? void 0 : savedToken.refresh_token)) {
        throw new Error("Google Calendar is not connected. Open /api/v1/auth/google/connect-url first.");
    }
    oauthClient.setCredentials({
        access_token: savedToken.access_token || undefined,
        refresh_token: savedToken.refresh_token,
        expiry_date: savedToken.expiry_date || undefined,
    });
    const calendar = googleApis.google.calendar({
        version: "v3",
        auth: oauthClient,
    });
    const calendarId = process.env.GOOGLE_CALENDAR_ID || "primary";
    const start = new Date(startDateTime);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const buildRequestBody = (withConferenceType) => ({
        summary: title,
        start: { dateTime: start.toISOString() },
        end: { dateTime: end.toISOString() },
        attendees: attendeeEmails.map((email) => ({ email })),
        conferenceData: {
            createRequest: withConferenceType
                ? {
                    requestId: crypto_1.default.randomUUID(),
                    conferenceSolutionKey: { type: "hangoutsMeet" },
                }
                : {
                    requestId: crypto_1.default.randomUUID(),
                },
        },
    });
    let response;
    try {
        response = yield calendar.events.insert({
            calendarId,
            conferenceDataVersion: 1,
            sendUpdates: attendeeEmails.length > 0 ? "all" : "none",
            requestBody: buildRequestBody(true),
        });
    }
    catch (error) {
        const message = ((_c = (_b = (_a = error === null || error === void 0 ? void 0 : error.response) === null || _a === void 0 ? void 0 : _a.data) === null || _b === void 0 ? void 0 : _b.error) === null || _c === void 0 ? void 0 : _c.message) || (error === null || error === void 0 ? void 0 : error.message) || "";
        if (message.toLowerCase().includes("invalid conference type value")) {
            response = yield calendar.events.insert({
                calendarId,
                conferenceDataVersion: 1,
                sendUpdates: attendeeEmails.length > 0 ? "all" : "none",
                requestBody: buildRequestBody(false),
            });
        }
        else {
            throw error;
        }
    }
    const realMeetLink = response.data.hangoutLink ||
        ((_f = (_e = (_d = response.data.conferenceData) === null || _d === void 0 ? void 0 : _d.entryPoints) === null || _e === void 0 ? void 0 : _e.find((entry) => entry.entryPointType === "video")) === null || _f === void 0 ? void 0 : _f.uri);
    if (!realMeetLink) {
        throw new Error("Google Calendar event was created but Meet link was not returned.");
    }
    return realMeetLink;
});
exports.createGoogleMeetLink = createGoogleMeetLink;
