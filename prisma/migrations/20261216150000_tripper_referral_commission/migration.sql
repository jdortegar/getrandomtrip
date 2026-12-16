-- AlterTable
ALTER TABLE "users" ADD COLUMN "referralCommission" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "booking_commission_snapshots" ADD COLUMN "referrerTripperId" TEXT,
ADD COLUMN "referrerTripperName" TEXT,
ADD COLUMN "referrerTripperSlug" TEXT,
ADD COLUMN "referrerRate" DOUBLE PRECISION;

-- CreateIndex
CREATE INDEX "booking_commission_snapshots_referrerTripperId_idx" ON "booking_commission_snapshots"("referrerTripperId");

-- AddForeignKey
ALTER TABLE "booking_commission_snapshots" ADD CONSTRAINT "booking_commission_snapshots_referrerTripperId_fkey" FOREIGN KEY ("referrerTripperId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
