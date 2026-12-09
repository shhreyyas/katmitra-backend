const crypto = require("crypto");
const prisma = require("../config/prisma");
const { successResponse, errorResponse } = require("../utils/response");
const { sendTeamInviteEmail } = require("../utils/email");
const { logActivity } = require("../utils/activityLog");
const { formatUserResponse } = require("../utils/formatUser");
const { TEAM_ROLES, MAX_TEAM_MEMBERS } = require("../utils/teamAccess");
const { loadBusinessDetailsArray } = require("./authController");

const INVITE_DAYS = 7;
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L
const CODE_LENGTH = 6;
const INVITE_BASE_URL = process.env.INVITE_BASE_URL || "https://www.katmitra.com/invite";

const newCode = () =>
  Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)]).join("");
const normalizeCode = (raw) => String(raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const expiryDate = () => new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000);
const livePending = () => ({ status: "pending", expiresAt: { gt: new Date() } });

const serializeInvite = (i) => ({
  id: i.id,
  name: i.name,
  email: i.email,
  phone: i.phone,
  role: i.role,
  code: i.code,
  link: `${INVITE_BASE_URL}/${i.code}`,
  expires_at: i.expiresAt.toISOString(),
});

const fail = (res, message, code, status = 200) => errorResponse(res, message, status, code);

function serverError(res, label, error) {
  console.error(`${label}:`, error.message);
  return errorResponse(res, "Server error", 500, "SERVER_ERROR");
}

async function emailInvite(invite, businessId, inviterId) {
  if (!invite.email) return;
  const [business, inviter] = await Promise.all([
    prisma.business.findUnique({ where: { id: businessId }, select: { name: true } }),
    prisma.user.findUnique({ where: { id: inviterId }, select: { name: true } }),
  ]);
  await sendTeamInviteEmail(invite.email, {
    businessName: business?.name,
    inviterName: inviter?.name,
    inviteeName: invite.name,
    role: invite.role,
    code: invite.code,
    link: `${INVITE_BASE_URL}/${invite.code}`,
  });
}

const sendInBackground = (invite, businessId, inviterId) =>
  emailInvite(invite, businessId, inviterId).catch((e) =>
    console.error("Team invite email failed:", e.message),
  );

exports.getTeam = async (req, res) => {
  try {
    const businessId = req.businessId;
    const [members, invites] = await Promise.all([
      prisma.user.findMany({
        where: { businessId, teamRole: { not: null }, deletedAt: null },
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true, email: true, phoneNumber: true, teamRole: true },
      }),
      prisma.teamInvite.findMany({
        where: { businessId, ...livePending() },
        orderBy: { createdAt: "asc" },
      }),
    ]);
    return successResponse(res, "OK", {
      limit: MAX_TEAM_MEMBERS,
      members: members.map((m) => ({
        id: m.id,
        name: m.name,
        email: m.email,
        phone: m.phoneNumber,
        role: m.teamRole,
      })),
      invites: invites.map(serializeInvite),
    });
  } catch (e) {
    return serverError(res, "getTeam", e);
  }
};

exports.createInvite = async (req, res) => {
  try {
    const businessId = req.businessId;
    const name = String(req.body.name ?? "").trim().slice(0, 80);
    const email = String(req.body.email ?? "").trim().toLowerCase() || null;
    const phone = String(req.body.phone ?? "").replace(/\D/g, "").slice(-10) || null;
    const role = String(req.body.role ?? "");

    const badEmail = email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const badPhone = phone && phone.length !== 10;
    if (!name || (!email && !phone) || badEmail || badPhone || !TEAM_ROLES.includes(role)) {
      return fail(res, "One or more required fields are missing or malformed", "VALIDATION_ERROR");
    }

    if (email) {
      const existing = await prisma.user.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
        select: { businessId: true },
      });
      if (existing?.businessId) {
        return fail(res, "This person already belongs to a business.", "ALREADY_IN_BUSINESS");
      }
    }

    const invite = await prisma.$transaction(async (tx) => {
      // Lock the business row so two taps cannot both take the last place.
      await tx.$queryRaw`SELECT id FROM "Business" WHERE id = ${businessId} FOR UPDATE`;
      const [members, pending] = await Promise.all([
        tx.user.count({ where: { businessId, teamRole: { not: null }, deletedAt: null } }),
        tx.teamInvite.count({ where: { businessId, ...livePending() } }),
      ]);
      if (members + pending >= MAX_TEAM_MEMBERS) return null;
      return tx.teamInvite.create({
        data: {
          businessId,
          invitedByUserId: req.user.userId,
          name,
          email,
          phone,
          role,
          code: newCode(),
          expiresAt: expiryDate(),
        },
      });
    });
    if (!invite) {
      return fail(res, "You can add up to 2 team members.", "TEAM_LIMIT_REACHED");
    }

    sendInBackground(invite, businessId, req.user.userId);
    return successResponse(res, "Invite created", serializeInvite(invite));
  } catch (e) {
    return serverError(res, "createInvite", e);
  }
};

