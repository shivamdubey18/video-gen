import type { NextFunction, Request, Response } from "express";
import { verifyAccessToken } from "../lib/jwt";
import { AppError } from "../lib/errors";

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return next(AppError.unauthorized());
  try {
    req.auth = verifyAccessToken(header.slice(7));
    next();
  } catch {
    next(AppError.unauthorized("Invalid or expired token"));
  }
}

/** Use after `authenticate` in controllers to get typed claims. */
export function requireAuth(req: Request) {
  if (!req.auth) throw AppError.unauthorized();
  return req.auth;
}
