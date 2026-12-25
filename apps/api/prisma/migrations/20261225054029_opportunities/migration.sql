-- CreateEnum
CREATE TYPE "OpportunityKind" AS ENUM ('JOB', 'EXAM');

-- CreateEnum
CREATE TYPE "OpportunityStage" AS ENUM ('TO_DECIDE', 'APPLIED', 'INTERVIEW', 'OFFER');

-- CreateEnum
CREATE TYPE "OpportunityOutcome" AS ENUM ('NOT_INTERESTED', 'NO_REPLY', 'REJECTED', 'ACCEPTED', 'PASSED', 'FAILED', 'WITHDRAWN');

-- CreateTable
CREATE TABLE "Opportunity" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kind" "OpportunityKind" NOT NULL,
    "organization" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT,
    "place" TEXT,
    "source" TEXT,
    "score" INTEGER,
    "summary" TEXT,
    "notes" TEXT,
    "stage" "OpportunityStage" NOT NULL DEFAULT 'TO_DECIDE',
    "outcome" "OpportunityOutcome",
    "closedOn" DATE,
    "closesOn" DATE,
    "appliedOn" DATE,
    "repliedOn" DATE,
    "eventOn" DATE,
    "eventTime" TEXT,
    "externalId" TEXT,
    "edited" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Opportunity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Opportunity_userId_externalId_key" ON "Opportunity"("userId", "externalId");

-- AddForeignKey
ALTER TABLE "Opportunity" ADD CONSTRAINT "Opportunity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
