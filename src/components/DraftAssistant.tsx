"use client";

import ReminderEmail from "./ReminderEmail";
import { useEffect, useRef, useState } from "react";
import { attendanceDraft, draftPrompt, type Tone } from "@/lib/draft-assistant";

type Props =
  | { kind: "report"; summary: string }
  | {
      kind: "attendance";
      enrollment?: string;
      facts: { percent: number; course: string };
    }
  | { kind: "announcement"; apply: (draft: string) => void };

type DraftReply =
  | { type: "progress"; label: string }
  | { type: "result"; draft: string }
  | { type: "error"; message: string };

export default function DraftAssistant(props: Props) {
  const worker = useRef<Worker>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(null);
  const [tone, setTone] = useState<Tone>("friendly");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState(false);
  const working = !!status;

  function clearTimer() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }

  useEffect(
    () => () => {
      clearTimer();
      worker.current?.terminate();
    },
    [],
  );

  function stop() {
    clearTimer();
    worker.current?.terminate();
    worker.current = null;
    setStatus("");
  }

  function generate() {
    if (working) return;
    setDraft("");
    setError("");
    setCopied(false);
    setStatus("Starting the on-device model…");
    try {
      const active = (worker.current ??= new Worker(
        new URL("../lib/draft.worker.ts", import.meta.url),
        { type: "module" },
      ));
      active.onmessage = ({ data }: MessageEvent<DraftReply>) => {
        if (worker.current !== active) return;
        if (data.type === "progress") {
          setStatus(data.label);
          return;
        }
        clearTimer();
        setStatus("");
        if (data.type === "error") {
          setError(data.message);
          return;
        }
        try {
          setDraft(
            props.kind === "attendance"
              ? attendanceDraft(props.facts, data.draft)
              : data.draft,
          );
        } catch {
          setError("Could not make a draft from the saved attendance record.");
        }
      };
      active.onerror = () => {
        stop();
        setError(
          "This browser couldn’t start the model. You can still write the message manually.",
        );
      };
      // Never include records, form contents, credentials or recipient details.
      active.postMessage({ kind: props.kind, tone });
      timer.current = setTimeout(() => {
        stop();
        setError(
          "This took too long. Try again on a stable connection or write it manually.",
        );
      }, 180_000);
    } catch {
      stop();
      setError(
        "The on-device model could not start. You can still write the message manually.",
      );
    }
  }

  return (
    <section
      className="draft-assistant rounded-lg border border-current/20 p-4 stack"
      aria-label="GenAI drafting assistant"
    >
      <div>
        <h3 className="font-semibold">
          {props.kind === "report"
            ? "Attendance summary"
            : "GenAI draft assistant"}
        </h3>
        <p className="text-sm">
          Runs in this browser. First use downloads about 260 MB. Review every
          draft; AI never sends or saves it.
        </p>
      </div>
      <details>
        <summary className="cursor-pointer">
          View prompt · task and tone only
        </summary>
        <p>{draftPrompt({ kind: props.kind, tone })}</p>
        <p>No student records, figures or form text enter the model.</p>
      </details>
      {props.kind === "report" ? (
        <div>
          <strong>Verified figures</strong>
          <p>{props.summary}</p>
          <p>
            Generate a review request to accompany this summary. Check the
            figures against the chart and table before copying.
          </p>
        </div>
      ) : props.kind === "attendance" ? (
        <p className="text-sm">
          Saved attendance: <strong>{props.facts.percent}%</strong> · Threshold:
          75%. CampusFlow adds these figures, not the model.
        </p>
      ) : (
        <p className="text-sm">
          Generates a short note to add to your announcement. Enter the actual
          dates, locations, and instructions yourself.
        </p>
      )}
      <div className="tools">
        <label>
          Tone
          <select
            value={tone}
            onChange={(event) => {
              setDraft("");
              setTone(event.target.value as Tone);
            }}
            disabled={working}
          >
            <option value="friendly">Friendly</option>
            <option value="formal">Formal</option>
          </select>
        </label>
        <button
          type="button"
          className="primary"
          onClick={generate}
          disabled={working}
        >
          Generate AI draft
        </button>
        {working && (
          <button type="button" onClick={stop}>
            Cancel generation
          </button>
        )}
      </div>
      {status && <p role="status">{status}</p>}
      {error && <p role="alert">{error}</p>}
      {draft && (
        <>
          <label>
            Review and edit the draft
            <textarea
              rows={5}
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                setCopied(false);
              }}
            />
          </label>
          {props.kind === "announcement" ? (
            <button
              type="button"
              onClick={() => {
                props.apply(draft.trim());
                setDraft("");
              }}
              disabled={working || !draft.trim()}
            >
              Add reviewed text to announcement
            </button>
          ) : (
            <button
              type="button"
              disabled={working || !draft.trim()}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    props.kind === "report"
                      ? props.summary + "\n\n" + draft
                      : draft,
                  );
                  setCopied(true);
                } catch {
                  setError(
                    "Clipboard unavailable. Select and copy the draft text manually.",
                  );
                }
              }}
            >
              {copied
                ? "Copied"
                : props.kind === "report"
                  ? "Copy reviewed summary"
                  : "Copy reviewed reminder"}
            </button>
          )}
        </>
      )}
      {props.kind === "attendance" && !working && (
        <ReminderEmail
          key={draft}
          draft={draft}
          enrollment={props.enrollment}
          rate={props.facts.percent}
        />
      )}{" "}
    </section>
  );
}
