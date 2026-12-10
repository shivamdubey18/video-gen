import os from "node:os";
import path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import type { VideoProps } from "@propreel/renderer/schema";
import { env } from "../../config/env";

let serveUrlPromise: Promise<string> | null = null;

/** Bundle the Remotion project once per process and reuse it for every render. */
function getServeUrl() {
  if (!serveUrlPromise) {
    const entryPoint = require.resolve("@propreel/renderer/entry");
    serveUrlPromise = bundle({ entryPoint }).catch((err) => {
      serveUrlPromise = null;
      throw err;
    });
  }
  return serveUrlPromise;
}

export type RenderResult = { filePath: string; cleanup: () => Promise<void>; durationSec: number };

/**
 * Renders locally with headless Chrome. To scale out, replace this with a Remotion Lambda
 * implementation behind the same signature; nothing else in the backend needs to change.
 */
export async function renderVideo(
  compositionId: string,
  inputProps: VideoProps,
  onProgress?: (progress: number) => void,
): Promise<RenderResult> {
  const serveUrl = await getServeUrl();
  const props = inputProps as unknown as Record<string, unknown>;
  const browserExecutable = env.BROWSER_EXECUTABLE || null;

  const composition = await selectComposition({ serveUrl, id: compositionId, inputProps: props, browserExecutable });

  const dir = await mkdtemp(path.join(os.tmpdir(), "propreel-"));
  const filePath = path.join(dir, "video.mp4");
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    outputLocation: filePath,
    inputProps: props,
    browserExecutable,
    concurrency: env.RENDER_CONCURRENCY ?? null,
    onProgress: ({ progress }) => onProgress?.(progress),
  });

  return {
    filePath,
    durationSec: composition.durationInFrames / composition.fps,
    cleanup: () => rm(dir, { recursive: true, force: true }),
  };
}
