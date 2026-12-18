-- CreateTable
CREATE TABLE "avoid_city_suggestions" (
    "countryCode" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "cities" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "avoid_city_suggestions_pkey" PRIMARY KEY ("countryCode","scope")
);
