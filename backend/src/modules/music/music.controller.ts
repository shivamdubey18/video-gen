import type { Request, Response } from "express";
import { created, ok } from "../../shared/response";
import { requireAuth } from "../../middleware/authenticate";
import { AppError } from "../../lib/errors";
import { UploadMusicBody } from "./music.validation";
import * as service from "./music.service";

export const list = async (req: Request, res: Response) =>
  ok(res, await service.list(requireAuth(req).orgId, res.locals.query?.mood));

export const upload = async (req: Request, res: Response) => {
  if (!req.file) throw AppError.badRequest("Attach an audio file as `file`");
  // Multipart fields arrive after multer runs, so validate them here.
  const parsed = UploadMusicBody.safeParse(req.body);
  if (!parsed.success) throw AppError.badRequest(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  return created(res, await service.upload(requireAuth(req).orgId, req.file, parsed.data));
};

export const update = async (req: Request, res: Response) =>
  ok(res, await service.update(requireAuth(req).orgId, String(req.params.trackId), req.body));

export const remove = async (req: Request, res: Response) => {
  await service.remove(requireAuth(req).orgId, String(req.params.trackId));
  res.status(204).end();
};
