const crypto = require("crypto");

/** Six-digit one-time code from a cryptographically secure source. */
function generateOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

/** OTPs are stored as a keyed hash so a database read doesn't reveal live codes. */
function hashOtp(otp) {
  return crypto
    .createHmac("sha256", process.env.JWT_SECRET)
    .update(String(otp))
    .digest("hex");
}

/**
 * Compares a submitted code with the stored value. Rows written before hashing
 * was introduced hold the plain 6-digit code; they expire within minutes.
 */
function otpMatches(stored, submitted) {
  if (stored == null || submitted == null) return false;
  const input = String(submitted).trim();
  const expected = /^\d{6}$/.test(stored) ? stored : null;
  const a = Buffer.from(expected ?? stored);
  const b = Buffer.from(expected ? input : hashOtp(input));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = { generateOtp, hashOtp, otpMatches };
