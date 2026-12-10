import "server-only";
import { cookies } from "next/headers";

export const TOKEN_COOKIE = "pr_token";
export const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";

export async function getToken() {
  return (await cookies()).get(TOKEN_COOKIE)?.value;
}

export async function setToken(token: string) {
  (await cookies()).set(TOKEN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearToken() {
  (await cookies()).delete(TOKEN_COOKIE);
}
