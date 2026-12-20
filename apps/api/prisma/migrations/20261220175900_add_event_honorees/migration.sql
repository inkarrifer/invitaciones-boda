-- CreateEnum
CREATE TYPE "HonoreeRole" AS ENUM ('BRIDE_PARENT', 'GROOM_PARENT', 'WITNESS', 'GODPARENT');

-- CreateTable
CREATE TABLE "EventHonoree" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "role" "HonoreeRole" NOT NULL,
    "fullName" TEXT NOT NULL,
    "label" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventHonoree_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EventHonoree_eventId_role_sortOrder_idx" ON "EventHonoree"("eventId", "role", "sortOrder");

-- AddForeignKey
ALTER TABLE "EventHonoree" ADD CONSTRAINT "EventHonoree_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
