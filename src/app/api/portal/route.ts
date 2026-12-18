import { account } from "../../../../supabase/functions/_shared/accounts";
import { server } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";
import { batches, forms, contact, command } from "@/lib/validators";
import { ZodError } from "zod";
const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
export async function POST(req: Request) {
  if (
    req.headers.get("content-type") !== "application/json" ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("Forbidden", 403);
  const db = await server();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return fail("Session expired", 401);
  const { data: me } = await db
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (!me) return fail("Forbidden", 403);
  try {
    const cmd = command.parse(await req.json()),
      { table, id, data, remove } = cmd;
    if (new URL(req.url).searchParams.get("table") !== table)
      return fail("Invalid resource");
    const ok = () => Response.json({ success: true });
    if (table === "contact" && me.role === "student") {
      const c = contact.parse(data);
      await db
        .rpc("edit_contact", { p: c.phone, a: c.address, v: c.avatar_url })
        .throwOnError();
      return ok();
    }
    if (
      table === "contact" ||
      me.role === "student" ||
      (me.role === "faculty" &&
        !["attendance", "grades", "announcements"].includes(table))
    )
      return fail("Forbidden", 403);
    if (table === "grades" || table === "attendance") {
      const rows = batches[table].parse(data).map((r) => ({
        ...r,
        [table === "grades" ? "updated_by" : "marked_by"]: user.id,
      }));
      await db
        .from(table)
        .upsert(rows, {
          onConflict:
            table === "grades" ? "enrollment_id" : "enrollment_id,date",
        })
        .throwOnError();
      return ok();
    }
    if (remove && !id) return fail("Missing record");
    if (table === "students" || table === "faculty") {
      if (id && !remove) {
        const person = forms[table].parse(data);
        await db.from(table).select("id").eq("id", id).single().throwOnError();
        await db
          .rpc("save_person", { uid: id, kind: table, data: person })
          .throwOnError();
        return ok();
      }
      if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
        const { data: session } = await db.auth.getSession();
        if (!session.session) return fail("Session expired", 401);
        const response = await fetch(
          process.env.NEXT_PUBLIC_SUPABASE_URL +
            "/functions/v1/portal-accounts",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
              Authorization: "Bearer " + session.session.access_token,
            },
            body: JSON.stringify(cmd),
            redirect: "error",
          },
        );
        if (!response.ok)
          return fail(
            (await response.json()).error || "Account service unavailable",
            response.status,
          );
        return ok();
      }
      const privileged = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        { auth: { persistSession: false, autoRefreshToken: false } },
      );
      return account(db, privileged, cmd);
    }
    if (remove) {
      await db
        .from(table)
        .delete()
        .eq("id", id!)
        .select("id")
        .single()
        .throwOnError();
      return ok();
    }
    const row: Record<string, unknown> = forms[table].parse(data);
    if (table === "announcements") {
      if (!id) row.created_by = user.id;
      if (
        me.role === "faculty" &&
        (!row.course_id || row.department_id || row.target_role !== "student")
      )
        return fail("Choose an assigned course");
    }
    if (table === "fees")
      row.paid_at = row.status === "paid" ? new Date().toISOString() : null;
    await (
      id ? db.from(table).update(row).eq("id", id) : db.from(table).insert(row)
    )
      .select("id")
      .single()
      .throwOnError();
    return ok();
  } catch (e) {
    return fail(
      e instanceof ZodError
        ? e.issues.map((i) => i.path.join(".") + " " + i.message).join(", ")
        : e instanceof Error
          ? e.message
          : "Unable to save record",
    );
  }
}
