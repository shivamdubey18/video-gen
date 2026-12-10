/**
 * Renders still frames of templates for quick visual checks.
 * Usage (from renderer/): node scripts/stills.mjs <props.json> <outDir> <Comp:frame,frame> [Comp:frame ...]
 * Set BROWSER_EXECUTABLE to use a specific Chrome Headless Shell.
 */
import { readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const [propsFile, outDir, ...specs] = process.argv.slice(2);
const inputProps = JSON.parse(readFileSync(propsFile, "utf8"));
mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const browserExecutable = process.env.BROWSER_EXECUTABLE || null;

for (const spec of specs) {
  const [id, frames] = spec.split(":");
  for (const ratio of (process.env.RATIOS || inputProps.ratio).split(",")) {
    const props = { ...inputProps, ratio };
    const composition = await selectComposition({ serveUrl, id, inputProps: props, browserExecutable });
    for (const frame of frames.split(",").map(Number)) {
      const output = path.join(outDir, `${id}-${ratio.replace(":", "x")}-${frame}.jpg`);
      await renderStill({ serveUrl, composition, inputProps: props, frame, output, imageFormat: "jpeg", scale: 0.4, browserExecutable });
      console.log(output);
    }
  }
}
