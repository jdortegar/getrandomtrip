-- AlterTable
ALTER TABLE "booking_commission_snapshots" ADD COLUMN "manualSetAt" TIMESTAMP(3),
ADD COLUMN "manualSetById" TEXT,
ADD COLUMN "manualSetByName" TEXT,
ADD COLUMN "refundsConfirmedAt" TIMESTAMP(3);
