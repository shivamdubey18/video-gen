import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { validate } from "../../middleware/validate";
import { RegenerateBody, UpdateScriptBody, VideoParams } from "./scripts.validation";
import * as controller from "./scripts.controller";

/** Mounted at /videos/:id/script */
export const scriptsRouter = Router({ mergeParams: true });
scriptsRouter.use(authenticate);
scriptsRouter.get("/", validate({ params: VideoParams }), controller.getLatest);
scriptsRouter.put("/", validate({ params: VideoParams, body: UpdateScriptBody }), controller.update);
scriptsRouter.get("/versions", validate({ params: VideoParams }), controller.listVersions);
scriptsRouter.post("/regenerate", validate({ params: VideoParams, body: RegenerateBody }), controller.regenerate);
