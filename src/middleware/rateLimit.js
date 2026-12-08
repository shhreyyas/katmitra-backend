const { rateLimit, ipKeyGenerator } = require("express-rate-limit");
const { errorResponse } = require("../utils/response");
const { apiMessage } = require("../utils/apiMessages");
const { getRequestedLanguage } = require("../utils/localization");

const tooMany = (req, res) =>
  errorResponse(
    res,
    apiMessage("auth.rateLimited", getRequestedLanguage(req)),
    429,
    "RATE_LIMITED",
  );

const emailOf = (req) =>
  typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";

/**
 * Per-email limiter for login/OTP/reset endpoints. Keying on the email (not only
 * the IP) means it works the same behind a proxy and can't be dodged by rotating
 * IPs. Requests without an email fall back to the client IP.
 */
const perAccount = (windowMinutes, limit, idOf = emailOf) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    keyGenerator: (req) => idOf(req) || ipKeyGenerator(req.ip),
    handler: tooMany,
  });

const phoneOf = (req) =>
  typeof req.body?.phone === "string" ? req.body.phone.replace(/\D/g, "") : "";

/** Broad per-IP ceiling on the unauthenticated auth endpoints. */
const authIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: tooMany,
});

module.exports = {
  authIpLimiter,
  signInLimiter: perAccount(15, 10),
  otpVerifyLimiter: perAccount(15, 10),
  otpSendLimiter: perAccount(15, 5),
  contactLimiter: perAccount(60, 5, phoneOf),
};
