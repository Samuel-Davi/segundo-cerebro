-- CreateEnum
CREATE TYPE "ReferenceKind" AS ENUM ('ARTICLE', 'VIDEO', 'POST', 'OTHER');

-- CreateTable
CREATE TABLE "Reference" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "url" TEXT NOT NULL,
    "kind" "ReferenceKind" NOT NULL,
    "title" TEXT,
    "whyKeep" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Reference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReferenceTheme" (
    "referenceId" UUID NOT NULL,
    "themeId" UUID NOT NULL,

    CONSTRAINT "ReferenceTheme_pkey" PRIMARY KEY ("referenceId","themeId")
);

-- CreateIndex
CREATE INDEX "Reference_userId_createdAt_idx" ON "Reference"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "ReferenceTheme_themeId_idx" ON "ReferenceTheme"("themeId");

-- AddForeignKey
ALTER TABLE "Reference" ADD CONSTRAINT "Reference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferenceTheme" ADD CONSTRAINT "ReferenceTheme_referenceId_fkey" FOREIGN KEY ("referenceId") REFERENCES "Reference"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferenceTheme" ADD CONSTRAINT "ReferenceTheme_themeId_fkey" FOREIGN KEY ("themeId") REFERENCES "Theme"("id") ON DELETE CASCADE ON UPDATE CASCADE;
