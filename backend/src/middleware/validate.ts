import type { NextFunction, Request, Response } from "express";
import { z, type ZodType } from "zod";
import { AppError } from "../lib/errors";

type Schemas = { body?: ZodType; query?: ZodType; params?: ZodType };

/**
 * Validates and replaces req.body / req.params. Parsed query is stored on res.locals.query
 * (Express 5 makes req.query read-only).
 */
export const validate = (schemas: Schemas) => (req: Request, res: Response, next: NextFunction) => {
  for (const key of ["body", "query", "params"] as const) {
    const schema = schemas[key];
    if (!schema) continue;
    const result = schema.safeParse(req[key] ?? {});
    if (!result.success) {
      return next(AppError.badRequest(`Invalid ${key}`, z.flattenError(result.error)));
    }
    if (key === "query") res.locals.query = result.data;
    else (req as unknown as Record<string, unknown>)[key] = result.data;
  }
  next();
};
