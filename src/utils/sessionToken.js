const jwt = require("jsonwebtoken");

/** Device type the web admin panel signs in with (not iOS/Android). */
const ADMIN_WEB_DEVICE_TYPE = 3;
/** Admin panel tokens are short-lived and are never refreshed. */
const ADMIN_WEB_TOKEN_TTL = "12h";
/** App tokens expire, but authMiddleware hands out a fresh one while the app is in use. */
const APP_TOKEN_TTL = "90d";
const APP_TOKEN_TTL_SECONDS = 90 * 24 * 60 * 60;
/** Re-issue an app token once it is this old. */
const REFRESH_AFTER_SECONDS = 24 * 60 * 60;

const REFRESHED_TOKEN_HEADER = "x-refreshed-token";

function sessionClaims({ userId, businessId, role, sessionVersion }) {
  return { userId, businessId: businessId ?? null, role, sessionVersion };
}

function signSessionToken(claims, { role, deviceType } = {}) {
  const isAdminWeb =
    (role ?? claims.role) === "admin" && Number(deviceType) === ADMIN_WEB_DEVICE_TYPE;
  return jwt.sign(sessionClaims(claims), process.env.JWT_SECRET, {
    expiresIn: isAdminWeb ? ADMIN_WEB_TOKEN_TTL : APP_TOKEN_TTL,
  });
}

/**
 * App tokens (no expiry, or a lifetime longer than a day) are re-issued once they
 * are a day old so an active user never hits the 90-day expiry. Admin web tokens
 * (12h) are left alone.
 */
function shouldRefresh(decoded, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!decoded?.iat) return true;
  const lifetime = decoded.exp ? decoded.exp - decoded.iat : Infinity;
  if (lifetime <= REFRESH_AFTER_SECONDS) return false;
  return nowSeconds - decoded.iat >= REFRESH_AFTER_SECONDS;
}

module.exports = {
  ADMIN_WEB_DEVICE_TYPE,
  APP_TOKEN_TTL_SECONDS,
  REFRESHED_TOKEN_HEADER,
  signSessionToken,
  shouldRefresh,
};
