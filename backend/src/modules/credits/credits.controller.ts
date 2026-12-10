import type { Request, Response } from "express";
import { requireAuth } from "../../middleware/authenticate";
import * as service from "./credits.service";

export const summary = async (req: Request, res: Response) => {
  const page = res.locals.query;
  const { balance, ledger, total } = await service.summary(requireAuth(req).orgId, page);
  res.json({ success: true, data: { balance, ledger }, meta: { ...page, total } });
};
