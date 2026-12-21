import { useState } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Data, Row } from "@/types";
import {
  attendance,
  course,
  find,
  name,
  problem,
  save,
  today,
} from "@/lib/data";
import { batches } from "@/lib/validators";
import { Grid, Export, Print, stats, statHead } from "./Reports";
import DraftAssistant from "./DraftAssistant";
export function CourseList({ d }: { d: Data }) {
  return (
    <section className="panel">
      <h2>Courses</h2>
      <Grid
        head={["Code", "Course", "Semester", "Credits", "Schedule"]}
        rows={d.courses.map((c) => [
          c.code,
          c.title,
          c.semester,
          c.credits,
          c.schedule,
        ])}
      />
    </section>
  );
}
export function Book({
  d,
  grades,
  ai,
}: {
  ai: boolean;
  d: Data;
  grades: boolean;
}) {
  const [id, choose] = useState(d.courses[0]?.id),
    [date, day] = useState(today),
    [changes, set] = useState<Record<string, Record<string, string>>>({}),
    [busy, work] = useState(false),
    [draftEnrollment, selectDraftEnrollment] = useState("");
  const router = useRouter();
  const [year, selectYear] = useState("");
  const roster = d.enrollments.filter((e) => e.course_id === id);
  const years = Array.from(new Set(roster.map((e) => e.academic_year)))
    .sort()
    .reverse();
  const entries = roster.filter((e) => e.academic_year === (year || years[0]));
  const key = grades ? "grades" : "attendance";
  const selected = grades
    ? undefined
    : entries.find((e) => e.id === draftEnrollment);
  const savedFor = (id: string) =>
    d.attendance.filter((row) => row.enrollment_id === id);
  const selectedRecords = selected ? savedFor(selected.id) : [];
  const selectedPercent = attendance(selectedRecords);
  const selectedCourse = find(d.courses, id)?.title;
  const values = entries.map((e) => {
    const row = d[key].find(
      (a) => a.enrollment_id === e.id && (grades || a.date === date),
    );
    return {
      enrollment_id: e.id,
      ...(grades
        ? {
            internal_marks: row?.internal_marks ?? "",
            semester_marks: row?.semester_marks ?? "",
          }
        : { date, status: row?.status || "present" }),
      ...changes[e.id],
    };
  });
  function change(e: Row, k: string, v: string) {
    set({ ...changes, [e.id]: { ...changes[e.id], [k]: v } });
  }
  async function submit() {
    const result = batches[key].safeParse(values);
    if (!result.success)
      return toast.error(
        "Check row " +
          (Number(result.error.issues[0].path[0]) + 1) +
          ". Enter whole marks within the limits.",
      );
    work(true);
    try {
      await save({ table: key, data: result.data });
      toast.success("Saved " + entries.length + " records");
      router.refresh();
    } catch (e) {
      problem(e);
    } finally {
      work(false);
    }
  }
  return (
    <section className="panel stack">
      <div className="tools">
        <select
          aria-label="Course"
          value={id}
          onChange={(e) => {
            choose(e.target.value);
            selectDraftEnrollment("");
            selectYear("");
            set({});
          }}
        >
          {d.courses.map((c) => (
            <option value={c.id} key={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        {years.length > 0 && (
          <select
            aria-label="Academic year"
            value={year || years[0]}
            onChange={(e) => {
              selectYear(e.target.value);
              selectDraftEnrollment("");
              set({});
            }}
          >
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        )}
        {!grades && (
          <input
            aria-label="Attendance date"
            type="date"
            value={date}
            max={today()}
            onChange={(e) => {
              day(e.target.value);
              set({});
            }}
          />
        )}
      </div>
      <Grid
        head={[
          "Student",
          "Year",
          ...(grades
            ? ["Internal /40", "Semester /60", "Total", "Letter", "Points"]
            : ["Status", "Attendance", ...(ai ? ["Saved reminder"] : [])]),
        ]}
        rows={entries.map((e, i) => {
          const v: Record<string, any> = values[i],
            student = find(d.students, e.student_id)!;
          const first = [
            student.full_name + " · " + student.roll_number,
            e.academic_year,
          ];
          if (grades) {
            const total = +v.internal_marks + +v.semester_marks,
              point = total < 40 ? 0 : Math.min(10, Math.floor(total / 10) + 1);
            return [
              ...first,
              ...["internal_marks", "semester_marks"].map((k, j) => (
                <input
                  key={k}
                  aria-label={k + " " + student.full_name}
                  type="number"
                  min={0}
                  max={j ? 60 : 40}
                  value={v[k]}
                  onChange={(ev) => change(e, k, ev.target.value)}
                />
              )),
              total,
              (
                {
                  0: "F",
                  5: "C",
                  6: "B",
                  7: "B+",
                  8: "A",
                  9: "A+",
                  10: "O",
                } as Record<number, string>
              )[point],
              point,
            ];
          }
          const saved = savedFor(e.id);
          const savedPercent = attendance(saved);
          return [
            ...first,
            <div key={e.id}>
              {["present", "absent", "late"].map((x) => (
                <button
                  key={x}
                  className={v.status === x ? "active" : ""}
                  onClick={() => change(e, "status", x)}
                >
                  {x}
                </button>
              ))}
            </div>,
            attendance([
              ...d.attendance.filter(
                (a) => a.enrollment_id === e.id && a.date !== date,
              ),
              { id: e.id, status: v.status },
            ]) + "%",
            ...(ai
              ? [
                  saved.length && savedPercent < 75 ? (
                    <button
                      type="button"
                      aria-label={`Draft attendance reminder for ${student.full_name}`}
                      onClick={() => selectDraftEnrollment(e.id)}
                    >
                      Draft reminder · {savedPercent}%
                    </button>
                  ) : (
                    "—"
                  ),
                ]
              : []),
          ];
        })}
      />
      <button
        className="primary justify-self-start"
        disabled={busy || !entries.length || (!grades && !date)}
        onClick={submit}
      >
        {busy ? "Saving…" : grades ? "Save grades" : "Save attendance"}
      </button>
      {ai &&
        !grades &&
        selected &&
        selectedRecords.length > 0 &&
        selectedPercent < 75 &&
        selectedCourse && (
          <div className="stack">
            <div className="tools">
              <h2>
                Reminder for {find(d.students, selected.student_id)?.full_name}
              </h2>
              <button type="button" onClick={() => selectDraftEnrollment("")}>
                Close reminder
              </button>
            </div>
            <DraftAssistant
              key={`${selected.id}:${selectedPercent}:${selectedCourse}`}
              kind="attendance"
              enrollment={selected.id}
              facts={{ percent: selectedPercent, course: selectedCourse }}
            />
          </div>
        )}
    </section>
  );
}
export function gpa(d: Data, list = d.grades) {
  let sum = 0,
    credits = 0;
  for (const g of list) {
    const c = course(d, find(d.enrollments, g.enrollment_id)!).credits;
    sum += c * g.grade_point;
    credits += c;
  }
  return credits ? (sum / credits).toFixed(2) : "—";
}
export function Transcript({ d, s }: { d: Data; s: Row }) {
  const head = [
    "Semester",
    "Course",
    "Credits",
    "Internal",
    "Semester marks",
    "Total",
    "Letter",
    "Points",
  ];
  const get = (g: Row) => course(d, find(d.enrollments, g.enrollment_id)!);
  const semesters = Array.from(
    new Set(d.grades.map((g) => get(g).semester)),
  ).sort();
  const groups = semesters.map((sem) => {
    const list = d.grades.filter((g) => get(g).semester === sem);
    return {
      sem,
      score: gpa(d, list),
      rows: list.map((g) => [
        sem,
        get(g).title,
        get(g).credits,
        g.internal_marks,
        g.semester_marks,
        g.total_marks,
        g.grade_letter,
        g.grade_point,
      ]),
    };
  });
  return (
    <section className="panel stack">
      <h2>Transcript · CGPA {gpa(d)}</h2>
      {!groups.length && <p>Grades have not been posted.</p>}
      {groups.map((x) => (
        <div key={x.sem}>
          <strong>
            Semester {x.sem} · SGPA {x.score}
          </strong>
          <Grid head={head} rows={x.rows} />
        </div>
      ))}
      <div className="tools">
        <Export
          report={{
            title:
              "Marksheet - " +
              s.full_name +
              " - " +
              s.roll_number +
              " - CGPA " +
              gpa(d),
            head,
            rows: groups.flatMap((x) => [
              ...x.rows,
              ["SGPA", x.score, "", "", "", "", "", ""],
            ]),
          }}
        />
        <Print />
      </div>
    </section>
  );
}
export function Log({ d, s }: { d: Data; s: Row }) {
  const rows = d.enrollments.map((e) => stats(d, e));
  return (
    <section className="panel stack">
      <h2>Attendance by course</h2>
      <Grid
        head={statHead}
        rows={rows.map((r) => [
          ...r.slice(0, -1),
          <span key="rate">
            <progress max="100" value={parseInt(String(r.at(-1)))} /> {r.at(-1)}
          </span>,
        ])}
      />
      <div className="tools">
        <Export
          report={{
            title: "Attendance - " + s.full_name + " - " + s.roll_number,
            head: statHead,
            rows,
          }}
        />
        <Print />
      </div>
      <h2>Daily log</h2>
      <Grid
        head={["Date", "Course", "Status"]}
        rows={d.attendance.map((a) => [
          a.date,
          name(course(d, find(d.enrollments, a.enrollment_id)!)),
          a.status,
        ])}
      />
    </section>
  );
}
