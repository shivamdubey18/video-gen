import { NextResponse } from "next/server";
import { clearToken } from "@/lib/api/auth";

export async function POST() {
  await clearToken();
  return NextResponse.json({ success: true, data: null });
}
