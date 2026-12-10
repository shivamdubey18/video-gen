import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { AppError } from "../lib/errors";
import { Prisma } from "../infrastructure/db/prisma";

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ success: false, error: { code: err.code, message: err.message, details: err.details } });
  }
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ success: false, error: { code: "UPLOAD_ERROR", message: err.message } });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") return res.status(409).json({ success: false, error: { code: "CONFLICT", message: "Already exists" } });
    if (err.code === "P2025") return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Not found" } });
  }
  console.error(err);
  res.status(500).json({ success: false, error: { code: "INTERNAL", message: "Something went wrong" } });
}
