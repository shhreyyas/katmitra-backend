const prisma = require("../config/prisma");
const { errorResponse } = require("../utils/response");
const requireVerifiedEmail = require("./requireVerifiedEmail");

/**
 * Resolves business context for the request.
 * - If `x-business-id` is sent, it is used (for future multi-business support).
 * - Otherwise the user's single business is used from the JWT `businessId` claim or DB (`User.businessId`).
 */
const resolveBusinessContext = async (req, res, next) => {
  const userId = req.user?.userId;
  const headerRaw = req.headers["x-business-id"];

  try {
    let resolvedBusinessId = null;
    if (headerRaw && typeof headerRaw === "string" && headerRaw.trim()) {
      resolvedBusinessId = headerRaw.trim();
    } else {
      resolvedBusinessId = req.user?.businessId ?? null;
    }

    // Fast path: authMiddleware already loaded the user's own business, so when
    // that is the business being asked for there is nothing left to verify.
    const ownBusiness = req.authUser?.business;
    if (
      ownBusiness &&
      (resolvedBusinessId ?? req.authUser.businessId) === ownBusiness.id
    ) {
      req.businessId = ownBusiness.id;
      return next();
    }

    let userBusinessId = req.user?.businessId ?? null;
    const needsUserLookup =
      !resolvedBusinessId || resolvedBusinessId !== userBusinessId;

    if (needsUserLookup) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { businessId: true },
      });
      userBusinessId = user?.businessId ?? null;
      if (!resolvedBusinessId) {
        resolvedBusinessId = userBusinessId;
      }
    }

    if (!resolvedBusinessId) {
      return errorResponse(
        res,
        "No business context",
        422,
        "VALIDATION_ERROR",
        "Register a business first, or pass x-business-id when you have multiple businesses.",
      );
    }

    const business = await prisma.business.findUnique({
      where: { id: resolvedBusinessId },
      select: { id: true, createdByUserId: true },
    });

    if (!business) {
      return errorResponse(
        res,
        "Business not found",
        404,
        "NOT_FOUND",
        "No business exists for the given business context.",
      );
    }

    const allowed =
      business.createdByUserId === userId ||
      userBusinessId === resolvedBusinessId;

    if (!allowed) {
      return errorResponse(
        res,
        "You do not have access to this business",
        403,
        "FORBIDDEN",
        "The active business does not belong to your account.",
      );
    }

    req.businessId = resolvedBusinessId;
    next();
  } catch (err) {
    console.error("businessContextMiddleware error:", err.message);
    return errorResponse(res, "Server error", 500, "SERVER_ERROR");
  }
};

module.exports = (req, res, next) =>
  requireVerifiedEmail(req, res, () => resolveBusinessContext(req, res, next));
