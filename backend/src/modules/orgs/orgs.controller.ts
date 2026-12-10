import type { Request, Response } from "express";
import { ok } from "../../shared/response";
import { requireAuth } from "../../middleware/authenticate";
import { AppError } from "../../lib/errors";
import * as service from "./orgs.service";

export const getMine = async (req: Request, res: Response) => ok(res, await service.getOrg(requireAuth(req).orgId));

export const updateMine = async (req: Request, res: Response) => {
  const auth = requireAuth(req);
  if (auth.role !== "OWNER") throw AppError.forbidden("Only owners can update the org");
  ok(res, await service.updateOrg(auth.orgId, req.body.name));
};

export const updateBrandKit = async (req: Request, res: Response) =>
  ok(res, await service.updateBrandKit(requireAuth(req).orgId, req.body));
