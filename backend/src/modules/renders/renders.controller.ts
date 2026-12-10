import type { Request, Response } from "express";
import { ok } from "../../shared/response";
import { requireAuth } from "../../middleware/authenticate";
import * as service from "./renders.service";

export const start = async (req: Request, res: Response) => ok(res, await service.start(requireAuth(req).orgId, String(req.params.id)), 202);
export const list = async (req: Request, res: Response) => ok(res, await service.list(requireAuth(req).orgId, String(req.params.id)));
export const get = async (req: Request, res: Response) => ok(res, await service.get(requireAuth(req).orgId, String(req.params.renderId)));
export const preview = async (req: Request, res: Response) =>
  ok(res, await service.previewContext(requireAuth(req).orgId, String(req.params.id)));
