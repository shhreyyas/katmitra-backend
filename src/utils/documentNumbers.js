/**
 * Human-readable numbers for orders, quotations and supply lists:
 *
 *   order                   KRN-2026-1
 *   quotation               KRN-2026-Q-1
 *   supply list of order 2  KRN-2026-S-2
 *   supply list on its own  KRN-2026-SL-1
 *
 * The prefix is the business owner's PDF prefix, the year is the one the
 * document is created in (India time) and each kind counts from 1 per year.
 * Numbers are never reused.
 */
const { resolvePdfPrefix } = require("./formatUser");

const ORDER_CODE = /^(.+)-(\d{4})-(\d+)$/;

/** India's calendar year, so 1 January starts a new series at local midnight. */
function currentYear(now = new Date()) {
  return Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", year: "numeric" }).format(now),
  );
}

/** Older prefixes carry a year (KRN26, KRN2026); the code adds its own. */
function stripYear(prefix) {
  const bare = String(prefix)
    .replace(/[-_]?(20\d{2}|2[4-9]|3\d)$/, "")
    .replace(/[-_]+$/, "");
  return bare.length >= 2 ? bare : String(prefix);
}

async function businessCodePrefix(tx, businessId) {
  const business = await tx.business.findUnique({
    where: { id: businessId },
    select: { name: true, createdByUserId: true },
  });
  const owner = business?.createdByUserId
    ? await tx.user.findUnique({
        where: { id: business.createdByUserId },
        select: { pdfPrefix: true },
      })
    : null;
  return stripYear(resolvePdfPrefix(owner?.pdfPrefix, business?.name));
}

/** Next number in a series. The upsert is atomic, so two saves can't share one. */
async function nextNumber(tx, businessId, kind, year) {
  const row = await tx.documentCounter.upsert({
    where: { businessId_kind_year: { businessId, kind, year } },
    create: { businessId, kind, year, last: 1 },
    update: { last: { increment: 1 } },
  });
  return row.last;
}

async function allocateOrderCode(tx, businessId) {
  const prefix = await businessCodePrefix(tx, businessId);
  const year = currentYear();
  return `${prefix}-${year}-${await nextNumber(tx, businessId, "ORDER", year)}`;
}

async function allocateQuotationCode(tx, businessId) {
  const prefix = await businessCodePrefix(tx, businessId);
  const year = currentYear();
  return `${prefix}-${year}-Q-${await nextNumber(tx, businessId, "QUOTATION", year)}`;
}

/**
 * A list for an order repeats the order's number with an S before it; a
 * second list for the same order gets -2, -3. Lists with no order count on
 * their own.
 */
async function allocateSupplyListCode(tx, businessId, { bookingId, bookingEventId } = {}) {
  let orderCode = null;
  if (bookingId || bookingEventId) {
    const booking = await tx.booking.findFirst({
      where: {
        businessId,
        ...(bookingId ? { id: bookingId } : { events: { some: { id: bookingEventId } } }),
      },
      select: { bookingCode: true },
    });
    orderCode = booking?.bookingCode ?? null;
  }
  if (orderCode) {
    const parts = ORDER_CODE.exec(orderCode);
    // Orders numbered before this scheme keep their code, with -S added.
    const base = parts ? `${parts[1]}-${parts[2]}-S-${parts[3]}` : `${orderCode}-S`;
    let code = base;
    for (let n = 2; await tx.supplySavedList.findFirst({ where: { businessId, listCode: code }, select: { id: true } }); n += 1) {
      code = `${base}-${n}`;
    }
    return code;
  }
  const prefix = await businessCodePrefix(tx, businessId);
  const year = currentYear();
  return `${prefix}-${year}-SL-${await nextNumber(tx, businessId, "SUPPLY_LIST", year)}`;
}

module.exports = {
  allocateOrderCode,
  allocateQuotationCode,
  allocateSupplyListCode,
  currentYear,
  stripYear,
};
