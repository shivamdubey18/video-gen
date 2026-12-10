import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { validate } from "../../middleware/validate";
import { RenderParams, VideoParams } from "./renders.validation";
import * as controller from "./renders.controller";

/** Mounted at /videos/:id/renders */
export const videoRendersRouter = Router({ mergeParams: true });
videoRendersRouter.use(authenticate);
videoRendersRouter.get("/", validate({ params: VideoParams }), controller.list);
videoRendersRouter.post("/", validate({ params: VideoParams }), controller.start);

/** Mounted at /renders */
export const rendersRouter = Router();
rendersRouter.use(authenticate);
rendersRouter.get("/:renderId", validate({ params: RenderParams }), controller.get);

/** Mounted at /videos/:id/preview */
export const videoPreviewRouter = Router({ mergeParams: true });
videoPreviewRouter.use(authenticate);
videoPreviewRouter.get("/", validate({ params: VideoParams }), controller.preview);
