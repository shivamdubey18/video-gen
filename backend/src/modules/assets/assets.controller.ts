import type { Request, Response } from "express";
import { created, ok } from "../../shared/response";
import { requireAuth } from "../../middleware/authenticate";
import { AppError } from "../../lib/errors";
import { UploadFields } from "./assets.validation";
import * as service from "./assets.service";

const p = (req: Request) => ({ projectId: String(req.params.projectId), assetId: String(req.params.assetId) });

export const upload = async (req: Request, res: Response) => {
  const fields = UploadFields.safeParse(req.body ?? {});
  if (!fields.success) throw AppError.badRequest("Invalid upload fields");
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  created(res, await service.upload(requireAuth(req).orgId, p(req).projectId, files, fields.data));
};
export const list = async (req: Request, res: Response) => ok(res, await service.list(requireAuth(req).orgId, p(req).projectId));
export const update = async (req: Request, res: Response) =>
  ok(res, await service.update(requireAuth(req).orgId, p(req).projectId, p(req).assetId, req.body));
export const retranscribe = async (req: Request, res: Response) =>
  ok(res, await service.retranscribe(requireAuth(req).orgId, p(req).projectId, p(req).assetId, req.body?.language));
export const remove = async (req: Request, res: Response) => {
  await service.remove(requireAuth(req).orgId, p(req).projectId, p(req).assetId);
  res.status(204).end();
};
