const prisma = require("../config/prisma");
const { successResponse, errorResponse } = require("../utils/response");
const { indiaToday } = require("../utils/dailyActivity");
const { countSubscriptions, SUBSCRIPTION_FIELDS } = require("../utils/subscriptionState");

const DAY_MS = 24 * 60 * 60 * 1000;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const RANGES = {
  "7d": { unit: "day", count: 7 },
  "30d": { unit: "day", count: 30 },
  "3m": { unit: "week", count: 13 },
  "1y": { unit: "month", count: 12 },
};
const CATERER = { deletedAt: null, role: { not: "admin" } };
const CONFIRMED_OR_CANCELLED = { not: "DRAFT" };

const isoDate = (d) => d.toISOString().slice(0, 10);
const indiaDate = (instant) => isoDate(new Date(instant.getTime() + IST_OFFSET_MS));
const istMidnight = (day) => new Date(day.getTime() - IST_OFFSET_MS);

/** First calendar day of each bucket, oldest first, as UTC-midnight dates. The last bucket contains today. */
function bucketStarts({ unit, count }, today) {
  return Array.from({ length: count }, (_, i) => {
    const back = count - 1 - i;
    if (unit === "month") return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - back, 1));
    // Weeks are rolling 7-day blocks ending today.
    const offset = unit === "week" ? back * 7 + 6 : back;
    return new Date(today.getTime() - offset * DAY_MS);
  });
}

/** GET /api/admin/v1/dashboard/trends?range=7d|30d|3m|1y */
exports.getDashboardTrends = async (req, res) => {
  try {
    const range = RANGES[req.query.range] ? String(req.query.range) : "30d";
    const config = RANGES[range];
    const { day: today } = indiaToday();
    const starts = bucketStarts(config, today);
    const keys = starts.map(isoDate);
    const first = starts[0];
    const since = istMidnight(first);
    const length = today.getTime() + DAY_MS - first.getTime();
    // The equally long period just before, for the "vs previous" comparison.
    const previousSince = new Date(since.getTime() - length);
    const inWindow = { createdAt: { gte: previousSince } };

    const [bookings, quotations, users, usersBefore, activity, bookingStatus, businessRows, topRows] =
      await Promise.all([
        prisma.booking.findMany({ where: { ...inWindow, status: CONFIRMED_OR_CANCELLED }, select: { createdAt: true } }),
        prisma.quotation.findMany({ where: inWindow, select: { createdAt: true } }),
        prisma.user.findMany({ where: { ...inWindow, ...CATERER }, select: { createdAt: true } }),
        prisma.user.count({ where: { ...CATERER, createdAt: { lt: since } } }),
        prisma.userDailyActivity
          .groupBy({ by: ["day"], where: { day: { gte: first }, user: CATERER }, _count: { _all: true } })
          .catch((err) => {
            if (err.code === "P2021") return [];
            throw err;
          }),
        prisma.booking.groupBy({ by: ["status"], where: { createdAt: { gte: since } }, _count: { _all: true } }),
        prisma.business.findMany({ select: SUBSCRIPTION_FIELDS }),
        prisma.booking.groupBy({
          by: ["businessId"],
          where: { createdAt: { gte: since }, status: CONFIRMED_OR_CANCELLED },
          _count: { _all: true },
          orderBy: { _count: { businessId: "desc" } },
          take: 5,
        }),
      ]);

    const series = keys.map((date) => ({ date, orders: 0, quotations: 0, new_users: 0, active_users: null }));
    const bucketOf = (date) => series[keys.findLastIndex((k) => k <= date)];
    const totals = { orders: 0, quotations: 0, new_users: 0 };
    const previous = { orders: 0, quotations: 0, new_users: 0 };
    const tally = (rows, key) => {
      for (const { createdAt } of rows) {
        if (createdAt < since) {
          previous[key] += 1;
          continue;
        }
        totals[key] += 1;
        const bucket = bucketOf(indiaDate(createdAt));
        if (bucket) bucket[key] += 1;
      }
    };
    tally(bookings, "orders");
    tally(quotations, "quotations");
    tally(users, "new_users");

    let running = usersBefore;
    for (const bucket of series) {
      running += bucket.new_users;
      bucket.total_users = running;
    }

    // Subscriber mix at the end of each bucket (now, for the current one).
    const now = new Date();
    series.forEach((bucket, i) => {
      const end = i + 1 < starts.length ? new Date(istMidnight(starts[i + 1]).getTime() - 1) : now;
      Object.assign(bucket, countSubscriptions(businessRows, end));
    });

    // Average users per day, counting only days since tracking began.
    if (activity.length) {
      const perDay = new Map(activity.map((row) => [isoDate(row.day), row._count._all]));
      const trackingFrom = [...perDay.keys()].sort()[0];
      const sums = new Map();
      for (let t = first.getTime(); t <= today.getTime(); t += DAY_MS) {
        const date = isoDate(new Date(t));
        if (date < trackingFrom) continue;
        const bucket = bucketOf(date);
        const sum = sums.get(bucket) || { users: 0, days: 0 };
        sums.set(bucket, { users: sum.users + (perDay.get(date) || 0), days: sum.days + 1 });
      }
      for (const [bucket, sum] of sums) bucket.active_users = Math.round((sum.users / sum.days) * 10) / 10;
    }

    const businesses = await prisma.business.findMany({
      where: { id: { in: topRows.map((r) => r.businessId) } },
      select: { id: true, name: true },
    });
    const names = new Map(businesses.map((b) => [b.id, b.name]));
    const breakdown = (rows, key) =>
      rows
        .map((r) => ({ label: r[key] || "unknown", count: r._count._all }))
        .sort((a, b) => b.count - a.count);

    return successResponse(res, "Dashboard trends", {
      range,
      unit: config.unit,
      series,
      totals,
      previous,
      booking_status: breakdown(bookingStatus, "status"),
      subscriptions: countSubscriptions(businessRows, now),
      top_businesses: topRows.map((r) => ({
        label: names.get(r.businessId) || "Unnamed business",
        count: r._count._all,
      })),
    });
  } catch (error) {
    console.error("getDashboardTrends error:", error.message);
    return errorResponse(res, "Server error", 500, "ERROR");
  }
};
