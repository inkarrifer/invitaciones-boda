-- CreateEnum
CREATE TYPE "CurrencyCode" AS ENUM ('PEN', 'USD');

-- CreateEnum
CREATE TYPE "GiftVisibility" AS ENUM ('ALL', 'CIVIL', 'RELIGIOUS');

-- CreateEnum
CREATE TYPE "PaymentMethodType" AS ENUM ('YAPE', 'PLIN', 'BANK_TRANSFER', 'CARD_GATEWAY');

-- CreateEnum
CREATE TYPE "PaymentProvider" AS ENUM ('MERCADOPAGO_PRO', 'MERCADOPAGO_BRICKS');

-- CreateEnum
CREATE TYPE "ContributionStatus" AS ENUM ('INITIATED', 'PENDING_VERIFICATION', 'APPROVED', 'REJECTED', 'CANCELLED');

-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "giftRegistryId" TEXT;

-- CreateTable
CREATE TABLE "GiftRegistry" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'Nuestra Mesa de Regalos',
    "defaultCurrency" "CurrencyCode" NOT NULL DEFAULT 'PEN',
    "acceptingContributions" BOOLEAN NOT NULL DEFAULT true,
    "closesAt" TIMESTAMP(3),
    "reservationTtlHours" INTEGER NOT NULL DEFAULT 24,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GiftRegistry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GiftItem" (
    "id" TEXT NOT NULL,
    "registryId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "price" DECIMAL(10,2) NOT NULL,
    "currency" "CurrencyCode" NOT NULL DEFAULT 'PEN',
    "imageUrl" TEXT,
    "imageStorageKey" TEXT,
    "visibleIn" "GiftVisibility" NOT NULL DEFAULT 'ALL',
    "allowPartial" BOOLEAN NOT NULL DEFAULT true,
    "minContribution" DECIMAL(10,2),
    "allowOverfund" BOOLEAN NOT NULL DEFAULT false,
    "isFreeAmount" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GiftItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GiftPaymentMethod" (
    "id" TEXT NOT NULL,
    "registryId" TEXT NOT NULL,
    "type" "PaymentMethodType" NOT NULL,
    "label" TEXT NOT NULL,
    "currency" "CurrencyCode",
    "phoneNumber" TEXT,
    "accountHolder" TEXT,
    "bankName" TEXT,
    "accountNumber" TEXT,
    "cci" TEXT,
    "qrImageUrl" TEXT,
    "qrStorageKey" TEXT,
    "provider" "PaymentProvider",
    "instructions" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GiftPaymentMethod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GiftContribution" (
    "id" TEXT NOT NULL,
    "giftItemId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "paymentMethodId" TEXT,
    "methodType" "PaymentMethodType" NOT NULL,
    "guestName" TEXT NOT NULL,
    "guestEmail" TEXT,
    "guestPhone" TEXT,
    "message" TEXT,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" "CurrencyCode" NOT NULL DEFAULT 'PEN',
    "status" "ContributionStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "operationCode" TEXT,
    "receiptStorageKey" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNotes" TEXT,
    "gatewayProvider" "PaymentProvider",
    "gatewayPaymentId" TEXT,
    "gatewayStatus" TEXT,
    "gatewayMetadata" JSONB,
    "paidAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "sheetSynced" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GiftContribution_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GiftItem_registryId_isActive_sortOrder_idx" ON "GiftItem"("registryId", "isActive", "sortOrder");

-- CreateIndex
CREATE INDEX "GiftPaymentMethod_registryId_isActive_sortOrder_idx" ON "GiftPaymentMethod"("registryId", "isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "GiftContribution_gatewayPaymentId_key" ON "GiftContribution"("gatewayPaymentId");

-- CreateIndex
CREATE INDEX "GiftContribution_giftItemId_status_idx" ON "GiftContribution"("giftItemId", "status");

-- CreateIndex
CREATE INDEX "GiftContribution_eventId_status_idx" ON "GiftContribution"("eventId", "status");

-- CreateIndex
CREATE INDEX "GiftContribution_status_createdAt_idx" ON "GiftContribution"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Event_giftRegistryId_idx" ON "Event"("giftRegistryId");

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_giftRegistryId_fkey" FOREIGN KEY ("giftRegistryId") REFERENCES "GiftRegistry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GiftItem" ADD CONSTRAINT "GiftItem_registryId_fkey" FOREIGN KEY ("registryId") REFERENCES "GiftRegistry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GiftPaymentMethod" ADD CONSTRAINT "GiftPaymentMethod_registryId_fkey" FOREIGN KEY ("registryId") REFERENCES "GiftRegistry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GiftContribution" ADD CONSTRAINT "GiftContribution_giftItemId_fkey" FOREIGN KEY ("giftItemId") REFERENCES "GiftItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GiftContribution" ADD CONSTRAINT "GiftContribution_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GiftContribution" ADD CONSTRAINT "GiftContribution_paymentMethodId_fkey" FOREIGN KEY ("paymentMethodId") REFERENCES "GiftPaymentMethod"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GiftContribution" ADD CONSTRAINT "GiftContribution_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
