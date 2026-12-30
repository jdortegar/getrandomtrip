-- Tripper Profile drafts and their submitted versions.
-- Additive only: one enum, two enum values and two tables, no change to existing rows.
-- CreateEnum
CREATE TYPE "TripperProfileVersionStatus" AS ENUM ('PENDING_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'REPLACED');

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'TRIPPER_PROFILE_APPROVED';
ALTER TYPE "NotificationType" ADD VALUE 'TRIPPER_PROFILE_CHANGES_REQUESTED';

-- CreateTable
CREATE TABLE "tripper_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "draft" JSONB NOT NULL,
    "draftRevision" INTEGER NOT NULL DEFAULT 1,
    "draftUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "draftUpdatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tripper_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tripper_profile_versions" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "status" "TripperProfileVersionStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "content" JSONB NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submittedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "decidedById" TEXT,
    "reviewNote" TEXT,

    CONSTRAINT "tripper_profile_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tripper_profiles_userId_key" ON "tripper_profiles"("userId");

-- CreateIndex
CREATE INDEX "tripper_profile_versions_profileId_status_decidedAt_idx" ON "tripper_profile_versions"("profileId", "status", "decidedAt");

-- CreateIndex
CREATE INDEX "tripper_profile_versions_status_submittedAt_idx" ON "tripper_profile_versions"("status", "submittedAt");

-- At most one version waits for review per profile, guaranteed by the database. Prisma cannot express this index.
CREATE UNIQUE INDEX "tripper_profile_versions_one_pending_per_profile_key" ON "tripper_profile_versions"("profileId") WHERE "status" = 'PENDING_REVIEW';

-- AddForeignKey
ALTER TABLE "tripper_profiles" ADD CONSTRAINT "tripper_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tripper_profiles" ADD CONSTRAINT "tripper_profiles_draftUpdatedById_fkey" FOREIGN KEY ("draftUpdatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tripper_profile_versions" ADD CONSTRAINT "tripper_profile_versions_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "tripper_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tripper_profile_versions" ADD CONSTRAINT "tripper_profile_versions_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tripper_profile_versions" ADD CONSTRAINT "tripper_profile_versions_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

