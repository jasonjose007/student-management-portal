import test from "node:test";
import assert from "node:assert/strict";
import { handleReminder } from "../src/lib/reminder-server.ts";
import { randomUUID } from "node:crypto";
test("preview is read-only, proof binds recipient, figures and wording, transport is private and one-shot", async () => {
  const enrollment = randomUUID(),
    actor = randomUUID();
  const mail = (name) => name + "@" + "example.invalid";
  const config = {
    origin: "https://campus.example.invalid",
    secret: randomUUID(),
    from: mail("sender"),
    key: randomUUID(),
  };
  let target = { address: mail("test"), rate: 72 },
    claims = 0,
    deliveries = 0;
  const lookup = async (id, claim) => (claim && claims++ ? null : target);
  const capture = async (url, options) => {
    deliveries++;
    const body = JSON.parse(options.body);
    assert.deepEqual(body.to, [mail("test")]);
    assert.doesNotMatch(body.subject + body.text, /72|75|Algorithms/);
    assert.ok(body.text.endsWith(config.origin + "/login"));
    return Response.json({ id: randomUUID() });
  };
  const run = (input, send = capture) =>
    handleReminder(input, actor, config, lookup, send);
  const base = { enrollment, choice: 1, action: "preview" };
  const { proof, expires } = await run(base);
  const approved = { ...base, action: "send", approved: true, proof, expires };
  for (const edit of [
    { approved: false },
    { to: mail("forged") },
    { rate: 1 },
    { choice: 2 },
    { body: "link" },
    { expires: 1 },
    { enrollment: randomUUID() },
  ])
    await assert.rejects(run({ ...approved, ...edit }));
  for (const bad of [
    null,
    { address: "", rate: 72 },
    { address: mail("other"), rate: 72 },
    { ...target, rate: 75 },
    { ...target, rate: 60 },
  ]) {
    const old = target;
    target = bad;
    await assert.rejects(run(approved));
    target = old;
  }
  config.key = "";
  await assert.rejects(run(approved));
  config.key = randomUUID();
  assert.equal(claims, 0);
  assert.equal(deliveries, 0);
  assert.deepEqual(
    (await Promise.all([run(approved), run(approved)]))
      .map((r) => r.status)
      .sort(),
    ["accepted", "blocked"],
  );
  assert.equal(deliveries, 1);
  claims = 0;
  assert.equal(
    (
      await run(approved, async () => {
        throw Error();
      })
    ).status,
    "unknown",
  );
  assert.equal((await run(approved)).status, "blocked");
  assert.equal(deliveries, 1);
});
