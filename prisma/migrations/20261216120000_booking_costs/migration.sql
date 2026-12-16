-- Admin-entered costs of a paid booking. Additive only: one new table, no change to existing rows.
-- CreateTable
CREATE TABLE "booking_costs" (
    "id" TEXT NOT NULL,
    "snapshotId" TEXT NOT NULL,
    "passedOnTaxesUsd" DOUBLE PRECISION,
    "transportationUsd" DOUBLE PRECISION,
    "hotelUsd" DOUBLE PRECISION,
    "activitiesUsd" DOUBLE PRECISION,
    "extrasUsd" DOUBLE PRECISION,
    "stripeFeeManualUsd" DOUBLE PRECISION,
    "internalNotes" TEXT,
    "finalizedAt" TIMESTAMP(3),
    "finalizedById" TEXT,
    "finalizedByName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "booking_costs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "booking_costs_snapshotId_key" ON "booking_costs"("snapshotId");

-- AddForeignKey
ALTER TABLE "booking_costs" ADD CONSTRAINT "booking_costs_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "booking_commission_snapshots"("id") ON DELETE CASCADE ON UPDATE CASCADE;
