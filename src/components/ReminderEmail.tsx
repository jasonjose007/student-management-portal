import { useRef, useState } from "react";
import { choices, message } from "@/lib/reminder";
type Preview = {
  to: string;
  subject: string;
  text: string;
  rate: number;
  enabled: boolean;
  proof?: string;
  expires?: number;
};
export default function ReminderEmail({
  enrollment,
  rate,
  draft,
}: {
  enrollment?: string;
  rate: number;
  draft: string;
}) {
  const generated = choices.findIndex(
    (line, i) => i > 0 && draft.endsWith("\n\n" + line),
  );
  const [choice, select] = useState(generated > 0 ? generated : 0);
  const [preview, set] = useState<Preview>();
  const [approved, approve] = useState(false);
  const [status, show] = useState("");
  const [busy, work] = useState(false);
  const lock = useRef(false);
  const capture = useRef<Preview>(undefined);
  async function run(send: boolean) {
    if (lock.current || (send && (!approved || !preview?.enabled))) return;
    lock.current = true;
    work(true);
    show("");
    try {
      if (!enrollment) {
        if (!send)
          set({
            ...message(choice, "https://campus.example.invalid"),
            rate,
            to: "Fictional student · example.invalid",
            enabled: true,
          });
        else {
          capture.current = preview;
          show("Captured in this tab only. No email sent.");
        }
        return;
      }
      const res = await fetch("/api/reminder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enrollment,
          choice,
          ...(send
            ? {
                action: "send",
                approved: true,
                proof: preview?.proof,
                expires: preview?.expires,
              }
            : { action: "preview" }),
        }),
      });
      if (!res.ok) throw Error();
      const data = await res.json();
      if (!send) {
        if (data.rate !== rate) throw Error();
        set(data);
      } else
        show(
          data.status === "accepted"
            ? "Accepted by provider. Inbox delivery unconfirmed."
            : data.status === "blocked"
              ? "Blocked by a limit or changed record. No new send."
              : "Outcome unknown. Check provider activity before any retry.",
        );
    } catch {
      show(
        send
          ? "Send unconfirmed. Check provider activity before retrying."
          : "Preview unavailable. Check verified email, saved attendance and server setup, then reload.",
      );
    } finally {
      work(false);
      lock.current = false;
    }
  }
  return (
    <section className="stack border-t border-current/20 pt-4">
      <h3>
        {enrollment ? "Private email" : "Practice email · fictional student"}
      </h3>
      <p>
        Only approved wording and a sign-in link go in the email. Figures and
        course details stay here. Generate above to use an approved AI sentence.
        Custom edits stay in the copy-only draft.
      </p>
      <label>
        Wording
        <select
          disabled={busy || !!preview}
          value={choice}
          onChange={(e) => select(Number(e.target.value))}
        >
          <option value={0}>Standard portal reminder</option>
          {generated > 0 && (
            <option value={generated}>Reviewed AI wording</option>
          )}
        </select>
      </label>
      {!preview ? (
        <button type="button" disabled={busy} onClick={() => run(false)}>
          Preview email
        </button>
      ) : (
        <>
          <p>Saved {preview.rate}% · Below 75%</p>
          <div className="break-all">To · {preview.to}</div>
          <strong>Subject · {preview.subject}</strong>
          <div className="whitespace-pre-wrap break-words">{preview.text}</div>
          {!preview.enabled ? (
            <p>Sending disabled. Verified sender setup required.</p>
          ) : (
            !status && (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={approved}
                    disabled={busy}
                    onChange={(e) => approve(e.target.checked)}
                  />{" "}
                  I approve this recipient and message
                </label>
                <button
                  type="button"
                  disabled={!approved || busy}
                  onClick={() => run(true)}
                >
                  {enrollment ? "Send one reminder" : "Capture test locally"}
                </button>
              </>
            )
          )}
          {!status && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                set(undefined);
                approve(false);
              }}
            >
              Change wording
            </button>
          )}
        </>
      )}
      <p role="status">{busy ? "Working…" : status}</p>
    </section>
  );
}
