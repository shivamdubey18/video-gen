import { Router } from "express";
import multer from "multer";
import { authenticate } from "../../middleware/authenticate";
import { validate } from "../../middleware/validate";
import { AppError } from "../../lib/errors";
import { ALLOWED_AUDIO, MAX_MUSIC_BYTES } from "./music.service";
import { MusicParams, MusicQuery, UpdateMusicBody } from "./music.validation";
import * as controller from "./music.controller";

const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_MUSIC_BYTES, files: 1 },
  fileFilter: (_req, file, cb) =>
    ALLOWED_AUDIO.test(file.mimetype) ? cb(null, true) : cb(AppError.badRequest(`Unsupported audio type ${file.mimetype}`)),
});

export const musicRouter = Router();
musicRouter.use(authenticate);
musicRouter.get("/", validate({ query: MusicQuery }), controller.list);
musicRouter.post("/", uploader.single("file"), controller.upload);
musicRouter.patch("/:trackId", validate({ params: MusicParams, body: UpdateMusicBody }), controller.update);
musicRouter.delete("/:trackId", validate({ params: MusicParams }), controller.remove);
