-- CreateEnum
CREATE TYPE "SourceKind" AS ENUM ('CLASS', 'COURSE', 'BOOK', 'TALK', 'ARTICLE', 'OTHER');

-- CreateEnum
CREATE TYPE "LinkStatus" AS ENUM ('PLANNED', 'APPLIED');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "learningSeq" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "Learning" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "sourceKind" "SourceKind" NOT NULL,
    "sourceTitle" TEXT,
    "idea" TEXT NOT NULL,
    "howToApply" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Learning_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LearningTheme" (
    "learningId" UUID NOT NULL,
    "themeId" UUID NOT NULL,

    CONSTRAINT "LearningTheme_pkey" PRIMARY KEY ("learningId","themeId")
);

-- CreateTable
CREATE TABLE "Project" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "description" TEXT,
    "url" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LearningProject" (
    "learningId" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "status" "LinkStatus" NOT NULL DEFAULT 'PLANNED',
    "appliedAt" DATE,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LearningProject_pkey" PRIMARY KEY ("learningId","projectId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Learning_userId_number_key" ON "Learning"("userId", "number");

-- CreateIndex
CREATE INDEX "LearningTheme_themeId_idx" ON "LearningTheme"("themeId");

-- CreateIndex
CREATE UNIQUE INDEX "Project_userId_nameKey_key" ON "Project"("userId", "nameKey");

-- CreateIndex
CREATE INDEX "LearningProject_projectId_idx" ON "LearningProject"("projectId");

-- AddForeignKey
ALTER TABLE "Learning" ADD CONSTRAINT "Learning_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningTheme" ADD CONSTRAINT "LearningTheme_learningId_fkey" FOREIGN KEY ("learningId") REFERENCES "Learning"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningTheme" ADD CONSTRAINT "LearningTheme_themeId_fkey" FOREIGN KEY ("themeId") REFERENCES "Theme"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningProject" ADD CONSTRAINT "LearningProject_learningId_fkey" FOREIGN KEY ("learningId") REFERENCES "Learning"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningProject" ADD CONSTRAINT "LearningProject_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
