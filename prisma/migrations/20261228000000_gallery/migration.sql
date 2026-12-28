-- AlterTable
ALTER TABLE "KeyboardBuild" ADD COLUMN     "hiddenAt" TIMESTAMP(3),
ADD COLUMN     "publishedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "Report" (
    "userId" TEXT NOT NULL,
    "buildId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("userId","buildId")
);

-- CreateIndex
CREATE INDEX "Report_buildId_resolved_idx" ON "Report"("buildId", "resolved");

-- CreateIndex
CREATE INDEX "KeyboardBuild_isPublic_publishedAt_idx" ON "KeyboardBuild"("isPublic", "publishedAt");

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_buildId_fkey" FOREIGN KEY ("buildId") REFERENCES "KeyboardBuild"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Builds published before this change keep their place in the Gallery.
UPDATE "KeyboardBuild" SET "publishedAt" = "createdAt" WHERE "isPublic" AND "publishedAt" IS NULL;
