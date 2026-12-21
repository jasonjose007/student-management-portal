export type Tone = "friendly" | "formal";
export type DraftKind = "attendance" | "announcement" | "report";
export type DraftPrompt = { kind: DraftKind; tone: Tone };

export const MODEL_ID = "Xenova/LaMini-Flan-T5-248M";
export const MODEL_REVISION = "091769c59d551fed68a9b8baf4f70f7effa69a56";

export function draftPrompt({ kind, tone }: DraftPrompt) {
  if (kind === "report")
    return tone === "friendly"
      ? "Paraphrase: Please review the attendance report and ask your team about any differences."
      : "Paraphrase: Please examine the attendance report and discuss any discrepancies with your team.";
  const base =
    kind === "attendance"
      ? tone === "friendly"
        ? "Please attend your upcoming classes and ask your teacher for help if needed."
        : "Please attend your upcoming classes and contact your teacher if you need assistance."
      : tone === "friendly"
        ? "Please read this announcement and contact your teacher if you have any questions."
        : "Please read the notice and ask your teacher if you have questions.";
  return `Paraphrase: ${base}`;
}

export function cleanDraft(raw: string): string {
  const text = raw
    .trim()
    .replace(/^["“]+|["”]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (
    text.length < 20 ||
    text.length > 400 ||
    !/[.!?]$/.test(text) ||
    /[\p{N}%<>\[\]{}@]/u.test(text) ||
    /\b(?:https?|www\.|suspended|expelled|penalty|punishment|disciplinary)\b/i.test(
      text,
    )
  ) {
    throw new Error(
      "The model didn’t produce a usable draft. Try again or write it manually.",
    );
  }
  return text;
}

export function attendanceDraft(
  record: { percent: number; course: string },
  wording: string,
) {
  const { percent, course } = record;
  if (
    !Number.isInteger(percent) ||
    percent < 0 ||
    percent >= 75 ||
    !course.trim()
  ) {
    throw new Error("Choose a saved attendance record below 75%.");
  }
  return `Your recorded attendance for ${course} is ${percent}%. The attendance threshold is 75%.\n\n${cleanDraft(wording)}`;
}

export function reviewedCandidate(kind: DraftKind, raw: string) {
  // Keep the first complete sentence; the compact model sometimes continues after it.
  const first = raw.trim().match(/^[^.!?]+[.!?]/)?.[0] ?? "";
  const text = cleanDraft(first);
  if (kind === "report") {
    // A review request only. Never accept generated findings or quantities.
    const allowed = new Set(
      "please kindly review check examine look at over go through read the this your our attendance report records data figures and discuss address ask inquire contact talk to about with any differences discrepancies questions concerns issues inconsistencies you may have find see notice identify team members colleagues staff for clarification support help if needed in it".split(
        " ",
      ),
    );
    if (
      !/\battendance\b/i.test(text) ||
      !/\b(review|check|examine|read|look|go)\b/i.test(text) ||
      text
        .toLowerCase()
        .replace(/[,.!?]/g, "")
        .split(" ")
        .some((word) => !allowed.has(word))
    )
      throw Error("Unexpected report wording");
    return text;
  }
  const relevant =
    kind === "attendance"
      ? /\b(?:attend|attendance|classes?|lessons?)\b/i.test(text)
      : /\b(?:announcement|notice|instructions?)\b/i.test(text);
  if (
    !relevant ||
    !/\b(?:help|contact|questions?|assistance|support|ask|inquire)\b/i.test(
      text,
    )
  )
    throw new Error("The draft did not match the selected task.");
  return text;
}
