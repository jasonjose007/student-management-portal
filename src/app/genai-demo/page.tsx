"use client";

import { useState } from "react";
import DraftAssistant from "@/components/DraftAssistant";

export default function GenAIDemo() {
  const [notice, setNotice] = useState(
    "Data Structures lab is in Lab B on Thursday at 2 PM. Bring your worksheet.",
  );
  return (
    <main className="max-w-4xl px-5 py-10 mx-auto stack">
      <header className="stack">
        <p className="text-sm uppercase tracking-wider">
          CampusFlow · Internship demonstration
        </p>
        <h1 className="text-3xl font-bold">
          CampusFlow before and after GenAI
        </h1>
        <p>
          This page uses fictional data. It runs the same draft controls as the
          staff portal, without signing in, accessing records, or publishing
          notices.
        </p>
      </header>
      <section className="panel stack">
        <h2>1. Attendance reminder</h2>
        <p>
          <strong>Before:</strong> CampusFlow displayed a saved percentage and
          staff wrote the reminder themselves.
        </p>
        <p>
          <strong>After:</strong> The model writes the wording. The app inserts
          the saved figures.
        </p>
        <DraftAssistant
          kind="attendance"
          facts={{ percent: 72, course: "Data Structures" }}
        />
      </section>
      <section className="panel stack">
        <h2>2. Course announcement</h2>
        <p>
          <strong>Before:</strong> Staff wrote the entire notice manually.
        </p>
        <p>
          <strong>After:</strong> Add AI-written wording, keep the real
          logistics, and review before saving in the staff portal.
        </p>
        <label>
          Sample announcement (never published)
          <textarea
            value={notice}
            rows={4}
            onChange={(event) => setNotice(event.target.value)}
          />
        </label>
        <DraftAssistant
          kind="announcement"
          apply={(draft) =>
            setNotice((text) =>
              [text.trim(), draft].filter(Boolean).join("\n\n"),
            )
          }
        />
      </section>
    </main>
  );
}
