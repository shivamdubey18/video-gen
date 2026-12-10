import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { env } from "../../config/env";

const run = promisify(execFile);

export type MediaInfo = { durationSec: number | null; hasAudio: boolean; width: number | null; height: number | null };

/** ffprobe from FFPROBE_PATH, else the one bundled with Remotion's compositor, else PATH. */
function ffprobePath(): string {
  if (env.FFPROBE_PATH) return env.FFPROBE_PATH;
  const exe = process.platform === "win32" ? "ffprobe.exe" : "ffprobe";
  const candidates = [
    `@remotion/compositor-${process.platform}-${process.arch}-msvc`,
    `@remotion/compositor-${process.platform}-${process.arch}-gnu`,
    `@remotion/compositor-${process.platform}-${process.arch}-musl`,
    `@remotion/compositor-${process.platform}-${process.arch}`,
  ];
  for (const pkg of candidates) {
    try {
      const file = path.join(path.dirname(require.resolve(`${pkg}/package.json`)), exe);
      if (existsSync(file)) return file;
    } catch {
      // not installed for this platform
    }
  }
  return "ffprobe";
}

/** Duration, size and whether there is a sound track. Returns null when the file cannot be read. */
export async function probeMedia(filePath: string): Promise<MediaInfo | null> {
  try {
    const { stdout } = await run(
      ffprobePath(),
      ["-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height", "-of", "json", filePath],
      { timeout: 30_000 },
    );
    const data = JSON.parse(stdout) as {
      streams?: { codec_type?: string; width?: number; height?: number }[];
      format?: { duration?: string };
    };
    const video = data.streams?.find((s) => s.codec_type === "video");
    const duration = Number(data.format?.duration);
    return {
      durationSec: Number.isFinite(duration) ? Math.round(duration * 100) / 100 : null,
      hasAudio: !!data.streams?.some((s) => s.codec_type === "audio"),
      width: video?.width ?? null,
      height: video?.height ?? null,
    };
  } catch {
    return null;
  }
}
