const { errorResponse } = require("../utils/response");
const { apiMessage } = require("../utils/apiMessages");
const { getRequestedLanguage } = require("../utils/localization");

/**
 * Must run after authMiddleware. Accounts that have not confirmed their email OTP
 * can sign in (to reach the OTP screen) but cannot register or use a business.
 * 403 rather than 401 so the app does not treat it as an expired session while
 * the user is on the OTP screen.
 */
module.exports = (req, res, next) => {
  if (req.authUser && req.authUser.isVerified === false) {
    return errorResponse(
      res,
      apiMessage("auth.emailNotVerified", getRequestedLanguage(req)),
      403,
      "EMAIL_NOT_VERIFIED",
    );
  }
  next();
};
