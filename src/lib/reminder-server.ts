import { createHmac, randomUUID } from "node:crypto";
import { z } from "zod";
import { message } from "./reminder.ts";
const base = { enrollment: z.uuid(), choice: z.int().min(0).max(2) };
const request = z.discriminatedUnion("action", [
  z.strictObject({ ...base, action: z.literal("preview") }),
  z.strictObject({
    ...base,
    action: z.literal("send"),
    approved: z.literal(true),
    expires: z.int(),
    proof: z.string().length(64),
  }),
]);
type Target = { address: string; rate: number };
export async function handleReminder(
  raw: unknown,
  actor: string,
  config: { origin: string; secret: string; from: string; key: string },
  lookup: (id: string, claim?: Target) => Promise<Target | null>,
  transport: typeof fetch = fetch,
) {
  const input = request.parse(raw);
  const { origin, secret, from, key } = config;
  if (
    !secret ||
    !origin.startsWith("https://") ||
    new URL(origin).origin !== origin
  )
    throw Error();
  const target = await lookup(input.enrollment);
  if (
    !target ||
    !z.email().safeParse(target.address).success ||
    !Number.isInteger(target.rate) ||
    target.rate < 0 ||
    target.rate >= 75
  )
    throw Error();
  const mail = message(input.choice, origin);
  const enabled = !!key && z.email().safeParse(from).success;
  const expires =
    input.action === "preview" ? Date.now() + 300000 : input.expires;
  const proof = createHmac("sha256", secret)
    .update(
      JSON.stringify([
        actor,
        input.enrollment,
        target.address,
        target.rate,
        mail,
        from,
        expires,
      ]),
    )
    .digest("hex");
  if (input.action === "preview")
    return {
      ...mail,
      to: target.address,
      rate: target.rate,
      enabled,
      proof,
      expires,
    };
  if (!enabled || expires <= Date.now() || proof !== input.proof) throw Error();
  if (!(await lookup(input.enrollment, target))) return { status: "blocked" };
  // A committed claim survives timeouts, crashes and provider rejection.
  try {
    const response = await transport("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        "Idempotency-Key": randomUUID(),
      },
      body: JSON.stringify({ from, to: [target.address], ...mail }),
    });
    if (response.ok && z.uuid().safeParse((await response.json()).id).success)
      return { status: "accepted" };
  } catch {}
  return { status: "unknown" };
}
