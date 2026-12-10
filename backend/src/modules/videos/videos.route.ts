import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { validate } from "../../middleware/validate";
import { CreateVideoBody, ListVideosQuery, UpdateVideoBody, VideoParams } from "./videos.validation";
import * as controller from "./videos.controller";

export const videosRouter = Router();
videosRouter.use(authenticate);
videosRouter.get("/", validate({ query: ListVideosQuery }), controller.list);
videosRouter.post("/", validate({ body: CreateVideoBody }), controller.create);
videosRouter.get("/:id", validate({ params: VideoParams }), controller.get);
videosRouter.patch("/:id", validate({ params: VideoParams, body: UpdateVideoBody }), controller.update);
videosRouter.delete("/:id", validate({ params: VideoParams }), controller.remove);
