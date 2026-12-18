import { server } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";
import { batches, forms, contact, command, password } from "@/lib/validators";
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
      if (!process.env.SUPABASE_SERVICE_ROLE_KEY)
        return fail(
          "Account creation and deletion require the Supabase server key.",
          503,
        );
      const privileged = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        { auth: { persistSession: false, autoRefreshToken: false } },
      );
      const admin = privileged.auth.admin;
      if (id)
        await db.from(table).select("id").eq("id", id).single().throwOnError();
      if (remove) {
        for (const bucket of ["avatars", "documents"]) {
          const store = privileged.storage.from(bucket);
          while (true) {
            const { data: files, error } = await store.list(id!, {
              limit: 100,
            });
            if (error) return fail(error.message);
            if (!files.length) break;
            if (files.some((file) => !file.id))
              return fail("Remove nested folders from Storage first");
            const result = await store.remove(
              files.map((file) => id + "/" + file.name),
            );
            if (result.error) return fail(result.error.message);
          }
        }
        const { error } = await admin.deleteUser(id!);
        if (error) return fail(error.message);
        return ok();
      }
      const person = forms[table].parse(data);
      let uid = id;
      if (!uid) {
        const res = await admin.createUser({
          email: person.email,
          password: password.parse(cmd.password),
          email_confirm: true,
        });
        if (res.error) return fail(res.error.message);
        uid = res.data.user.id;
      }
      const { error } = await db.rpc("save_person", {
        uid,
        kind: table,
        data: person,
      });
      if (error) {
        if (!id) await admin.deleteUser(uid);
        return fail(error.message);
      }
      return ok();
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
