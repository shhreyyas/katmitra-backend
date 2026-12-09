-- Additive only: no existing data is changed.
ALTER TABLE "User" ADD COLUMN "teamRole" TEXT;

CREATE TABLE "TeamInvite" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "invitedByUserId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "role" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedByUserId" TEXT,
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeamInvite_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TeamInvite_code_key" ON "TeamInvite"("code");
CREATE INDEX "TeamInvite_businessId_status_idx" ON "TeamInvite"("businessId", "status");

ALTER TABLE "TeamInvite" ADD CONSTRAINT "TeamInvite_businessId_fkey"
    FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- No direct access through Supabase's REST API (the backend connects as the table owner).
ALTER TABLE "TeamInvite" ENABLE ROW LEVEL SECURITY;
