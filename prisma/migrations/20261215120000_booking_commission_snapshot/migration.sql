-- Frozen Trippers, rates and Stripe fee of a paid booking. Additive only: two new tables,
-- no change to existing rows; bookings paid earlier simply have no snapshot.
-- CreateTable
CREATE TABLE "booking_commission_snapshots" (
    "id" TEXT NOT NULL,
    "tripRequestId" TEXT NOT NULL,
    "landingTripperId" TEXT,
    "landingTripperName" TEXT,
    "landingTripperSlug" TEXT,
    "landingRate" DOUBLE PRECISION,
    "linkedTripperId" TEXT,
    "linkedTripperName" TEXT,
    "linkedTripperSlug" TEXT,
    "linkedRate" DOUBLE PRECISION,
    "frozenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "stripeFeeUsd" DOUBLE PRECISION,
    "stripeFeeStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "stripeFeeCheckedAt" TIMESTAMP(3),

    CONSTRAINT "booking_commission_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "booking_stripe_fees" (
    "id" TEXT NOT NULL,
    "snapshotId" TEXT NOT NULL,
    "stripePaymentIntentId" TEXT NOT NULL,
    "feeUsd" DOUBLE PRECISION,
    "currency" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "booking_stripe_fees_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "booking_commission_snapshots_tripRequestId_key" ON "booking_commission_snapshots"("tripRequestId");

-- CreateIndex
CREATE INDEX "booking_commission_snapshots_stripeFeeStatus_stripeFeeCheckedAt_idx" ON "booking_commission_snapshots"("stripeFeeStatus", "stripeFeeCheckedAt");

-- CreateIndex
CREATE INDEX "booking_commission_snapshots_landingTripperId_idx" ON "booking_commission_snapshots"("landingTripperId");

-- CreateIndex
CREATE INDEX "booking_commission_snapshots_linkedTripperId_idx" ON "booking_commission_snapshots"("linkedTripperId");

-- CreateIndex
CREATE UNIQUE INDEX "booking_stripe_fees_stripePaymentIntentId_key" ON "booking_stripe_fees"("stripePaymentIntentId");

-- CreateIndex
CREATE INDEX "booking_stripe_fees_snapshotId_idx" ON "booking_stripe_fees"("snapshotId");

-- AddForeignKey
ALTER TABLE "booking_commission_snapshots" ADD CONSTRAINT "booking_commission_snapshots_tripRequestId_fkey" FOREIGN KEY ("tripRequestId") REFERENCES "trip_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_commission_snapshots" ADD CONSTRAINT "booking_commission_snapshots_landingTripperId_fkey" FOREIGN KEY ("landingTripperId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_commission_snapshots" ADD CONSTRAINT "booking_commission_snapshots_linkedTripperId_fkey" FOREIGN KEY ("linkedTripperId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_stripe_fees" ADD CONSTRAINT "booking_stripe_fees_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "booking_commission_snapshots"("id") ON DELETE CASCADE ON UPDATE CASCADE;
