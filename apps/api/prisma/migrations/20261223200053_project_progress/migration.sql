-- CreateEnum
CREATE TYPE "ProjectStage" AS ENUM ('ACTIVE', 'PAUSED', 'DONE');

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "dueOn" DATE,
ADD COLUMN     "goal" TEXT,
ADD COLUMN     "important" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "progressAt" TIMESTAMPTZ(3),
ADD COLUMN     "stage" "ProjectStage";

-- CreateTable
CREATE TABLE "ProjectStep" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "doneOn" DATE,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectStep_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProjectStep_projectId_idx" ON "ProjectStep"("projectId");

-- AddForeignKey
ALTER TABLE "ProjectStep" ADD CONSTRAINT "ProjectStep_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
