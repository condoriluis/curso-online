-- CreateEnum
CREATE TYPE "PayoutStatus" AS ENUM ('REQUESTED', 'PAID', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ReportTarget" AS ENUM ('RATING', 'THREAD', 'REPLY');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'HIDDEN', 'KEPT');

-- DropIndex
DROP INDEX "LedgerEntry_itemId_userId_type_key";

-- AlterTable
ALTER TABLE "InstructorProfile" ADD COLUMN     "commissionPct" INTEGER;

-- AlterTable
ALTER TABLE "LedgerEntry" ADD COLUMN     "courseId" TEXT,
ADD COLUMN     "note" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "payoutId" TEXT,
ADD COLUMN     "splitId" TEXT,
ALTER COLUMN "itemId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "SubscriptionPeriod" ADD COLUMN     "nextSplitAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "SubscriptionSplit" (
    "id" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "index" INTEGER NOT NULL,
    "start" TIMESTAMP(3) NOT NULL,
    "end" TIMESTAMP(3) NOT NULL,
    "amount" INTEGER NOT NULL,
    "seconds" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubscriptionSplit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayoutAccount" (
    "userId" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayoutAccount_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "Payout" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'BOB',
    "status" "PayoutStatus" NOT NULL DEFAULT 'REQUESTED',
    "details" TEXT NOT NULL,
    "comments" TEXT NOT NULL DEFAULT '',
    "processedBy" TEXT,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Report" (
    "id" TEXT NOT NULL,
    "targetType" "ReportTarget" NOT NULL,
    "targetId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Page" (
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Page_pkey" PRIMARY KEY ("slug")
);

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionSplit_periodId_index_key" ON "SubscriptionSplit"("periodId", "index");

-- CreateIndex
CREATE INDEX "Payout_status_createdAt_idx" ON "Payout"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Payout_userId_createdAt_idx" ON "Payout"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Report_status_createdAt_idx" ON "Report"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Report_targetType_targetId_reporterId_key" ON "Report"("targetType", "targetId", "reporterId");

-- CreateIndex
CREATE UNIQUE INDEX "LedgerEntry_payoutId_key" ON "LedgerEntry"("payoutId");

-- CreateIndex
CREATE INDEX "LedgerEntry_itemId_idx" ON "LedgerEntry"("itemId");

-- CreateIndex
CREATE INDEX "LedgerEntry_createdAt_idx" ON "LedgerEntry"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "LedgerEntry_splitId_courseId_userId_key" ON "LedgerEntry"("splitId", "courseId", "userId");

-- CreateIndex
CREATE INDEX "SubscriptionPeriod_nextSplitAt_idx" ON "SubscriptionPeriod"("nextSplitAt");

-- AddForeignKey
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_splitId_fkey" FOREIGN KEY ("splitId") REFERENCES "SubscriptionSplit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_payoutId_fkey" FOREIGN KEY ("payoutId") REFERENCES "Payout"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionSplit" ADD CONSTRAINT "SubscriptionSplit_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "SubscriptionPeriod"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayoutAccount" ADD CONSTRAINT "PayoutAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payout" ADD CONSTRAINT "Payout_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Los períodos ya vendidos también se reparten
UPDATE "SubscriptionPeriod" SET "nextSplitAt" = LEAST("start" + interval '1 month', "end") WHERE "refundedAt" IS NULL;

-- Reglas que ningún error del código puede saltarse
ALTER TABLE "LedgerEntry" DROP CONSTRAINT "LedgerEntry_sign_check";
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_check" CHECK (CASE "type"
  WHEN 'SALE' THEN "amount" > 0 AND "itemId" IS NOT NULL
  WHEN 'REFUND' THEN "amount" < 0 AND "itemId" IS NOT NULL
  WHEN 'SUBSCRIPTION' THEN "amount" > 0 AND num_nonnulls("itemId", "splitId", "courseId") = 3
  WHEN 'PAYOUT' THEN "amount" < 0 AND "payoutId" IS NOT NULL
  ELSE "amount" <> 0 AND "note" <> '' END);
CREATE UNIQUE INDEX "LedgerEntry_one_per_sale" ON "LedgerEntry" ("itemId", "userId", "type") WHERE "type" IN ('SALE', 'REFUND');
ALTER TABLE "InstructorProfile" ADD CONSTRAINT "InstructorProfile_commission_check" CHECK ("commissionPct" BETWEEN 0 AND 100);
ALTER TABLE "SubscriptionSplit" ADD CONSTRAINT "SubscriptionSplit_check" CHECK ("amount" >= 0 AND "seconds" >= 0);
ALTER TABLE "Payout" ADD CONSTRAINT "Payout_amount_check" CHECK ("amount" > 0);
CREATE UNIQUE INDEX "Payout_one_open" ON "Payout" ("userId") WHERE "status" = 'REQUESTED';
