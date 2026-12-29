import axios from "axios";

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GMAIL_SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";
const TOKEN_REFRESH_BUFFER_MS = 60 * 1000;
const REQUEST_TIMEOUT_MS = 15 * 1000;

const REQUIRED_GMAIL_ENV_VARS = [
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "GOOGLE_REFRESH_TOKEN",
    "EMAIL_USER"
];

// In-memory access token cache (never logged or returned outside this module)
let cachedAccessToken = null;
let cachedTokenExpiry = 0;
let inFlightRefreshPromise = null;

const getGmailCredentials = () => {
    const missing = REQUIRED_GMAIL_ENV_VARS.filter(
        (key) => typeof process.env[key] !== "string" || !process.env[key].trim()
    );

    if (missing.length > 0) {
        throw new Error(
            `Email service is not configured. Missing environment variables: ${missing.join(", ")}`
        );
    }

    return {
        clientId: process.env.GOOGLE_CLIENT_ID.trim(),
        clientSecret: process.env.GOOGLE_CLIENT_SECRET.trim(),
        refreshToken: process.env.GOOGLE_REFRESH_TOKEN.trim(),
        emailUser: process.env.EMAIL_USER.trim()
    };
};

const clearTokenCache = () => {
    cachedAccessToken = null;
    cachedTokenExpiry = 0;
};

const extractSafeErrorSummary = (error) => {
    const status = error?.response?.status;
    const data = error?.response?.data;

    if (data && typeof data === "object") {
        // OAuth2 token endpoint error shape: { error, error_description }
        if (typeof data.error === "string") {
            const detail =
                typeof data.error_description === "string"
                    ? `: ${data.error_description}`
                    : "";
            return `${status ?? "error"} (${data.error}${detail})`;
        }

        // Gmail API error shape: { error: { code, message, status } }
        if (data.error && typeof data.error === "object") {
            const apiStatus = data.error.status || status || "error";
            const apiMessage =
                typeof data.error.message === "string"
                    ? `: ${data.error.message}`
                    : "";
            return `${apiStatus}${apiMessage}`;
        }
    }

    if (status) {
        return `HTTP ${status}`;
    }

    if (error?.code === "ECONNABORTED") {
        return "request timed out";
    }

    return error?.code || "network error";
};

const sanitizeHeaderValue = (value, fieldName) => {
    if (typeof value !== "string") {
        throw new Error(`Invalid email ${fieldName} header.`);
    }
    if (/[\r\n]/.test(value)) {
        throw new Error(`Email ${fieldName} header contains invalid control characters.`);
    }
    return value.trim();
};

const encodeSubjectHeader = (subject) => {
    const clean = sanitizeHeaderValue(subject, "subject");
    if (/^[\x20-\x7E]*$/.test(clean)) {
        return clean;
    }
    return `=?UTF-8?B?${Buffer.from(clean, "utf8").toString("base64")}?=`;
};

const sanitizeDisplayName = (displayName) => {
    const clean = sanitizeHeaderValue(displayName, "from name");
    return clean.replace(/["\\]/g, "");
};

export const buildRawMimeMessage = ({ fromName = "Attendance Manager", fromEmail, to, subject, html }) => {
    const safeFromEmail = sanitizeHeaderValue(fromEmail, "from");
    const safeTo = sanitizeHeaderValue(to, "to");
    const safeFromName = sanitizeDisplayName(fromName);
    const encodedSubject = encodeSubjectHeader(subject);

    const mimeLines = [
        `From: "${safeFromName}" <${safeFromEmail}>`,
        `To: ${safeTo}`,
        `Subject: ${encodedSubject}`,
        "MIME-Version: 1.0",
        "Content-Type: text/html; charset=UTF-8",
        "Content-Transfer-Encoding: 8bit",
        "",
        html
    ];

    return Buffer.from(mimeLines.join("\r\n"), "utf8").toString("base64url");
};

const fetchNewAccessToken = async ({ clientId, clientSecret, refreshToken }) => {
    const body = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token"
    });

    try {
        const response = await axios.post(GOOGLE_TOKEN_URL, body.toString(), {
            headers: {
                "Content-Type": "application/x-www-form-urlencoded"
            },
            timeout: REQUEST_TIMEOUT_MS
        });

        const accessToken = response?.data?.access_token;
        const expiresInSeconds = Number(response?.data?.expires_in);

        if (typeof accessToken !== "string" || !accessToken.trim()) {
            throw new Error("Gmail OAuth2 token endpoint did not return an access token.");
        }

        const ttlMs =
            Number.isFinite(expiresInSeconds) && expiresInSeconds > 0
                ? Math.max(0, expiresInSeconds * 1000 - TOKEN_REFRESH_BUFFER_MS)
                : 5 * 60 * 1000;

        cachedAccessToken = accessToken;
        cachedTokenExpiry = Date.now() + ttlMs;

        return cachedAccessToken;
    } catch (error) {
        clearTokenCache();
        if (error?.message === "Gmail OAuth2 token endpoint did not return an access token.") {
            throw error;
        }
        throw new Error(`Gmail OAuth2 token refresh failed (${extractSafeErrorSummary(error)})`);
    }
};

const getAccessToken = async (credentials, { forceRefresh = false } = {}) => {
    if (!forceRefresh && cachedAccessToken && Date.now() < cachedTokenExpiry) {
        return cachedAccessToken;
    }

    if (forceRefresh) {
        clearTokenCache();
    }

    if (!inFlightRefreshPromise) {
        inFlightRefreshPromise = fetchNewAccessToken(credentials).finally(() => {
            inFlightRefreshPromise = null;
        });
    }

    return inFlightRefreshPromise;
};

export const sendGmailEmail = async ({ to, subject, html, fromName = "Attendance Manager" }) => {
    const credentials = getGmailCredentials();

    const raw = buildRawMimeMessage({
        fromName,
        fromEmail: credentials.emailUser,
        to,
        subject,
        html
    });

    const postMessage = async (accessToken) =>
        axios.post(
            GMAIL_SEND_URL,
            { raw },
            {
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": "application/json"
                },
                timeout: REQUEST_TIMEOUT_MS
            }
        );

    let accessToken = await getAccessToken(credentials);

    try {
        const response = await postMessage(accessToken);
        const messageId = response?.data?.id;

        if (!messageId) {
            throw new Error("Gmail API did not return a message ID.");
        }

        return {
            id: messageId,
            threadId: response?.data?.threadId ?? null
        };
    } catch (error) {
        // Retry once with a fresh access token if Gmail rejects the cached token
        if (error?.response?.status === 401) {
            accessToken = await getAccessToken(credentials, { forceRefresh: true });
            try {
                const retryResponse = await postMessage(accessToken);
                const messageId = retryResponse?.data?.id;

                if (!messageId) {
                    throw new Error("Gmail API did not return a message ID.");
                }

                return {
                    id: messageId,
                    threadId: retryResponse?.data?.threadId ?? null
                };
            } catch (retryError) {
                if (retryError?.message === "Gmail API did not return a message ID.") {
                    throw retryError;
                }
                throw new Error(
                    `Gmail API send failed after token refresh (${extractSafeErrorSummary(retryError)})`
                );
            }
        }

        if (error?.message === "Gmail API did not return a message ID.") {
            throw error;
        }

        throw new Error(`Gmail API send failed (${extractSafeErrorSummary(error)})`);
    }
};

export const __resetGmailTokenCache = clearTokenCache;
