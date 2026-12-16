-- CreateEnum
CREATE TYPE "EmailKind" AS ENUM ('INVOICE', 'REMINDER');

-- CreateEnum
CREATE TYPE "EmailDeliveryStatus" AS ENUM ('QUEUED', 'ACCEPTED', 'SKIPPED', 'REVIEW');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'INVOICE_EMAIL_QUEUED';
ALTER TYPE "AuditAction" ADD VALUE 'INVOICE_EMAIL_ACCEPTED';
ALTER TYPE "AuditAction" ADD VALUE 'INVOICE_REMINDERS_CHANGED';

-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "remindersEnabled" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "EmailDelivery" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "invoiceId" UUID NOT NULL,
    "kind" "EmailKind" NOT NULL,
    "status" "EmailDeliveryStatus" NOT NULL DEFAULT 'QUEUED',
    "dedupeKey" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "fromAddress" TEXT,
    "subject" TEXT,
    "bodyText" TEXT,
    "bodyHtml" TEXT,
    "attachment" BYTEA,
    "paymentTokenHash" TEXT,
    "paymentTokenExpiresAt" TIMESTAMP(3),
    "linkOrigin" TEXT,
    "providerId" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "firstAttemptAt" TIMESTAMP(3),
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmailDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EmailDelivery_dedupeKey_key" ON "EmailDelivery"("dedupeKey");

-- CreateIndex
CREATE UNIQUE INDEX "EmailDelivery_paymentTokenHash_key" ON "EmailDelivery"("paymentTokenHash");

-- CreateIndex
CREATE INDEX "EmailDelivery_status_nextAttemptAt_idx" ON "EmailDelivery"("status", "nextAttemptAt");

-- CreateIndex
CREATE INDEX "EmailDelivery_organizationId_invoiceId_createdAt_idx" ON "EmailDelivery"("organizationId", "invoiceId", "createdAt");

-- CreateIndex
CREATE INDEX "EmailDelivery_organizationId_invoiceId_kind_status_idx" ON "EmailDelivery"("organizationId", "invoiceId", "kind", "status");

-- AddForeignKey
ALTER TABLE "EmailDelivery" ADD CONSTRAINT "EmailDelivery_organizationId_invoiceId_fkey" FOREIGN KEY ("organizationId", "invoiceId") REFERENCES "Invoice"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
