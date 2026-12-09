/**
 * Links the bundled icons in public/category-icons/<slug>.svg to the matching
 * GLOBAL menu categories by slug. Only fills categories whose iconUrl is empty,
 * so icons an admin set later are never overwritten. Re-runnable.
 *
 * Needs the 20261128180000_menu_category_icon_url migration applied first.
 * Usage: node scripts/setCategoryIcons.js
 */
require("dotenv").config({ quiet: true });
const fs = require("fs");
const path = require("path");
const prisma = require("../src/config/prisma");

async function main() {
  const dir = path.join(__dirname, "..", "public", "category-icons");
  const slugs = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".svg"))
    .map((f) => f.replace(/\.svg$/, ""));

  let updated = 0;
  for (const slug of slugs) {
    const r = await prisma.menuCategory.updateMany({
      where: { slug, isGlobal: true, iconUrl: null },
      data: { iconUrl: `/category-icons/${slug}.svg` },
    });
    updated += r.count;
  }
  console.log(`Linked icons for ${updated} global categories (${slugs.length} icon files).`);
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
