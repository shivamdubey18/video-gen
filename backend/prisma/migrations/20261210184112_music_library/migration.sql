-- AlterTable
ALTER TABLE "MusicTrack" ADD COLUMN     "bpm" INTEGER,
ADD COLUMN     "credit" TEXT,
ADD COLUMN     "durationSec" DOUBLE PRECISION,
ADD COLUMN     "orgId" TEXT;

-- AlterTable
ALTER TABLE "Video" ADD COLUMN     "musicMode" TEXT NOT NULL DEFAULT 'auto',
ADD COLUMN     "musicTrackId" TEXT;

-- CreateIndex
CREATE INDEX "MusicTrack_orgId_mood_idx" ON "MusicTrack"("orgId", "mood");

-- AddForeignKey
ALTER TABLE "MusicTrack" ADD CONSTRAINT "MusicTrack_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Org"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Video" ADD CONSTRAINT "Video_musicTrackId_fkey" FOREIGN KEY ("musicTrackId") REFERENCES "MusicTrack"("id") ON DELETE SET NULL ON UPDATE CASCADE;
