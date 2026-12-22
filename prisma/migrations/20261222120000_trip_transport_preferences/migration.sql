-- AlterTable
ALTER TABLE "trip_requests" ADD COLUMN "transportPreferences" TEXT[] DEFAULT ARRAY[]::TEXT[];
