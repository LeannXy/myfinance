CREATE TYPE "TransactionReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "ContributionCycle" AS ENUM ('MONTHLY', 'ANYTIME');

ALTER TABLE "Workspace"
ADD COLUMN "description" VARCHAR(500),
ADD COLUMN "invitationCode" VARCHAR(20),
ADD COLUMN "monthlyTarget" DECIMAL(16,2),
ADD COLUMN "contributionCycle" "ContributionCycle" NOT NULL DEFAULT 'ANYTIME',
ADD COLUMN "qrisFileName" VARCHAR(255),
ADD COLUMN "qrisMimeType" VARCHAR(32),
ADD COLUMN "qrisImage" BYTEA;

CREATE UNIQUE INDEX "Workspace_invitationCode_key" ON "Workspace"("invitationCode");

ALTER TABLE "FinanceTransaction"
ADD COLUMN "reviewedByUserId" TEXT,
ADD COLUMN "paymentMethod" VARCHAR(120) NOT NULL DEFAULT 'Tunai',
ADD COLUMN "note" VARCHAR(500) NOT NULL DEFAULT '',
ADD COLUMN "proofFileName" VARCHAR(255),
ADD COLUMN "proofMimeType" VARCHAR(32),
ADD COLUMN "proofData" BYTEA,
ADD COLUMN "reviewStatus" "TransactionReviewStatus" NOT NULL DEFAULT 'APPROVED',
ADD COLUMN "reviewNote" VARCHAR(500),
ADD COLUMN "reviewedAt" TIMESTAMP(3);

CREATE INDEX "FinanceTransaction_workspaceId_reviewStatus_occurredOn_idx"
ON "FinanceTransaction"("workspaceId", "reviewStatus", "occurredOn");

ALTER TABLE "FinanceTransaction"
ADD CONSTRAINT "FinanceTransaction_reviewedByUserId_fkey"
FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "WorkspaceBankAccount" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "bankName" VARCHAR(80) NOT NULL,
    "accountNumber" VARCHAR(80) NOT NULL,
    "accountHolder" VARCHAR(120) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkspaceBankAccount_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WorkspaceBankAccount_workspaceId_accountNumber_key"
ON "WorkspaceBankAccount"("workspaceId", "accountNumber");

CREATE INDEX "WorkspaceBankAccount_workspaceId_idx"
ON "WorkspaceBankAccount"("workspaceId");

ALTER TABLE "WorkspaceBankAccount"
ADD CONSTRAINT "WorkspaceBankAccount_workspaceId_fkey"
FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "AuditEvent" (
    "id" UUID NOT NULL,
    "actorUserId" TEXT,
    "workspaceId" UUID,
    "action" VARCHAR(80) NOT NULL,
    "targetType" VARCHAR(80) NOT NULL,
    "targetId" VARCHAR(120),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AuditEvent_workspaceId_createdAt_idx"
ON "AuditEvent"("workspaceId", "createdAt");

CREATE INDEX "AuditEvent_actorUserId_createdAt_idx"
ON "AuditEvent"("actorUserId", "createdAt");

ALTER TABLE "AuditEvent"
ADD CONSTRAINT "AuditEvent_actorUserId_fkey"
FOREIGN KEY ("actorUserId") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "AuditEvent"
ADD CONSTRAINT "AuditEvent_workspaceId_fkey"
FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
