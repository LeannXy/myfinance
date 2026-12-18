CREATE TYPE "TransactionType" AS ENUM ('INCOME', 'EXPENSE');

CREATE TABLE "FinanceTransaction" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "createdByUserId" TEXT NOT NULL,
    "type" "TransactionType" NOT NULL,
    "amount" DECIMAL(16,2) NOT NULL,
    "occurredOn" DATE NOT NULL,
    "description" VARCHAR(160) NOT NULL,
    "category" VARCHAR(80) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceTransaction_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "FinanceTransaction_workspaceId_type_occurredOn_idx"
ON "FinanceTransaction"("workspaceId", "type", "occurredOn");

CREATE INDEX "FinanceTransaction_createdByUserId_idx"
ON "FinanceTransaction"("createdByUserId");

ALTER TABLE "FinanceTransaction"
ADD CONSTRAINT "FinanceTransaction_workspaceId_fkey"
FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "FinanceTransaction"
ADD CONSTRAINT "FinanceTransaction_createdByUserId_fkey"
FOREIGN KEY ("createdByUserId") REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
