-- AlterTable
ALTER TABLE "payments" ADD COLUMN "refundSyncedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "payment_shares" ADD COLUMN "refundedAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN "refundSyncedAt" TIMESTAMP(3);
