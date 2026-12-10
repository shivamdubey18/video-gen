export class AppError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code = "ERROR",
    public readonly details?: unknown,
  ) {
    super(message);
  }
  static badRequest(msg: string, details?: unknown) { return new AppError(400, msg, "BAD_REQUEST", details); }
  static unauthorized(msg = "Unauthorized") { return new AppError(401, msg, "UNAUTHORIZED"); }
  static forbidden(msg = "Forbidden") { return new AppError(403, msg, "FORBIDDEN"); }
  static notFound(what = "Resource") { return new AppError(404, `${what} not found`, "NOT_FOUND"); }
  static conflict(msg: string) { return new AppError(409, msg, "CONFLICT"); }
  static paymentRequired(msg = "Not enough credits") { return new AppError(402, msg, "INSUFFICIENT_CREDITS"); }
}
