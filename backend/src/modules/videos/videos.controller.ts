import type { Request, Response } from "express";
import { created, ok, paginated } from "../../shared/response";
import { requireAuth } from "../../middleware/authenticate";
import * as service from "./videos.service";

export const create = async (req: Request, res: Response) => created(res, await service.create(requireAuth(req).orgId, req.body));
export const list = async (req: Request, res: Response) => {
  const q = res.locals.query;
  const { items, total } = await service.list(requireAuth(req).orgId, q);
  paginated(res, items, { page: q.page, pageSize: q.pageSize, total });
};
export const get = async (req: Request, res: Response) => ok(res, await service.get(requireAuth(req).orgId, String(req.params.id)));
export const remove = async (req: Request, res: Response) => {
  await service.remove(requireAuth(req).orgId, String(req.params.id));
  res.status(204).end();
};
export const update = async (req: Request, res: Response) => ok(res, await service.update(requireAuth(req).orgId, String(req.params.id), req.body));
