CREATE TYPE "GroupReminderStatus" AS ENUM ('PENDING', 'SENDING', 'SENT', 'FAILED');

ALTER TABLE "Workspace"
ADD COLUMN "billingSchedule" JSONB;

CREATE TABLE "GroupReminderDelivery" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "dueOn" DATE NOT NULL,
    "status" "GroupReminderStatus" NOT NULL DEFAULT 'PENDING',
    "attemptedAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "lastError" VARCHAR(500),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GroupReminderDelivery_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GroupReminderDelivery_workspaceId_userId_dueOn_key"
ON "GroupReminderDelivery"("workspaceId", "userId", "dueOn");

CREATE INDEX "GroupReminderDelivery_status_attemptedAt_idx"
ON "GroupReminderDelivery"("status", "attemptedAt");

ALTER TABLE "GroupReminderDelivery"
ADD CONSTRAINT "GroupReminderDelivery_workspaceId_fkey"
FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "GroupReminderDelivery"
ADD CONSTRAINT "GroupReminderDelivery_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
