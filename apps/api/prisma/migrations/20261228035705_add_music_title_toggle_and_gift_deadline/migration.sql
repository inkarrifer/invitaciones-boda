-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "showMusicTitle" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "GiftItem" ADD COLUMN     "deadlineAt" TIMESTAMP(3);
