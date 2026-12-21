import { Sparkles, ArrowLeft } from "lucide-react";
import { attendance } from "@/lib/data";
import type { Row } from "@/types";
import DraftAssistant from "./DraftAssistant";

export function ModeSwitch({
  ai,
  change,
}: {
  ai: boolean;
  change?: () => void;
}) {
  const content = ai ? (
    <>
      <ArrowLeft size={18} />
      Back to original
    </>
  ) : (
    <>
      <Sparkles size={18} />
      Generative-AI
    </>
  );
  return change ? (
    <button className="mode-switch" onClick={change}>
      {content}
    </button>
  ) : (
    <a className="mode-switch" href={ai ? "?" : "?mode=genai"}>
      {content}
    </a>
  );
}
export function ModeBadge() {
  return (
    <strong className="rounded-full bg-violet-700 text-white text-sm px-3 py-1">
      With GenAI
    </strong>
  );
}
export function ReportDraft({ records }: { records: Row[] }) {
  if (
    !records.length ||
    records.some((row) => !["present", "late", "absent"].includes(row.status))
  )
    return <p>Valid saved attendance is required for a summary.</p>;
  const absent = records.filter((row) => row.status === "absent").length;
  const late = records.filter((row) => row.status === "late").length;
  const summary = `Overall attendance was ${attendance(records)}% across ${records.length} saved entries (${records.length - absent - late} present, ${late} late, ${absent} absent). Late counts as attended.`;
  return <DraftAssistant key={summary} kind="report" summary={summary} />;
}
