import { server } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";
import { handleReminder } from "@/lib/reminder-server";
export async function POST(req: Request) {
  const fail = () => Response.json({ error: "Unavailable" }, { status: 403 });
  try {
    const origin = process.env.REMINDER_ORIGIN;
    const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (
      !origin ||
      !secret ||
      req.headers.get("origin") !== origin ||
      !req.headers.get("content-type")?.startsWith("application/json") ||
      Number(req.headers.get("content-length")) > 2048
    )
      return fail();
    const db = await server();
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user) return fail();
    const privileged = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      secret,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const result = await handleReminder(
      await req.json(),
      user.id,
      {
        origin,
        secret,
        from: process.env.REMINDER_FROM || "",
        key:
          process.env.REMINDER_ENABLED === "true"
            ? process.env.RESEND_API_KEY || ""
            : "",
      },
      async (id, claim) => {
        const { data } = await db
          .from("enrollments")
          .select("id,courses!inner(faculty_id)")
          .eq("id", id)
          .eq("courses.faculty_id", user.id)
          .maybeSingle();
        if (!data) return null;
        const res = await privileged
          .rpc("reminder_target", {
            actor_id: user.id,
            enrollment_key: id,
            expected_address: claim?.address ?? null,
            expected_rate: claim?.rate ?? null,
          })
          .maybeSingle();
        if (res.error) throw Error();
        return res.data as { address: string; rate: number } | null;
      },
    );
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return fail();
  }
}
