import { server } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const ok =
    code && !(await (await server()).auth.exchangeCodeForSession(code)).error;
  return NextResponse.redirect(
    new URL(ok ? "/reset-password" : "/forgot-password?expired=1", req.url),
  );
}
