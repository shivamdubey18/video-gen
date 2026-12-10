import type { Request, Response } from "express";
import { created, ok } from "../../shared/response";
import { requireAuth } from "../../middleware/authenticate";
import * as service from "./auth.service";

export const register = async (req: Request, res: Response) => created(res, await service.register(req.body));
export const login = async (req: Request, res: Response) => ok(res, await service.login(req.body));
export const me = async (req: Request, res: Response) => ok(res, await service.me(requireAuth(req).sub));
