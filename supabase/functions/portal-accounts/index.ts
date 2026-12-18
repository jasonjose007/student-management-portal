import { createClient } from "@supabase/supabase-js";
import { account } from "../_shared/accounts.ts";
import { command } from "../_shared/validators.ts";
Deno.serve(async (req) => {
  const fail = (error: string, status: number) =>
    Response.json({ error }, { status });
  if (req.method !== "POST") return fail("POST required", 405);
  const authorization = req.headers.get("authorization");
  if (!authorization?.startsWith("Bearer "))
    return fail("Sign in required", 401);
  const url = Deno.env.get("SUPABASE_URL")!;
  const auth = { persistSession: false, autoRefreshToken: false };
  const db = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    auth,
    global: { headers: { Authorization: authorization } },
  });
  const {
    data: { user },
    error,
  } = await db.auth.getUser(authorization.slice(7));
  if (error || !user) return fail("Invalid session", 401);
  const { data } = await db
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (data?.role !== "admin") return fail("Forbidden", 403);
  try {
    const cmd = command.parse(await req.json());
    return await account(
      db,
      createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth }),
      cmd,
    );
  } catch {
    return fail("Invalid account request", 400);
  }
});
