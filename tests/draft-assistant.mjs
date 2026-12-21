import test from "node:test";
import assert from "node:assert/strict";
import {
  attendanceDraft,
  cleanDraft,
  draftPrompt,
  reviewedCandidate,
} from "../src/lib/draft-assistant.ts";

const wording =
  "Please attend upcoming classes and contact your faculty member if you need support.";

test("attendance facts come from the portal, never invented by the model", () => {
  assert.equal(
    attendanceDraft({ percent: 72, course: "Data Structures" }, wording),
    "Your recorded attendance for Data Structures is 72%. The attendance threshold is 75%.\n\n" +
      wording,
  );
  assert.throws(() =>
    attendanceDraft({ percent: 75, course: "Data Structures" }, wording),
  );
  assert.throws(() => attendanceDraft({ percent: 70.25, course: "" }, wording));
});
test("only purpose and tone reach the model prompt", () => {
  const messages = draftPrompt({
    kind: "attendance",
    tone: "formal",
    percent: 72,
    course: "Data Structures",
    email: "jane@example.com",
    title: "private notice",
  });
  const prompt = JSON.stringify(messages);
  assert.notEqual(
    draftPrompt({ kind: "attendance", tone: "friendly" }),
    JSON.parse(prompt),
  );
  assert.doesNotMatch(prompt, /72|Data Structures|jane@example|private notice/);
  assert.match(
    JSON.stringify(draftPrompt({ kind: "announcement", tone: "friendly" })),
    /read this announcement/,
  );
});
test("reject unverified numbers, placeholders, markup, and incomplete sentences", () => {
  for (const input of [
    "You have 81% attendance and should improve.",
    "You have ８１% attendance and should improve.",
    "Dear [Student], please attend class.",
    "<script>doSomething()</script>",
    "You must attend the next lecture",
    "You may be suspended if you miss class.",
  ]) {
    assert.throws(() => cleanDraft(input));
  }
  assert.equal(cleanDraft("  " + wording + "  "), wording);
});

test("only a complete and relevant opening sentence becomes a draft", () => {
  const text =
    "Attend your upcoming classes and ask your teacher for assistance if needed.";
  assert.equal(reviewedCandidate("attendance", text + "ts.ts.ts."), text);
  assert.throws(() =>
    reviewedCandidate("attendance", "Please check the cafeteria menu."),
  );
  assert.throws(() =>
    reviewedCandidate(
      "announcement",
      "Read the notice on December 19 and ask for help.",
    ),
  );
});

test("report wording invites review without generating findings", () => {
  const phrase =
    "Please review the attendance report and discuss any discrepancies with your team.";
  assert.equal(reviewedCandidate("report", phrase), phrase);
  for (const bad of [
    "Please review attendance at 90%.",
    "Review attendance for two students.",
    "Review attendance because it declined.",
    "Please review attendance for Alex.",
  ])
    assert.throws(() => reviewedCandidate("report", bad));
  for (const tone of ["friendly", "formal"])
    assert.equal(
      draftPrompt({ kind: "report", tone, records: ["Alex"], percent: 77 }),
      draftPrompt({ kind: "report", tone }),
    );
});

test("accept both review requests produced by the pinned model", () => {
  for (const text of [
    "Please review the attendance report and inquire about any issues with your team.",
    "Please examine the attendance report and inquire about any discrepancies with your team.",
  ]) assert.equal(reviewedCandidate("report", text), text);
});
