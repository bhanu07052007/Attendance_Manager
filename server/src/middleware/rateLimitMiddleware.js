// Dependency-free sliding-window rate limiter for auth endpoints.
// Note: state is per-process memory; for multi-instance production deployments use Redis.

const stores = new Map();

const getStore = (name) => {
    if (!stores.has(name)) {
        stores.set(name, new Map());
    }
    return stores.get(name);
};

export const resetRateLimitStores = () => {
    for (const store of stores.values()) {
        store.clear();
    }
};

const getClientIp = (req) => {
    const forwarded = req.headers["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.trim()) {
        return forwarded.split(",")[0].trim();
    }
    return req.ip || req.socket?.remoteAddress || "unknown";
};

export const createRateLimiter = ({
    name,
    windowMs,
    max,
    keyFn,
    message = "Too many requests. Please try again later."
}) => {
    const store = getStore(name);

    return (req, res, next) => {
        const now = Date.now();
        const key = keyFn(req);

        if (!key) {
            return next();
        }

        const timestamps = (store.get(key) || []).filter(
            (ts) => now - ts < windowMs
        );

        if (timestamps.length >= max) {
            const oldestInWindow = timestamps[0];
            const retryAfterSeconds = Math.max(
                1,
                Math.ceil((windowMs - (now - oldestInWindow)) / 1000)
            );
            res.setHeader("Retry-After", String(retryAfterSeconds));
            return res.status(429).json({
                success: false,
                retryAfterSeconds,
                message
            });
        }

        timestamps.push(now);
        store.set(key, timestamps);

        // Opportunistic cleanup to keep memory bounded
        if (store.size > 5000) {
            for (const [k, list] of store.entries()) {
                const active = list.filter((ts) => now - ts < windowMs);
                if (active.length === 0) store.delete(k);
                else store.set(k, active);
            }
        }

        return next();
    };
};

// OTP send limits: max 10 per 15 min per IP, max 5 per 15 min per email
export const sendOtpIpLimiter = createRateLimiter({
    name: "send-otp-ip",
    windowMs: 15 * 60 * 1000,
    max: 10,
    keyFn: (req) => getClientIp(req),
    message: "Too many OTP requests from this network. Please wait before trying again."
});

export const sendOtpEmailLimiter = createRateLimiter({
    name: "send-otp-email",
    windowMs: 15 * 60 * 1000,
    max: 5,
    keyFn: (req) =>
        typeof req.body?.email === "string"
            ? req.body.email.trim().toLowerCase()
            : null,
    message: "Too many OTP requests for this email. Please wait before trying again."
});

// OTP verify limit: max 20 per 15 min per IP (in addition to 5 attempts per OTP in MongoDB)
export const verifyOtpIpLimiter = createRateLimiter({
    name: "verify-otp-ip",
    windowMs: 15 * 60 * 1000,
    max: 20,
    keyFn: (req) => getClientIp(req),
    message: "Too many verification attempts. Please wait before trying again."
});
