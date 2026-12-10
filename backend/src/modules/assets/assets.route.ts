import { Router } from "express";
import multer from "multer";
import { authenticate } from "../../middleware/authenticate";
import { validate } from "../../middleware/validate";
import { AppError } from "../../lib/errors";
import { ALLOWED_MIME } from "./assets.service";
import { AssetParams, ProjectParams, TranscribeBody, UpdateAssetBody } from "./assets.validation";
import * as controller from "./assets.controller";

const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024, files: 20 },
  fileFilter: (_req, file, cb) =>
    ALLOWED_MIME.test(file.mimetype) ? cb(null, true) : cb(AppError.badRequest(`Unsupported file type ${file.mimetype}`)),
});

/** Mounted at /projects/:projectId/assets */
export const assetsRouter = Router({ mergeParams: true });
assetsRouter.use(authenticate);
assetsRouter.get("/", validate({ params: ProjectParams }), controller.list);
assetsRouter.post("/", validate({ params: ProjectParams }), uploader.array("files", 20), controller.upload);
assetsRouter.patch("/:assetId", validate({ params: AssetParams, body: UpdateAssetBody }), controller.update);
assetsRouter.post("/:assetId/transcribe", validate({ params: AssetParams, body: TranscribeBody }), controller.retranscribe);
assetsRouter.delete("/:assetId", validate({ params: AssetParams }), controller.remove);
