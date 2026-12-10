import type { Request, Response } from "express";
import { ok } from "../../shared/response";
import * as service from "./templates.service";

export const list = async (_req: Request, res: Response) => ok(res, await service.list());
export const get = async (req: Request, res: Response) => ok(res, await service.get(String(req.params.id)));
