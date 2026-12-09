/**
 * Gives every CONFIRMED demo event (bookingCode "DEMO-*") a menu, so the dashboard
 * shows real dish counts. Touches ONLY BookingEvent rows that belong to DEMO- bookings
 * of the business that owns the anchor booking; never real bookings.
 *
 * - Picks dishes from the catalog this business can use (its own + shared items).
 * - price_per_plate = booking total / guests, so no booking amount changes.
 * - Skips events that already have a menu.
 *
 * Usage: node scripts/addDemoMenus.js KMT-R-347
 */
require("dotenv").config({ quiet: true });
const prisma = require("../src/config/prisma");

// A realistic plate: welcome drink, starter, sabzi, dal, rice, roti, sweet, extras.
const PLAN = [
  ["welcome_drinks", 1],
  ["welcome_starters", 1],
  ["farsan", 1],
  ["punjabi-vegetables", 1],
  ["gujarati-vegetables", 1],
  ["dal", 1],
  ["rice-khichdi", 1],
  ["roti-rotla", 1],
  ["special-sweets", 1],
  ["salad", 1],
  ["papad-papdi", 1],
  ["mukhwas", 1],
];

function nameOf(n) {
  if (!n || typeof n !== "object") return String(n ?? "");
  return n.gu || n.en || n.hi || Object.values(n)[0] || "";
}

async function main() {
  const anchorCode = process.argv[2];
  if (!anchorCode) throw new Error("Pass an existing booking code, e.g. KMT-R-347");
  const anchor = await prisma.booking.findFirst({ where: { bookingCode: anchorCode } });
  if (!anchor) throw new Error(`No booking with code ${anchorCode}`);
  const businessId = anchor.businessId;

  const catalog = await prisma.menuItem.findMany({
    where: { OR: [{ businessId }, { businessId: null }] },
    select: { id: true, name: true, categorySlug: true },
  });
  const byCat = new Map();
  for (const m of catalog) {
    if (!byCat.has(m.categorySlug)) byCat.set(m.categorySlug, []);
    byCat.get(m.categorySlug).push(m);
  }

  const events = await prisma.bookingEvent.findMany({
    where: {
      booking: { businessId, bookingCode: { startsWith: "DEMO-" }, status: "CONFIRMED" },
    },
    include: { booking: { select: { bookingCode: true, totalDue: true, guestCount: true } } },
    orderBy: { eventAt: "asc" },
  });

  let updated = 0;
  for (const [idx, ev] of events.entries()) {
    const existing = ev.eventSnapshot?.menu_items?.length ?? 0;
    if (existing > 0) continue;

    // Vary the plate size a little per booking (8–12 dishes).
    const take = 8 + (idx % 5);
    const items = [];
    for (const [cat] of PLAN) {
      if (items.length >= take) break;
      const pool = byCat.get(cat) ?? [];
      if (!pool.length) continue;
      const pick = pool[(idx * 7 + items.length) % pool.length];
      items.push({
        id: pick.id,
        name: nameOf(pick.name),
        category: pick.categorySlug,
        quantity_per_plate: 1,
      });
    }

    const guests = ev.guestCount || ev.booking.guestCount || 1;
    const total = Number(ev.eventTotal ?? ev.booking.totalDue ?? 0);
    const pricePerPlate = Math.round(total / guests);

    await prisma.bookingEvent.update({
      where: { id: ev.id },
      data: {
        eventSnapshot: {
          dish_id: null,
          dish_name: "Custom menu",
          menu_items: items,
          is_template: false,
          cooking_steps: [],
          currency_code: "INR",
          parent_dish_id: null,
          price_per_plate: pricePerPlate,
          event_snapshot_version: 1,
        },
      },
    });
    console.log(`${ev.booking.bookingCode}: ${items.length} dishes, ₹${pricePerPlate}/plate`);
    updated += 1;
  }
  console.log(`Updated ${updated} demo events.`);
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
