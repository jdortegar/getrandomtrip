-- CreateEnum
CREATE TYPE "CommissionPayoutMethod" AS ENUM ('STRIPE', 'MERCURY');

-- CreateEnum
CREATE TYPE "CommissionPayoutRole" AS ENUM ('LANDING', 'LINKED', 'REFERRER');

-- CreateTable
CREATE TABLE "commission_payouts" (
    "id" TEXT NOT NULL,
    "tripperId" TEXT,
    "tripperName" TEXT,
    "sequence" INTEGER NOT NULL,
    "payoutDate" TIMESTAMP(3) NOT NULL,
    "method" "CommissionPayoutMethod" NOT NULL,
    "reference" TEXT NOT NULL,
    "totalCents" INTEGER NOT NULL,
    "recordedById" TEXT,
    "recordedByName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "commission_payouts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commission_payout_items" (
    "id" TEXT NOT NULL,
    "payoutId" TEXT NOT NULL,
    "snapshotId" TEXT,
    "tripRequestId" TEXT NOT NULL,
    "role" "CommissionPayoutRole" NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "isInitial" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "commission_payout_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "commission_payouts_tripperId_payoutDate_idx" ON "commission_payouts"("tripperId", "payoutDate");

-- CreateIndex
CREATE UNIQUE INDEX "commission_payouts_tripperId_sequence_key" ON "commission_payouts"("tripperId", "sequence");

-- CreateIndex
CREATE INDEX "commission_payout_items_snapshotId_idx" ON "commission_payout_items"("snapshotId");

-- CreateIndex
CREATE UNIQUE INDEX "commission_payout_items_payoutId_tripRequestId_role_key" ON "commission_payout_items"("payoutId", "tripRequestId", "role");

-- Never paid twice: a commission (snapshot and role) is paid for the first time by exactly one item.
-- Prisma cannot express a partial index, so it lives only here.
CREATE UNIQUE INDEX "commission_payout_items_first_payment_key" ON "commission_payout_items"("snapshotId", "role") WHERE "isInitial" = true;

-- A payout always pays something, and an item always moves money.
ALTER TABLE "commission_payouts" ADD CONSTRAINT "commission_payouts_total_positive" CHECK ("totalCents" > 0);
ALTER TABLE "commission_payout_items" ADD CONSTRAINT "commission_payout_items_amount_nonzero" CHECK ("amountCents" <> 0);

-- AddForeignKey: deleting a Tripper keeps the payout (the name is copied).
ALTER TABLE "commission_payouts" ADD CONSTRAINT "commission_payouts_tripperId_fkey" FOREIGN KEY ("tripperId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey: a payout with items can never be deleted.
ALTER TABLE "commission_payout_items" ADD CONSTRAINT "commission_payout_items_payoutId_fkey" FOREIGN KEY ("payoutId") REFERENCES "commission_payouts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey: deleting a booking keeps the item (tripRequestId is copied).
ALTER TABLE "commission_payout_items" ADD CONSTRAINT "commission_payout_items_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "booking_commission_snapshots"("id") ON DELETE SET NULL ON UPDATE CASCADE;
