import { NextResponse } from "next/server";
import { BACKEND_URL, setToken } from "@/lib/api/auth";

export async function POST(req: Request) {
  const res = await fetch(`${BACKEND_URL}/api/v1/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: await req.text(),
  });
  const body = await res.json();
  if (res.ok && body.data?.token) await setToken(body.data.token);
  return NextResponse.json(res.ok ? { success: true, data: { user: body.data.user } } : body, { status: res.status });
}
