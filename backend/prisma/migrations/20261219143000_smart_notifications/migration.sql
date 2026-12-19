-- CreateEnum
CREATE TYPE "NotificationKind" AS ENUM ('ASSIGNMENT', 'FEEDBACK', 'CLASS_REMINDER', 'PRACTICE', 'ANNOUNCEMENT', 'SUPPORT', 'TEST', 'OTHER');

-- CreateEnum
CREATE TYPE "NotificationPushStatus" AS ENUM ('NONE', 'PENDING', 'SENT', 'FAILED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "NotificationCampaignStatus" AS ENUM ('SCHEDULED', 'SENT', 'PARTIAL', 'FAILED');

-- CreateTable
CREATE TABLE "NotificationPreference" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "assignments" BOOLEAN NOT NULL DEFAULT true,
    "teacherFeedback" BOOLEAN NOT NULL DEFAULT true,
    "classReminders" BOOLEAN NOT NULL DEFAULT true,
    "dailyPractice" BOOLEAN NOT NULL DEFAULT true,
    "academyAnnouncements" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationCampaign" (
    "id" UUID NOT NULL,
    "senderId" UUID NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "body" VARCHAR(1000) NOT NULL,
    "url" VARCHAR(512),
    "kind" "NotificationKind" NOT NULL DEFAULT 'ANNOUNCEMENT',
    "audience" VARCHAR(32) NOT NULL,
    "audienceId" UUID,
    "scheduledAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "status" "NotificationCampaignStatus" NOT NULL DEFAULT 'SENT',
    "recipientCount" INTEGER NOT NULL DEFAULT 0,
    "pushedCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "error" VARCHAR(1000),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotificationCampaign_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "AppNotification"
ADD COLUMN "campaignId" UUID,
ADD COLUMN "kind" "NotificationKind" NOT NULL DEFAULT 'OTHER',
ADD COLUMN "dedupeKey" VARCHAR(191),
ADD COLUMN "clickedAt" TIMESTAMP(3),
ADD COLUMN "pushStatus" "NotificationPushStatus" NOT NULL DEFAULT 'NONE',
ADD COLUMN "pushError" VARCHAR(500);

-- CreateIndex
CREATE UNIQUE INDEX "NotificationPreference_userId_key" ON "NotificationPreference"("userId");

-- CreateIndex
CREATE INDEX "NotificationCampaign_status_scheduledAt_idx" ON "NotificationCampaign"("status", "scheduledAt");

-- CreateIndex
CREATE INDEX "NotificationCampaign_createdAt_idx" ON "NotificationCampaign"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AppNotification_dedupeKey_key" ON "AppNotification"("dedupeKey");

-- CreateIndex
CREATE INDEX "AppNotification_campaignId_idx" ON "AppNotification"("campaignId");

-- CreateIndex
CREATE INDEX "AppNotification_pushStatus_idx" ON "AppNotification"("pushStatus");

-- AddForeignKey
ALTER TABLE "NotificationPreference" ADD CONSTRAINT "NotificationPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationCampaign" ADD CONSTRAINT "NotificationCampaign_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AppNotification" ADD CONSTRAINT "AppNotification_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "NotificationCampaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;
