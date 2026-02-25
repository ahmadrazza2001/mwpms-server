import crypto from "crypto";
import { db } from "../database/db";

let googleApis: any = null;
try {
    googleApis = require("googleapis");
} catch {
    googleApis = null;
}

const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events";

const getOAuthClient = () => {
    const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI;

    if (!googleApis?.google || !clientId || !clientSecret || !redirectUri) {
        return null;
    }

    return new googleApis.google.auth.OAuth2(clientId, clientSecret, redirectUri);
};

const getSavedOAuthToken = async () => {
    const [rows] = await db.execute(
        `SELECT access_token, refresh_token, expiry_date
         FROM google_calendar_oauth_tokens
         ORDER BY id DESC
         LIMIT 1`
    );
    return (rows as any[])[0];
};

export const isGoogleCalendarConnected = async () => {
    const token = await getSavedOAuthToken();
    return Boolean(token?.refresh_token);
};

export const getGoogleCalendarConnectUrl = () => {
    const oauthClient = getOAuthClient();
    if (!oauthClient) {
        throw new Error(
            "Google OAuth is not configured. Set GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET and GOOGLE_OAUTH_REDIRECT_URI."
        );
    }

    return oauthClient.generateAuthUrl({
        access_type: "offline",
        prompt: "consent",
        scope: [CALENDAR_SCOPE],
    });
};

export const exchangeGoogleAuthCode = async (code: string) => {
    const oauthClient = getOAuthClient();
    if (!oauthClient) {
        throw new Error(
            "Google OAuth is not configured. Set GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET and GOOGLE_OAUTH_REDIRECT_URI."
        );
    }

    const { tokens } = await oauthClient.getToken(code);
    if (!tokens.refresh_token) {
        throw new Error(
            "Google did not return a refresh token. Reconnect with prompt=consent."
        );
    }

    await db.execute("DELETE FROM google_calendar_oauth_tokens");
    await db.execute(
        `INSERT INTO google_calendar_oauth_tokens
        (access_token, refresh_token, scope, token_type, expiry_date)
        VALUES (?, ?, ?, ?, ?)`,
        [
            tokens.access_token || null,
            tokens.refresh_token,
            tokens.scope || null,
            tokens.token_type || null,
            tokens.expiry_date || null,
        ]
    );
};

export const createGoogleMeetLink = async (
    title: string,
    startDateTime: string,
    attendeeEmails: string[] = []
) => {
    const oauthClient = getOAuthClient();
    if (!oauthClient) {
        throw new Error(
            "Google OAuth is not configured. Set GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET and GOOGLE_OAUTH_REDIRECT_URI."
        );
    }

    const savedToken = await getSavedOAuthToken();
    if (!savedToken?.refresh_token) {
        throw new Error(
            "Google Calendar is not connected. Open /api/v1/auth/google/connect-url first."
        );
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

    const buildRequestBody = (withConferenceType: boolean) => ({
        summary: title,
        start: { dateTime: start.toISOString() },
        end: { dateTime: end.toISOString() },
        attendees: attendeeEmails.map((email) => ({ email })),
        conferenceData: {
            createRequest: withConferenceType
                ? {
                      requestId: crypto.randomUUID(),
                      conferenceSolutionKey: { type: "hangoutsMeet" },
                  }
                : {
                      requestId: crypto.randomUUID(),
                  },
        },
    });

    let response: any;
    try {
        response = await calendar.events.insert({
            calendarId,
            conferenceDataVersion: 1,
            sendUpdates: attendeeEmails.length > 0 ? "all" : "none",
            requestBody: buildRequestBody(true),
        });
    } catch (error: any) {
        const message =
            error?.response?.data?.error?.message || error?.message || "";
        if (message.toLowerCase().includes("invalid conference type value")) {
            response = await calendar.events.insert({
                calendarId,
                conferenceDataVersion: 1,
                sendUpdates: attendeeEmails.length > 0 ? "all" : "none",
                requestBody: buildRequestBody(false),
            });
        } else {
            throw error;
        }
    }

    const realMeetLink =
        response.data.hangoutLink ||
        response.data.conferenceData?.entryPoints?.find(
            (entry: any) => entry.entryPointType === "video"
        )?.uri;

    if (!realMeetLink) {
        throw new Error(
            "Google Calendar event was created but Meet link was not returned."
        );
    }

    return realMeetLink;
};
