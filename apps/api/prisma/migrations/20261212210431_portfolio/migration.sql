-- CreateTable
CREATE TABLE "Portfolio" (
    "userId" UUID NOT NULL,
    "displayName" TEXT,
    "headline" TEXT,
    "about" TEXT,
    "email" TEXT,
    "linkedinUrl" TEXT,
    "githubUrl" TEXT,
    "resumeUrl" TEXT,

    CONSTRAINT "Portfolio_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "PortfolioProject" (
    "projectId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "problem" TEXT,
    "contribution" TEXT,
    "result" TEXT,
    "technologies" TEXT[],

    CONSTRAINT "PortfolioProject_pkey" PRIMARY KEY ("projectId")
);

-- CreateTable
CREATE TABLE "PortfolioLearning" (
    "learningId" UUID NOT NULL,
    "projectId" UUID NOT NULL,

    CONSTRAINT "PortfolioLearning_pkey" PRIMARY KEY ("learningId","projectId")
);

-- CreateIndex
CREATE INDEX "PortfolioLearning_projectId_idx" ON "PortfolioLearning"("projectId");

-- AddForeignKey
ALTER TABLE "Portfolio" ADD CONSTRAINT "Portfolio_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortfolioProject" ADD CONSTRAINT "PortfolioProject_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortfolioLearning" ADD CONSTRAINT "PortfolioLearning_learningId_projectId_fkey" FOREIGN KEY ("learningId", "projectId") REFERENCES "LearningProject"("learningId", "projectId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortfolioLearning" ADD CONSTRAINT "PortfolioLearning_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "PortfolioProject"("projectId") ON DELETE CASCADE ON UPDATE CASCADE;

