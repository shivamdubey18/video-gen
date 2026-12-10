import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "src/jobs/worker.ts"],
  format: ["cjs"],
  target: "node22",
  outDir: "dist",
  clean: true,
  // Shared zod schema lives in the renderer workspace as TS source; inline it.
  noExternal: ["@propreel/renderer"],
});
