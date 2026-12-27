const prisma = require("../config/prisma");
const { successResponse, errorResponse } = require("../utils/response");
const {
  getRequestedLanguage,
  resolveLocalizedName,
} = require("../utils/localization");
const { countSubscriptions, SUBSCRIPTION_FIELDS } = require("../utils/subscriptionState");
const { indiaToday } = require("../utils/dailyActivity");
const { parsePaging, findPage, localizedNameMatcher } = require("../utils/adminListPaging");

function formatAdminCategory(row, requestedLanguage = "en") {
  return {
    id: row.id,
    name: resolveLocalizedName(row.name, requestedLanguage),
    name_i18n: row.name,
    slug: row.slug,
    sort_order: row.sortOrder,
    is_active: row.isActive,
    menu_items_count: row._count?.menuItems ?? 0,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

/** Who opened the app today, latest first. Capped so the dashboard stays light. */
async function listActiveToday(day, caterer) {
  try {
    return await prisma.userDailyActivity.findMany({
      where: { day, user: caterer },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        createdAt: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phoneNumber: true,
            business: { select: { name: true } },
          },
        },
      },
    });
  } catch (err) {
    if (err.code === "P2021") return [];
    throw err;
  }
}

async function getTodayStats() {
  const { date, day, start } = indiaToday();
  const createdToday = { createdAt: { gte: start } };
  const caterer = { deletedAt: null, role: { not: "admin" } };

  const [orders, draftOrders, quotations, newUsers, activeUsers, activeRows] = await Promise.all([
    prisma.booking.count({ where: { ...createdToday, status: { not: "DRAFT" } } }),
    prisma.booking.count({ where: { ...createdToday, status: "DRAFT" } }),
    prisma.quotation.count({ where: createdToday }),
    prisma.user.count({ where: { ...caterer, ...createdToday } }),
    // null (shown as "not tracked yet") until the activity table exists.
    prisma.userDailyActivity.count({ where: { day, user: caterer } }).catch((err) => {
      if (err.code === "P2021") return null;
      throw err;
    }),
    listActiveToday(day, caterer),
  ]);

  return {
    date,
    orders,
    draft_orders: draftOrders,
    quotations,
    new_users: newUsers,
    active_users: activeUsers,
    active_user_list: activeRows.map(({ createdAt, user }) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phoneNumber,
      business_name: user.business?.name ?? null,
      first_seen_at: createdAt.toISOString(),
    })),
  };
}

/** GET /api/admin/v1/dashboard */
exports.getDashboard = async (req, res) => {
  try {
    const [
      totalUsers,
      businessRows,
      totalBookings,
      totalQuotations,
      openContactMessages,
      today,
    ] = await Promise.all([
      prisma.user.count({ where: { deletedAt: null, role: { not: "admin" } } }),
      prisma.business.findMany({ select: SUBSCRIPTION_FIELDS }),
      prisma.booking.count(),
      prisma.quotation.count(),
      prisma.contactMessage.count({ where: { status: "open" } }),
      getTodayStats(),
    ]);

    const revenueAgg = await prisma.billingPaymentEvent.aggregate({
      _sum: { amountPaise: true },
    });

    const totalRevenuePaise = revenueAgg._sum.amountPaise ?? BigInt(0);
    const totalRevenue = Number(totalRevenuePaise) / 100;

    const subscriptions = countSubscriptions(businessRows, new Date());

    return successResponse(res, "Dashboard stats", {
      today,
      total_users: totalUsers,
      active_subscriptions: subscriptions.paid + subscriptions.trial,
      expired_users: subscriptions.ended,
      total_revenue: totalRevenue,
      total_bookings: totalBookings,
      total_quotations: totalQuotations,
      open_support_messages: openContactMessages,
    });
  } catch (error) {
    console.error("getDashboard error:", error.message);
    return errorResponse(res, "Server error", 500, "ERROR");
  }
};

/** GET /api/admin/v1/menu-categories — all categories (active + inactive) */
exports.listMenuCategories = async (req, res) => {
  try {
    const requestedLanguage = getRequestedLanguage(req);
    const status = String(req.query.status || "all").toLowerCase();

    // Business-private categories (see categoryController.js's
    // createBusinessCategory) are deliberately excluded from admin's global
    // category management — this view is only for the admin-curated catalog.
    const where = { isGlobal: true };
    if (status === "active") where.isActive = true;
    if (status === "inactive") where.isActive = false;

    const paging = parsePaging(req.query);
    if (paging) {
      const search = String(req.query.q ?? "").trim();
      const { rows: pageRows, pagination } = await findPage(prisma.menuCategory, {
        where,
        orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
        include: { _count: { select: { menuItems: true } } },
        paging,
        matches: search ? localizedNameMatcher(search, ["slug"]) : null,
        matchSelect: { name: true, slug: true },
      });
      return successResponse(res, "Menu categories", {
        categories: pageRows.map((row) => formatAdminCategory(row, requestedLanguage)),
        pagination,
      });
    }

    const rows = await prisma.menuCategory.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
      include: { _count: { select: { menuItems: true } } },
    });

    return successResponse(res, "Menu categories", {
      categories: rows.map((row) => formatAdminCategory(row, requestedLanguage)),
    });
  } catch (error) {
    console.error("listMenuCategories admin error:", error.message);
    return errorResponse(res, "Server error", 500, "ERROR");
  }
};

function formatAdminSupplyCategory(row, requestedLanguage = "en") {
  return {
    id: row.id,
    name: resolveLocalizedName(row.name, requestedLanguage),
    name_i18n: row.name,
    slug: row.slug,
    sort_order: row.sortOrder,
    is_active: row.isActive,
    supply_items_count: row._count?.supplyItems ?? 0,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

/** GET /api/admin/v1/supply-categories — all categories (active + inactive) */
exports.listSupplyCategories = async (req, res) => {
  try {
    const requestedLanguage = getRequestedLanguage(req);
    const status = String(req.query.status || "all").toLowerCase();

    const where = {};
    if (status === "active") where.isActive = true;
    if (status === "inactive") where.isActive = false;

    const paging = parsePaging(req.query);
    if (paging) {
      const search = String(req.query.q ?? "").trim();
      const { rows: pageRows, pagination } = await findPage(prisma.supplyItemCategory, {
        where,
        orderBy: [{ sortOrder: "asc" }, { slug: "asc" }, { id: "asc" }],
        include: { _count: { select: { supplyItems: true } } },
        paging,
        matches: search ? localizedNameMatcher(search, ["slug"]) : null,
        matchSelect: { name: true, slug: true },
      });
      return successResponse(res, "Supply categories", {
        categories: pageRows.map((row) =>
          formatAdminSupplyCategory(row, requestedLanguage),
        ),
        pagination,
      });
    }

    const rows = await prisma.supplyItemCategory.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
      include: { _count: { select: { supplyItems: true } } },
    });

    return successResponse(res, "Supply categories", {
      categories: rows.map((row) =>
        formatAdminSupplyCategory(row, requestedLanguage),
      ),
    });
  } catch (error) {
    console.error("listSupplyCategories admin error:", error.message);
    return errorResponse(res, "Server error", 500, "ERROR");
  }
};
