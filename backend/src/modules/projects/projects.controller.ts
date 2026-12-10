import type { Request, Response } from "express";
import { created, ok, paginated } from "../../shared/response";
import { requireAuth } from "../../middleware/authenticate";
import * as service from "./projects.service";

const id = (req: Request) => String(req.params.id);

export const list = async (req: Request, res: Response) => {
  const page = res.locals.query;
  const { items, total } = await service.list(requireAuth(req).orgId, page);
  paginated(res, items, { ...page, total });
};
export const get = async (req: Request, res: Response) => ok(res, await service.get(requireAuth(req).orgId, id(req)));
export const create = async (req: Request, res: Response) => created(res, await service.create(requireAuth(req).orgId, req.body));
export const update = async (req: Request, res: Response) => ok(res, await service.update(requireAuth(req).orgId, id(req), req.body));
export const remove = async (req: Request, res: Response) => {
  await service.remove(requireAuth(req).orgId, id(req));
  res.status(204).end();
};
