const prisma = require("../config/prisma");
const { successResponse, errorResponse } = require("../utils/response");
const { getRequestedLanguage, resolveLocalizedName } = require("../utils/localization");
const { apiMessage } = require("../utils/apiMessages");

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
/** Months shown after the current one, so booked future events are visible. */
const MONTHS_AHEAD = 2;

const monthKey = (year, month) => new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 7);

/** GET /v1/dashboard/insights?months=6|12 — graph data for the app home, grouped by event month. */
async function getDashboardInsights(req, res) {
  try {
    const span = Number(req.query.months) === 12 ? 12 : 6;
    const india = new Date(Date.now() + IST_OFFSET_MS);
    const year = india.getUTCFullYear();
    const first = india.getUTCMonth() - (span - 1 - MONTHS_AHEAD);
    const months = Array.from({ length: span }, (_, i) => ({
      month: monthKey(year, first + i),
      orders: 0,
      received: 0,
      due: 0,
    }));
    const byMonth = new Map(months.map((m) => [m.month, m]));
    // Managers may not see money (see utils/teamAccess.js); these keys are not auto-redacted.
    const moneyVisible = req.authUser?.teamRole !== "manager";

    const bookings = await prisma.booking.findMany({
      where: { businessId: req.businessId, status: "CONFIRMED" },
      select: {
        eventAt: true,
        totalDue: true,
        amountPaid: true,
        events: { select: { eventAt: true } },
        menuItems: { select: { menuItemId: true, nameSnapshot: true } },
      },
    });

    const dishes = new Map();
    for (const booking of bookings) {
      // A booking counts in the month of its first event.
      const times = booking.events.map((e) => e.eventAt?.getTime()).filter(Boolean);
      const at = times.length ? Math.min(...times) : booking.eventAt?.getTime();
      if (!at) continue;
      const bucket = byMonth.get(new Date(at + IST_OFFSET_MS).toISOString().slice(0, 7));
      if (!bucket) continue;

      bucket.orders += 1;
      if (moneyVisible) {
        const total = Number(booking.totalDue);
        const paid = Math.min(Number(booking.amountPaid), total);
        bucket.received += paid;
        bucket.due += Math.max(0, total - paid);
      }
      for (const item of new Map(booking.menuItems.map((m) => [m.menuItemId, m])).values()) {
        const dish = dishes.get(item.menuItemId) || { count: 0, snapshot: item.nameSnapshot };
        dish.count += 1;
        dishes.set(item.menuItemId, dish);
      }
    }

    const top = [...dishes].sort((a, b) => b[1].count - a[1].count).slice(0, 5);
    const items = await prisma.menuItem.findMany({
      where: { id: { in: top.map(([id]) => id) } },
      select: { id: true, name: true },
    });
    const language = getRequestedLanguage(req);
    const names = new Map(items.map((i) => [i.id, resolveLocalizedName(i.name, language)]));

    return successResponse(res, apiMessage("common.ok", language), {
      months,
      money_visible: moneyVisible,
      top_dishes: top.map(([id, dish]) => ({ name: names.get(id) || dish.snapshot || "", count: dish.count })),
    });
  } catch (e) {
    console.error("getDashboardInsights:", e);
    return errorResponse(res, apiMessage("common.serverError", getRequestedLanguage(req)), 500, "SERVER_ERROR");
  }
}

module.exports = { getDashboardInsights };
