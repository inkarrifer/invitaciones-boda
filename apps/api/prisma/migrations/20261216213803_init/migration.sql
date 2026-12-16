-- CreateEnum
CREATE TYPE "EventType" AS ENUM ('CIVIL', 'RELIGIOUS');

-- CreateEnum
CREATE TYPE "RsvpStatus" AS ENUM ('CONFIRMED', 'DECLINED');

-- CreateTable
CREATE TABLE "Event" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "type" "EventType" NOT NULL,
    "title" TEXT NOT NULL,
    "coupleNames" TEXT NOT NULL,
    "eventDate" TIMESTAMP(3) NOT NULL,
    "venueName" TEXT NOT NULL,
    "venueAddress" TEXT NOT NULL,
    "mapUrl" TEXT,
    "dressCode" TEXT,
    "whatsappNumber" TEXT,
    "googleSheetId" TEXT,
    "requiresToken" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GuestGroup" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "inviteToken" TEXT NOT NULL,
    "groupName" TEXT NOT NULL,
    "phone" TEXT,
    "maxGuests" INTEGER NOT NULL DEFAULT 1,
    "tableNumber" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GuestGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RsvpResponse" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "guestGroupId" TEXT,
    "fullName" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "status" "RsvpStatus" NOT NULL,
    "guestCount" INTEGER NOT NULL DEFAULT 1,
    "companionNames" TEXT,
    "dietaryNotes" TEXT,
    "messageToCouple" TEXT,
    "qrToken" TEXT,
    "checkedInCount" INTEGER NOT NULL DEFAULT 0,
    "sheetSynced" BOOLEAN NOT NULL DEFAULT false,
    "sheetSyncError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RsvpResponse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CheckinLog" (
    "id" TEXT NOT NULL,
    "rsvpId" TEXT NOT NULL,
    "enteredCount" INTEGER NOT NULL,
    "scannedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CheckinLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Event_slug_key" ON "Event"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "GuestGroup_inviteToken_key" ON "GuestGroup"("inviteToken");

-- CreateIndex
CREATE INDEX "GuestGroup_eventId_idx" ON "GuestGroup"("eventId");

-- CreateIndex
CREATE UNIQUE INDEX "RsvpResponse_qrToken_key" ON "RsvpResponse"("qrToken");

-- CreateIndex
CREATE INDEX "RsvpResponse_eventId_idx" ON "RsvpResponse"("eventId");

-- CreateIndex
CREATE INDEX "RsvpResponse_guestGroupId_idx" ON "RsvpResponse"("guestGroupId");

-- CreateIndex
CREATE INDEX "CheckinLog_rsvpId_idx" ON "CheckinLog"("rsvpId");

-- AddForeignKey
ALTER TABLE "GuestGroup" ADD CONSTRAINT "GuestGroup_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RsvpResponse" ADD CONSTRAINT "RsvpResponse_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RsvpResponse" ADD CONSTRAINT "RsvpResponse_guestGroupId_fkey" FOREIGN KEY ("guestGroupId") REFERENCES "GuestGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckinLog" ADD CONSTRAINT "CheckinLog_rsvpId_fkey" FOREIGN KEY ("rsvpId") REFERENCES "RsvpResponse"("id") ON DELETE CASCADE ON UPDATE CASCADE;
