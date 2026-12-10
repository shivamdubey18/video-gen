import type { Request, Response } from "express";
import { ok } from "../../shared/response";
import { requireAuth } from "../../middleware/authenticate";
import { assertVideoInOrg } from "../videos/videos.service";
import * as service from "./scripts.service";

const vid = (req: Request) => String(req.params.id);

export const getLatest = async (req: Request, res: Response) => {
  await assertVideoInOrg(requireAuth(req).orgId, vid(req));
  ok(res, await service.latest(vid(req)));
};
export const listVersions = async (req: Request, res: Response) => ok(res, await service.listVersions(requireAuth(req).orgId, vid(req)));
export const update = async (req: Request, res: Response) => ok(res, await service.updateByUser(requireAuth(req).orgId, vid(req), req.body));
export const regenerate = async (req: Request, res: Response) =>
  ok(res, await service.regenerate(requireAuth(req).orgId, vid(req), req.body ?? {}), 202);
