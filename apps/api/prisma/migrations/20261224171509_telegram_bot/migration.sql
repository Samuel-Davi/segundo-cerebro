-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "pushedAt" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "summarySentOn" DATE;
