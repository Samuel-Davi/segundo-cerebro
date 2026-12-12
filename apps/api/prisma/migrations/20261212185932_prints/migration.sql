-- AlterEnum
ALTER TYPE "ReferenceKind" ADD VALUE 'PRINT';

-- AlterTable
ALTER TABLE "Reference" ALTER COLUMN "url" DROP NOT NULL;

-- CreateTable
CREATE TABLE "ReferenceImage" (
    "referenceId" UUID NOT NULL,
    "mimeType" TEXT NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "ReferenceImage_pkey" PRIMARY KEY ("referenceId")
);

-- AddForeignKey
ALTER TABLE "ReferenceImage" ADD CONSTRAINT "ReferenceImage_referenceId_fkey" FOREIGN KEY ("referenceId") REFERENCES "Reference"("id") ON DELETE CASCADE ON UPDATE CASCADE;