exports.resendInvite = async (req, res) => {
  try {
    const { count } = await prisma.teamInvite.updateMany({
      where: { id: req.params.id, businessId: req.businessId, ...livePending() },
      data: { expiresAt: expiryDate() },
    });
    if (!count) return fail(res, "This invite is no longer valid.", "INVITE_INVALID");
    const invite = await prisma.teamInvite.findUnique({ where: { id: req.params.id } });
    sendInBackground(invite, req.businessId, req.user.userId);
    return successResponse(res, "Invite sent", serializeInvite(invite));
  } catch (e) {
    return serverError(res, "resendInvite", e);
  }
};

exports.cancelInvite = async (req, res) => {
  try {
    await prisma.teamInvite.updateMany({
      where: { id: req.params.id, businessId: req.businessId, status: "pending" },
      data: { status: "cancelled" },
    });
    return successResponse(res, "Invite cancelled");
  } catch (e) {
    return serverError(res, "cancelInvite", e);
  }
};

exports.removeMember = async (req, res) => {
  try {
    const { count } = await prisma.user.updateMany({
      where: { id: req.params.userId, businessId: req.businessId, teamRole: { not: null } },
      // Bumping sessionVersion signs the removed person out at once.
      data: {
        businessId: null,
        teamRole: null,
        sessionVersion: { increment: 1 },
        deviceToken: null,
      },
    });
    if (!count) return fail(res, "Team member not found", "NOT_FOUND", 404);
    logActivity({
      type: "team_member_removed",
      message: `Team member removed from business ${req.businessId}`,
      actorUserId: req.user.userId,
    });
    return successResponse(res, "Team member removed");
  } catch (e) {
    return serverError(res, "removeMember", e);
  }
};

const findLiveInvite = (code) =>
  prisma.teamInvite.findFirst({
    where: { code: normalizeCode(code), ...livePending() },
    include: { business: { select: { name: true } } },
  });

/** Public: what the invite web page and the app's join screen show. */
exports.previewInvite = async (req, res) => {
  try {
    const invite = await findLiveInvite(req.params.code);
    if (!invite) return fail(res, "This invite is no longer valid.", "INVITE_INVALID");
    const inviter = await prisma.user.findUnique({
      where: { id: invite.invitedByUserId },
      select: { name: true },
    });
    return successResponse(res, "OK", {
      code: invite.code,
      business_name: invite.business.name,
      inviter_name: inviter?.name ?? null,
      invitee_name: invite.name,
      role: invite.role,
    });
  } catch (e) {
    return serverError(res, "previewInvite", e);
  }
};

exports.joinTeam = async (req, res) => {
  try {
    const userId = req.user.userId;
    const invite = await findLiveInvite(req.body.code);
    if (!invite) return fail(res, "This invite is no longer valid.", "INVITE_INVALID");

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (user.role === "admin" || user.businessId) {
      return fail(res, "This account already belongs to a business.", "ALREADY_IN_BUSINESS");
    }
    if (invite.email && invite.email !== user.email.toLowerCase()) {
      return fail(res, "This invite was sent to a different email.", "INVITE_EMAIL_MISMATCH");
    }

    const owner = await prisma.user.findUnique({
      where: { id: invite.invitedByUserId },
      select: { email: true, pdfPrefix: true },
    });

    const updated = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Business" WHERE id = ${invite.businessId} FOR UPDATE`;
      const members = await tx.user.count({
        where: { businessId: invite.businessId, teamRole: { not: null }, deletedAt: null },
      });
      if (members >= MAX_TEAM_MEMBERS) return null;
      // Claim the code first so it can only ever be used once.
      const claimed = await tx.teamInvite.updateMany({
        where: { id: invite.id, ...livePending() },
        data: { status: "accepted", acceptedByUserId: userId, acceptedAt: new Date() },
      });
      if (!claimed.count) return null;
      return tx.user.update({
        where: { id: userId },
        data: {
          businessId: invite.businessId,
          teamRole: invite.role,
          // Documents from the whole team carry the same number prefix.
          ...(owner?.pdfPrefix ? { pdfPrefix: owner.pdfPrefix } : {}),
        },
      });
    });
    if (!updated) return fail(res, "This invite is no longer valid.", "INVITE_INVALID");

    logActivity({
      type: "team_member_joined",
      message: `${updated.email} joined business ${invite.businessId} as ${invite.role}`,
      actorUserId: userId,
    });

    const business_details = await loadBusinessDetailsArray(updated.businessId);
    return successResponse(res, "You have joined the business", {
      user: formatUserResponse(updated, { status: 1, business_details }),
    });
  } catch (e) {
    return serverError(res, "joinTeam", e);
  }
};
