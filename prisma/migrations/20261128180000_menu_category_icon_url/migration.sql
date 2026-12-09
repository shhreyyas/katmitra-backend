-- Optional icon for menu categories. Additive only: existing rows get NULL,
-- which the app shows as the category's first-letter tile.
ALTER TABLE "MenuCategory" ADD COLUMN "iconUrl" TEXT;
