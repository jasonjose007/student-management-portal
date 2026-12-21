"use client";
import { useState } from "react";
import DraftAssistant from "@/components/DraftAssistant";
import AttendanceChart from "@/components/AttendanceChart";
import { ModeSwitch, ModeBadge, ReportDraft } from "@/components/GenAI";
import { attendance } from "@/lib/data";

const departments = [
  { id: "cs", code: "CS" },
  { id: "ee", code: "EE" },
];
const students = departments.map(({ id }) => ({ id, department_id: id }));
const enrollments = students.map(({ id }) => ({ id, student_id: id }));
const records = enrollments.flatMap(({ id }, index) =>
  Array.from({ length: 25 }, (_, i) => ({
    id: id + i,
    enrollment_id: id,
    status: i === 0 ? "late" : i < (index ? 22 : 18) ? "present" : "absent",
  })),
);
const data = { departments, students, enrollments, attendance: records };
const percent = attendance(records.filter((r) => r.enrollment_id === "cs"));
const tasks = ["Announcement", "Attendance reminder", "Report summary"];
export default function GenAIDemo() {
  const [ai, setAI] = useState(false);
  const [task, choose] = useState(0);
  const [notice, setNotice] = useState(
    "Data Structures lab is in Lab B on Thursday at 2 PM. Bring your worksheet.",
  );
  const [notes, edit] = useState(["", "", ""]);
  return (
    <main className="mx-auto max-w-6xl px-5 py-10 stack">
      <header className="stack">
        <p className="uppercase text-xs tracking-widest">
          CampusFlow · Fictional data · No publishing
        </p>
        <h1>CampusFlow {ai ? <ModeBadge /> : "original"}</h1>
        <p>
          Try a staff task, then select Generative-AI to compare your work with
          a local draft.
        </p>
      </header>
      <div className="tools">
        {tasks.map((t, i) => (
          <button
            key={t}
            aria-pressed={i === task}
            className={i === task ? "active" : ""}
            onClick={() => choose(i)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="grid md:grid-cols-2 gap-5">
        <section className="panel stack">
          <p>Original · {task === 2 ? "Admin" : "Faculty"}</p>
          <h2>{tasks[task]}</h2>
          {task === 0 ? (
            <label>
              Announcement body
              <textarea
                rows={6}
                value={notice}
                onChange={(e) => setNotice(e.target.value)}
              />
            </label>
          ) : (
            <>
              {task === 1 ? (
                <p>Data Structures · {percent}% saved attendance · Below 75%</p>
              ) : (
                <>
                  <AttendanceChart d={data} />
                  <p>
                    CS 18/25 · EE 22/25 · Overall {attendance(records)}% (late
                    counts as attended)
                  </p>
                </>
              )}
              <label>
                Write manually
                <textarea
                  rows={4}
                  value={notes[task]}
                  onChange={(e) =>
                    edit(notes.map((n, i) => (i === task ? e.target.value : n)))
                  }
                />
              </label>
            </>
          )}
          <div>
            <ModeSwitch ai={ai} change={() => setAI(!ai)} />
          </div>
        </section>
        <section className="panel stack" key={task}>
          {ai ? (
            <>
              <div>
                <ModeBadge />
              </div>
              {task === 0 ? (
                <DraftAssistant
                  kind="announcement"
                  apply={(draft) =>
                    setNotice((text) =>
                      [text, draft].filter(Boolean).join("\n\n"),
                    )
                  }
                />
              ) : task === 1 ? (
                <DraftAssistant
                  kind="attendance"
                  facts={{ percent, course: "Data Structures" }}
                />
              ) : (
                <ReportDraft records={records} />
              )}
            </>
          ) : (
            <>
              <h2>What changes with GenAI?</h2>
              <p>
                {
                  [
                    "Generate a closing note while keeping your exact logistics.",
                    "Draft supportive wording around the saved attendance and threshold.",
                    "Pair a verified summary with a generated request for review.",
                  ][task]
                }
              </p>
              <p>
                You choose the tone, inspect the prompt and review every word.
              </p>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
