const express = require("express");
const router = express.Router();
const {
  signup,
  verifyOtp,
  signIn,
  googleSignIn,
  facebookSignIn,
  linkSocialAccount,
  signOut,
  resendOtp,
  forgotPassword,
  verifyForgotOtp,
  newPassword,
  resendForgotOtp,
  updateUserProfile,
  deleteUser,
  updateDevice,
  updateNotificationPreference,
  updateNotificationSettings,
} = require("../controllers/authController");
const authMiddleware = require("../middleware/authMiddleware");
const { uploadProfileImage } = require("../controllers/uploadController");

const {
  authIpLimiter,
  signInLimiter,
  otpVerifyLimiter,
  otpSendLimiter,
} = require("../middleware/rateLimit");

router.post("/v1/signup", authIpLimiter, otpSendLimiter, signup);
router.post("/v1/verify-otp", authIpLimiter, otpVerifyLimiter, verifyOtp);
router.post("/v1/signin", authIpLimiter, signInLimiter, signIn);
router.post("/v1/google-signin", authIpLimiter, googleSignIn);
router.post("/v1/facebook-signin", authIpLimiter, facebookSignIn);
router.post("/v1/resend-otp", authIpLimiter, otpSendLimiter, resendOtp);
router.post("/v1/forgot-password", authIpLimiter, otpSendLimiter, forgotPassword);
router.post("/v1/verify-forgot-otp", authIpLimiter, otpVerifyLimiter, verifyForgotOtp);
router.post("/v1/resend-forgot-otp", authIpLimiter, otpSendLimiter, resendForgotOtp);
router.post("/v1/new-password", authIpLimiter, otpVerifyLimiter, newPassword);
router.post("/v1/signout", authMiddleware, signOut);
router.patch("/v1/device", authMiddleware, updateDevice);
router.patch("/v1/user/notification", authMiddleware, updateNotificationPreference);
router.patch("/v1/user/notification-update", authMiddleware, updateNotificationSettings);
router.post("/v1/upload-profile-image", authMiddleware, uploadProfileImage);
router.patch("/v1/user/profile", authMiddleware, updateUserProfile);
router.post("/v1/user/link-social", authMiddleware, linkSocialAccount);
router.post("/v1/delete-user", authMiddleware, deleteUser);

// User notifications
const {
  listNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
} = require("../controllers/userNotificationController");
router.get("/v1/notifications", authMiddleware, listNotifications);
router.get("/v1/notifications/unread-count", authMiddleware, getUnreadCount);
router.put("/v1/notifications/read-all", authMiddleware, markAllAsRead);
router.put("/v1/notifications/:id/read", authMiddleware, markAsRead);

module.exports = router;
