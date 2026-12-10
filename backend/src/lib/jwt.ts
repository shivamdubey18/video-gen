import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env";

export type AuthClaims = { sub: string; orgId: string; role: "OWNER" | "MEMBER" };

export function signAccessToken(claims: AuthClaims): string {
  return jwt.sign(claims, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"] });
}

export function verifyAccessToken(token: string): AuthClaims {
  const decoded = jwt.verify(token, env.JWT_SECRET);
  if (typeof decoded === "string") throw new Error("Invalid token payload");
  return { sub: String(decoded.sub), orgId: String(decoded.orgId), role: decoded.role };
}
