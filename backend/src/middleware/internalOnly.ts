import { timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env";
import { AppError } from "../lib/errors";

/** Service-to-service routes (render callbacks, MCP). Requires `x-internal-key`. */
export function internalOnly(req: Request, _res: Response, next: NextFunction) {
  const key = req.header("x-internal-key") ?? "";
  const a = Buffer.from(key);
  const b = Buffer.from(env.INTERNAL_API_KEY);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return next(AppError.forbidden());
  next();
}
