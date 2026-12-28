-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "hasSeparateReception" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "receptionDate" TIMESTAMP(3),
ADD COLUMN     "receptionImageUrl" TEXT,
ADD COLUMN     "receptionMapUrl" TEXT,
ADD COLUMN     "receptionStorageKey" TEXT,
ADD COLUMN     "receptionVenueAddress" TEXT,
ADD COLUMN     "receptionVenueName" TEXT;
