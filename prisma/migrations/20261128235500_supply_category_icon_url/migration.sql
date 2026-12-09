-- Optional icon for supply item categories. Additive only: existing rows get NULL,
-- which the app shows as the category's first-letter tile.
ALTER TABLE "SupplyItemCategory" ADD COLUMN "iconUrl" TEXT;
