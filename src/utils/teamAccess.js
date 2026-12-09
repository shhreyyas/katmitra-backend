const { errorResponse } = require("./response");

/** Owner has no teamRole; invited people are "partner" or "manager". */
const TEAM_ROLES = ["partner", "manager"];
const MAX_TEAM_MEMBERS = 2;

/** Prisma user filter: everyone except managers (for money-related reminders). */
const NOT_MANAGER = { OR: [{ teamRole: null }, { teamRole: "partner" }] };

const MANAGER_BLOCKED_PATHS = /^\/v1\/(listPayments|bookigrecordPayment|quotations)(\/|$)/;

/** Booking money totals. Menu and service price lists stay visible. */
const HIDDEN_AMOUNTS = new Set([
  "subtotal",
  "total_due",
  "final_amount",
  "amount_paid",
  "amount_paid_minor",
  "discount_amount",
  "service_charge_amount",
  "tax_amount",
  "extra_charges",
  "event_subtotal",
  "payment_due_total",
  "payment_collected_total",
  "refund_amount",
]);

/** Pricing a manager may not set; leaving them out keeps the stored values. */
const OWNER_PRICING_FIELDS = ["discount_amount", "service_charge_pct", "tax_pct", "event_total"];

function redactMoney(value) {
  if (Array.isArray(value)) return value.map(redactMoney);
  if (!value || Object.getPrototypeOf(value) !== Object.prototype) return value;
  const out = {};
  for (const [key, v] of Object.entries(value)) {
    if (key === "payments") out[key] = [];
    else if (key === "payment_status" || key === "event_total") out[key] = null;
    else if (HIDDEN_AMOUNTS.has(key)) out[key] = 0;
    // Sent back unchanged on save, so it must not be rewritten.
    else if (key === "event_snapshot") out[key] = v;
    else out[key] = redactMoney(v);
  }
  return out;
}

function stripPricing(target) {
  if (!target || typeof target !== "object") return;
  for (const field of OWNER_PRICING_FIELDS) delete target[field];
}

/** Runs after the business context is resolved. */
function applyTeamRole(req, res, next) {
  if (req.authUser?.teamRole !== "manager") return next();

  if (MANAGER_BLOCKED_PATHS.test(req.path)) {
    return errorResponse(res, "Your role does not allow this.", 403, "ROLE_FORBIDDEN");
  }

  stripPricing(req.body);
  if (Array.isArray(req.body?.events)) req.body.events.forEach(stripPricing);

  const json = res.json.bind(res);
  res.json = (body) => json(redactMoney(body));
  next();
}

function requireOwner(req, res, next) {
  if (req.authUser?.teamRole) {
    return errorResponse(res, "Only the business owner can do this.", 403, "OWNER_ONLY");
  }
  next();
}

module.exports = {
  TEAM_ROLES,
  MAX_TEAM_MEMBERS,
  NOT_MANAGER,
  redactMoney,
  applyTeamRole,
  requireOwner,
};
