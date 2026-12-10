import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env";
import { LOCAL_STORAGE_DIR } from "./infrastructure/storage";
import { errorHandler } from "./middleware/errorHandler";
import { notFound } from "./middleware/notFound";
import { authRouter } from "./modules/auth/auth.route";
import { orgsRouter } from "./modules/orgs/orgs.route";
import { projectsRouter } from "./modules/projects/projects.route";
import { assetsRouter } from "./modules/assets/assets.route";
import { templatesRouter } from "./modules/templates/templates.route";
import { videosRouter } from "./modules/videos/videos.route";
import { scriptsRouter } from "./modules/scripts/scripts.route";
import { rendersRouter, videoPreviewRouter, videoRendersRouter } from "./modules/renders/renders.route";
import { creditsRouter } from "./modules/credits/credits.route";
import { musicRouter } from "./modules/music/music.route";
import { internalRouter } from "./routes/internal";
import "./types";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(cors({ origin: env.CORS_ORIGIN.split(","), credentials: true }));
  app.use(express.json({ limit: "1mb" }));

  app.get("/health", (_req, res) => res.json({ ok: true }));
  if (env.STORAGE_DRIVER === "local") app.use("/files", express.static(LOCAL_STORAGE_DIR, { maxAge: "1h" }));

  const api = express.Router();
  api.use("/auth", authRouter);
  api.use("/orgs", orgsRouter);
  api.use("/projects/:projectId/assets", assetsRouter);
  api.use("/projects", projectsRouter);
  api.use("/templates", templatesRouter);
  api.use("/videos/:id/script", scriptsRouter);
  api.use("/videos/:id/renders", videoRendersRouter);
  api.use("/videos/:id/preview", videoPreviewRouter);
  api.use("/videos", videosRouter);
  api.use("/renders", rendersRouter);
  api.use("/credits", creditsRouter);
  api.use("/music", musicRouter);
  app.use("/api/v1", api);
  app.use("/internal", internalRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
