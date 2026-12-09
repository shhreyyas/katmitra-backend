/**
 * Adds demo bookings to ONE business so every dashboard section has data.
 *
 * - Only INSERTS new rows (Booking, BookingEvent, BookingMenuItem, PaymentTransaction).
 * - Never updates or deletes existing rows; no schema change.
 * - The business is found from an existing booking code passed on the command line.
 * - Every row it creates has bookingCode starting with "DEMO-" and notes "DEMO DATA",
 *   so it can be found (and removed later, if wanted) without touching real data.
 * - Refuses to run twice for the same business.
 *
 * Usage: node scripts/seedDemoDashboard.js KMT-R-347
 */
require("dotenv").config();
const prisma = require("../src/config/prisma");

const anchorCode = process.argv[2];

function at(dayOffset, hour, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d;
}

async function main() {
  if (!anchorCode) throw new Error("Pass an existing booking code, e.g. KMT-R-347");

  const anchor = await prisma.booking.findFirst({
    where: { bookingCode: anchorCode },
    include: { menuItems: true },
  });
  if (!anchor) throw new Error(`No booking with code ${anchorCode}`);
  const businessId = anchor.businessId;

  const already = await prisma.booking.count({
    where: { businessId, bookingCode: { startsWith: "DEMO-" } },
  });
  if (already > 0) throw new Error(`Demo data already exists for this business (${already} rows). Nothing added.`);

  const menu = anchor.menuItems.map((m) => ({
    menuItemId: m.menuItemId,
    quantity: m.quantity,
    pricePerPlateSnapshot: m.pricePerPlateSnapshot,
    nameSnapshot: m.nameSnapshot,
    imageUrlSnapshot: m.imageUrlSnapshot,
  }));

  const now = new Date();
  const h = now.getHours();
  const later = (n) => Math.min(23, h + n);

  // [code, customer, phone, status, when, functionType, meal, guests, place, total, paid, completed]
  const rows = [
    // Today: drives the next-event ticket and today's timeline
    ["DEMO-01", "Mehta Family", "9800000001", "CONFIRMED", at(0, Math.max(0, h - 3)), "religiousCeremony", "breakfast", 80, "Aundh, Pune", 32000, 32000, false],
    ["DEMO-02", "Deshmukh Family", "9800000002", "CONFIRMED", at(0, later(2), 15), "weddingReception", "lunch", 400, "Kothrud Lawns, Pune", 120000, 72000, false],
    ["DEMO-03", "Kulkarni Family", "9800000003", "CONFIRMED", at(0, later(4)), "birthdayParty", "dinner", 150, "Baner, Pune", 45000, 0, false],
    // Upcoming, one per colour group
    ["DEMO-04", "Patil Family", "9800000004", "CONFIRMED", at(2, 19), "weddingReception", "dinner", 900, "Kothrud, Pune", 360000, 150000, false],
    ["DEMO-05", "TCS Pune", "9800000005", "CONFIRMED", at(4, 13), "corporateLunch", "lunch", 600, "Hinjewadi, Pune", 210000, 210000, false],
    ["DEMO-06", "Joshi Family", "9800000006", "CONFIRMED", at(6, 9), "religiousCeremony", "breakfast", 250, "Aundh, Pune", 75000, 20000, false],
    ["DEMO-07", "Rotary Club", "9800000007", "CONFIRMED", at(7, 20), "galaDinner", "dinner", 300, "Koregaon Park, Pune", 150000, 0, false],
    // Yesterday, not yet marked complete: "mark complete" banner
    ["DEMO-08", "Gupta Family", "9800000008", "CONFIRMED", at(-1, 19), "anniversaryDinner", "dinner", 120, "Pimple Saudagar, Pune", 54000, 54000, false],
    ["DEMO-09", "Infosys Phase 1", "9800000009", "CONFIRMED", at(-1, 13), "conferenceCatering", "lunch", 220, "Hinjewadi, Pune", 88000, 40000, false],
    // Completed orders
    ["DEMO-10", "Sharma Griha Pravesh", "9800000010", "CONFIRMED", at(-3, 12), "religiousCeremony", "lunch", 250, "Wakad, Pune", 112500, 112500, true],
    ["DEMO-11", "Rotary Club Meet", "9800000011", "CONFIRMED", at(-5, 20), "galaDinner", "dinner", 120, "Camp, Pune", 54000, 30000, true],
    // Drafts
    ["DEMO-12", "Patel Family", "9800000012", "DRAFT", at(9, 19), "anniversaryDinner", "dinner", 60, "Viman Nagar, Pune", 0, 0, false],
    ["DEMO-13", "Bhosale Family", "9800000013", "DRAFT", at(12, 12), "babyShower", "lunch", 90, "Hadapsar, Pune", 0, 0, false],
  ];

  let created = 0;
  for (const [code, name, phone, status, when, fn, meal, guests, place, total, paid, completed] of rows) {
    const paymentStatus = paid <= 0 ? "PENDING" : paid >= total ? "RECEIVED" : "PARTIAL";
    await prisma.booking.create({
      data: {
        businessId,
        bookingCode: code,
        status,
        stepNumber: status === "CONFIRMED" ? 4 : 2,
        customerName: name,
        customerPhone: phone,
        customerAddress: place,
        eventAt: when,
        eventRangeStart: when,
        eventRangeEnd: when,
        eventLocation: place,
        functionType: fn,
        guestCount: guests,
        notes: "DEMO DATA",
        subtotal: total,
        totalDue: total,
        amountPaid: paid,
        paymentStatus,
        completedAt: completed ? new Date(when.getTime() + 4 * 3600 * 1000) : null,
        events: {
          create: [{
            eventAt: when,
            eventLocation: place,
            functionType: fn,
            jamanvarType: meal,
            guestCount: guests,
            status: completed ? "COMPLETED" : status === "CONFIRMED" ? "CONFIRMED" : "PENDING",
            eventTotal: total,
          }],
        },
        menuItems: status === "CONFIRMED" && menu.length ? { create: menu } : undefined,
        payments: paid > 0 ? { create: [{ amount: paid, method: "UPI" }] } : undefined,
      },
    });
    created += 1;
  }
  console.log(`Added ${created} demo bookings to business ${businessId}.`);
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
