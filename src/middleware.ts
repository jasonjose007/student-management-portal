import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname,
    section = path.split("/")[1];
  const go = (url: string) => NextResponse.redirect(new URL(url, req.url));
  // The standalone comparison page uses only synthetic data and has no write path.
  if (
    path === "/genai-demo" ||
    ["login", "forgot-password", "auth"].includes(section)
  )
    return NextResponse.next();
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
    return go("/login");
  let res = NextResponse.next({ request: req });
  const db = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (items) => {
          items.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          items.forEach(({ name, value, options }) =>
            res.cookies.set(name, value, options),
          );
        },
      },
    },
  );
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user)
    return section === "api"
      ? NextResponse.json({ error: "Please sign in again" }, { status: 401 })
      : go("/login");
  if (section === "reset-password") return res;
  const { data } = await db
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  const resource = req.nextUrl.searchParams.get("table") || "";
  if (
    !data ||
    (["admin", "faculty", "student"].includes(section) &&
      section !== data.role) ||
    (section === "api" &&
      (req.method !== "POST" ||
        (data.role === "student" && resource !== "contact") ||
        (data.role === "faculty" &&
          path !== "/api/reminder" &&
          !["attendance", "grades", "announcements"].includes(resource))))
  )
    return section === "api"
      ? NextResponse.json({ error: "Forbidden" }, { status: 403 })
      : new NextResponse(
          '<body style="background:#101322;color:white;font:18px system-ui;text-align:center;padding:20vh"><h1>403 · Access denied</h1><p>Your account cannot access this page.</p><a style="color:#b7adff" href="/login">Return to sign in</a>',
          {
            status: 403,
            headers: { "content-type": "text/html; charset=utf-8" },
          },
        );
  if (path === "/") {
    const redirect = go("/" + data.role);
    res.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
