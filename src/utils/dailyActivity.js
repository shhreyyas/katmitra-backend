const prisma = require("../config/prisma");

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** Today's India calendar date: `day` for @db.Date columns, `start` as the UTC instant of IST midnight. */
function indiaToday(now = new Date()) {
  const date = new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
  const day = new Date(`${date}T00:00:00.000Z`);
  return { date, day, start: new Date(day.getTime() - IST_OFFSET_MS) };
}

let seenDate = null;
const seen = new Set();

/** Records that a user was active today. Fire-and-forget: never delays or fails a request. */
function recordDailyActivity(userId) {
  const { date, day } = indiaToday();
  if (date !== seenDate) {
    seenDate = date;
    seen.clear();
  }
  if (seen.has(userId)) return;
  seen.add(userId);

  prisma.userDailyActivity
    .createMany({ data: [{ userId, day }], skipDuplicates: true })
    .catch((err) => {
      seen.delete(userId);
      // P2021: table not created yet (migration pending).
      if (err.code !== "P2021") console.error("recordDailyActivity:", err.message);
      else seen.add(userId);
    });
}

module.exports = { indiaToday, recordDailyActivity };
