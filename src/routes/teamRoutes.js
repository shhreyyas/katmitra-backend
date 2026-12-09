const express = require("express");
const { rateLimit } = require("express-rate-limit");
const authMiddleware = require("../middleware/authMiddleware");
const businessContextMiddleware = require("../middleware/businessContextMiddleware");
const requireVerifiedEmail = require("../middleware/requireVerifiedEmail");
const { requireOwner } = require("../utils/teamAccess");
const { errorResponse } = require("../utils/response");
const team = require("../controllers/teamController");

const router = express.Router();

// Invite codes are short, so guessing them has to be slow.
const codeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: (req, res) => errorResponse(res, "Too many attempts. Try again later.", 429, "RATE_LIMITED"),
});

const owner = [authMiddleware, businessContextMiddleware, requireOwner];

router.get("/v1/team", owner, team.getTeam);
router.post("/v1/team/invites", owner, team.createInvite);
router.post("/v1/team/invites/:id/resend", owner, team.resendInvite);
router.delete("/v1/team/invites/:id", owner, team.cancelInvite);
router.delete("/v1/team/members/:userId", owner, team.removeMember);

router.get("/v1/invites/:code", codeLimiter, team.previewInvite);
router.post("/v1/team/join", codeLimiter, authMiddleware, requireVerifiedEmail, team.joinTeam);

module.exports = router;
