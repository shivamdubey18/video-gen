-- AlterTable
ALTER TABLE "Asset" ADD COLUMN     "durationSec" DOUBLE PRECISION,
ADD COLUMN     "hasAudio" BOOLEAN,
ADD COLUMN     "height" INTEGER,
ADD COLUMN     "transcript" JSONB,
ADD COLUMN     "transcriptStatus" TEXT NOT NULL DEFAULT 'none',
ADD COLUMN     "width" INTEGER;

-- AlterTable
ALTER TABLE "Video" ADD COLUMN     "batchId" TEXT,
ADD COLUMN     "brandOverride" JSONB,
ADD COLUMN     "captions" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "clipPlan" JSONB,
ADD COLUMN     "inputMode" TEXT NOT NULL DEFAULT 'details',
ADD COLUMN     "inputText" TEXT,
ADD COLUMN     "mediaIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "narrationAssetId" TEXT,
ADD COLUMN     "textMode" TEXT;

-- CreateIndex
CREATE INDEX "Video_batchId_idx" ON "Video"("batchId");
