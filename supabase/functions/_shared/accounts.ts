import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import { command, forms, password } from "./validators.ts";
export async function account(
  db: SupabaseClient,
  privileged: SupabaseClient,
  cmd: z.infer<typeof command>,
) {
  const { table, id, data, remove } = cmd;
  const fail = (error: string, status = 400) =>
    Response.json({ error }, { status });
  const ok = () => Response.json({ success: true });
  if ((table !== "students" && table !== "faculty") || !!remove !== !!id)
    return fail("Invalid account request");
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
