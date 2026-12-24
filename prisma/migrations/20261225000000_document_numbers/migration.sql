-- Additive only: one new table and two new nullable columns.
CREATE TABLE "DocumentCounter" (
    "businessId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "last" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "DocumentCounter_pkey" PRIMARY KEY ("businessId","kind","year")
);

ALTER TABLE "DocumentCounter" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "Quotation" ADD COLUMN "quoteCode" TEXT;

ALTER TABLE "SupplySavedList" ADD COLUMN "listCode" TEXT;
