-- A Tripper proposes a traveler they referred; an admin approves (sends the Tripper invitation) or rejects.
-- Additive only: one enum and one table, no change to existing rows.
-- CreateEnum
CREATE TYPE "TripperProposalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "tripper_proposals" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "proposerId" TEXT,
    "status" "TripperProposalStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),
    "decidedById" TEXT,
    "inviteSentAt" TIMESTAMP(3),

    CONSTRAINT "tripper_proposals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tripper_proposals_userId_idx" ON "tripper_proposals"("userId");

-- CreateIndex
CREATE INDEX "tripper_proposals_proposerId_idx" ON "tripper_proposals"("proposerId");

-- CreateIndex
CREATE INDEX "tripper_proposals_status_createdAt_idx" ON "tripper_proposals"("status", "createdAt");

-- At most one pending proposal per user, guaranteed by the database. Partial, so a rejected
-- or approved proposal never blocks a new one. Prisma cannot express this index.
CREATE UNIQUE INDEX "tripper_proposals_one_pending_per_user_key" ON "tripper_proposals"("userId") WHERE "status" = 'PENDING';

-- AddForeignKey
ALTER TABLE "tripper_proposals" ADD CONSTRAINT "tripper_proposals_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tripper_proposals" ADD CONSTRAINT "tripper_proposals_proposerId_fkey" FOREIGN KEY ("proposerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tripper_proposals" ADD CONSTRAINT "tripper_proposals_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
