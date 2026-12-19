-- AlterTable
ALTER TABLE "User" ADD COLUMN "isNotificationTester" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "NotificationPreference" ADD COLUMN "practiceHour" INTEGER NOT NULL DEFAULT 20;

-- CreateTable
CREATE TABLE "NotificationControl" (
    "id" VARCHAR(32) NOT NULL,
    "pushEnabled" BOOLEAN NOT NULL DEFAULT true,
    "schedulerEnabled" BOOLEAN NOT NULL DEFAULT true,
    "publicSendEnabled" BOOLEAN NOT NULL DEFAULT true,
    "testMode" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationControl_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "User_isNotificationTester_idx" ON "User"("isNotificationTester");

INSERT INTO "NotificationControl" ("id", "pushEnabled", "schedulerEnabled", "publicSendEnabled", "testMode", "updatedAt")
VALUES ('default', true, true, true, false, CURRENT_TIMESTAMP);
