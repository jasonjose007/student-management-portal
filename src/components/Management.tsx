import DraftAssistant from "./DraftAssistant";
import { useState, useRef, useEffect } from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { Pencil, Trash2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import Papa from "papaparse";
import { Data, Row } from "@/types";
import { forms, Table, password } from "@/lib/validators";
import { find, label, name, save, problem, money } from "@/lib/data";

export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="tools justify-between mb-5">
        <h2 className="m-0">{title}</h2>
        <button title="Close" onClick={close}>
          <X size={16} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
const relations: Record<string, string> = {
  student_id: "students",
  faculty_id: "faculty",
  course_id: "courses",
  department_id: "departments",
};
const options: Record<string, string[]> = {
  status: ["pending", "overdue", "paid"],
  target_role: ["all", "student", "faculty"],
};
const titles = {
  students: "student",
  faculty: "faculty member",
  courses: "course",
  departments: "department",
  fees: "fee",
  announcements: "announcement",
  enrollments: "enrollment",
};
function Import({ d, finish }: { d: Data; finish: () => void }) {
  const [items, set] = useState<
      { row: Record<string, string>; issue: string }[]
    >([]),
    [busy, work] = useState(false);
  const headers = [...Object.keys(forms.students.shape), "password"];
  function load(file: File) {
    if (file.size > 2000000) return toast.error("File exceeds 2 MB");
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: "greedy",
      complete: (res) => {
        if (
          res.errors.length ||
          !res.data.length ||
          res.data.length > 500 ||
          headers.some((h) => !res.meta.fields?.includes(h))
        )
          return toast.error(
            "Use the listed columns and 1–500 valid CSV rows.",
          );
        const seen = new Set(
          d.profiles
            .map((p) => p.email)
            .concat(d.students.map((s) => s.roll_number)),
        );
        set(
          res.data.map((row) => {
            const dept = d.departments.find((x) =>
              [x.id, x.code].includes(row.department_id),
            );
            row.department_id = dept?.id || "";
            row.email = row.email?.toLowerCase().trim();
            const result = forms.students.extend({ password }).safeParse(row);
            const issue = !result.success
              ? result.error.issues.map((x) => x.path[0]).join(", ")
              : seen.has(row.email) || seen.has(row.roll_number.trim())
                ? "Duplicate email or roll number"
                : "";
            seen.add(row.email);
            seen.add(row.roll_number?.trim());
            return { row, issue };
          }),
        );
      },
    });
  }
  return (
    <div className="stack">
      <p>CSV headers (department code or UUID accepted)</p>
      <code className="break-all">{headers.join(",")}</code>
      <input
        type="file"
        accept=".csv"
        disabled={busy}
        onChange={(e) => {
          set([]);
          if (e.target.files?.[0]) load(e.target.files[0]);
        }}
      />
      {items.map(({ row, issue }, i) => (
        <p key={i}>
          {i + 1}. {row.full_name} · {row.email} · {issue || "Valid"}
        </p>
      ))}
      {!!items.length && (
        <button
          disabled={busy || items.some((x) => x.issue)}
          onClick={async () => {
            work(true);
            let i = 0;
            try {
              for (const { row } of items) {
                await save({
                  table: "students",
                  data: row,
                  password: row.password,
                });
                i++;
              }
              finish();
            } catch (e) {
              problem(e);
              set(items.slice(i));
              toast.info(i + " imported. Remaining rows shown.");
            } finally {
              work(false);
            }
          }}
        >
          {busy ? "Importing…" : "Import " + items.length + " students"}
        </button>
      )}
    </div>
  );
}
export default function Management({
  d,
  table,
  ai,
  me,
}: {
  d: Data;
  table: Table;
  ai: boolean;
  me: Row;
}) {
  const router = useRouter(),
    [query, search] = useState(""),
    [dept, filter] = useState(""),
    [page, go] = useState(0),
    [mode, open] = useState(""),
    [item, choose] = useState<Row>(),
    [busy, work] = useState(false);
  const { register, handleSubmit, reset, getValues, setValue } =
    useForm<Record<string, string>>();
  const person = table === "students" || table === "faculty",
    faculty = me.role === "faculty";
  const keys = Object.keys(forms[table].shape);
  const fields = keys.filter(
    (k) => !faculty || !["department_id", "target_role"].includes(k),
  );
  const columns = fields.filter(
    (k) =>
      ![
        "body",
        "address",
        "guardian_phone",
        "guardian_name",
        "date_of_birth",
        "schedule",
        "phone",
      ].includes(k),
  );
  function display(k: string, r: Row) {
    return relations[k]
      ? r[k]
        ? name(find(d[relations[k]], r[k]))
        : "—"
      : k === "amount"
        ? money(r[k])
        : r[k];
  }
  const rows = d[table].filter(
    (r) =>
      (!dept || r.department_id === dept) &&
      keys.some((k) =>
        String(display(k, r)).toLowerCase().includes(query.toLowerCase()),
      ),
  );
  const index = Math.min(page, Math.max(0, Math.ceil(rows.length / 10) - 1));
  function finish() {
    open("");
    router.refresh();
    toast.success("Changes saved");
  }
  function start(action: string, r?: Row) {
    choose(r);
    reset(r ? Object.fromEntries(keys.map((k) => [k, r[k] ?? ""])) : {});
    open(action);
  }
  async function write(
    values: Record<string, unknown>,
    remove = false,
    r = item,
  ) {
    work(true);
    try {
      const data = remove
        ? {}
        : forms[table].parse({
            ...values,
            ...(faculty ? { department_id: null, target_role: "student" } : {}),
            ...Object.fromEntries(
              Object.keys(relations)
                .filter((k) => values[k] === "")
                .map((k) => [k, null]),
            ),
          });
      await save({
        table,
        id: r?.id,
        data,
        remove,
        password: person && !r ? password.parse(values.password) : undefined,
      });
      finish();
    } catch (e) {
      problem(e);
    } finally {
      work(false);
    }
  }
  return (
    <section className="panel stack">
      <div className="tools">
        <input
          aria-label="Search"
          placeholder={"Search " + table + "…"}
          value={query}
          onChange={(e) => {
            search(e.target.value);
            go(0);
          }}
        />
        {keys.includes("department_id") && !faculty && (
          <select
            aria-label="Department"
            onChange={(e) => {
              filter(e.target.value);
              go(0);
            }}
          >
            <option value="">All departments</option>
            {d.departments.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        )}
        {table === "students" && (
          <button onClick={() => start("Import CSV")}>Import CSV</button>
        )}
        <button
          className="primary"
          onClick={() => start("Add " + titles[table])}
        >
          <Plus size={16} />
          Add {titles[table]}
        </button>
      </div>
      <div className="overflow-auto">
        <table>
          <thead>
            <tr>
              {columns.map((k) => (
                <th key={k}>{label(k)}</th>
              ))}
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(index * 10, index * 10 + 10).map((r) => (
              <tr key={r.id}>
                {columns.map((k) => (
                  <td key={k}>
                    {table === "students" && k === "full_name" ? (
                      <a
                        href={
                          "/admin/students/" + r.id + (ai ? "?mode=genai" : "")
                        }
                      >
                        {r.full_name}
                      </a>
                    ) : (
                      display(k, r)
                    )}
                    {k === "title" && (r.body || r.schedule) && (
                      <p className="whitespace-pre-wrap max-w-sm break-words">
                        {r.body || r.schedule}
                      </p>
                    )}
                  </td>
                ))}
                <td>
                  {(!faculty || r.created_by === me.id) && (
                    <>
                      <button
                        title="Edit"
                        onClick={() => start("Edit " + titles[table], r)}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        title="Delete"
                        className="danger"
                        onClick={() => start("Delete " + titles[table], r)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </>
                  )}
                  {table === "fees" && r.status !== "paid" && (
                    <button
                      disabled={busy}
                      onClick={() => write({ ...r, status: "paid" }, false, r)}
                    >
                      Mark paid
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="tools">
        {rows.length} records{" "}
        <button disabled={!index} onClick={() => go(index - 1)}>
          Previous
        </button>{" "}
        {index + 1}{" "}
        <button
          disabled={(index + 1) * 10 >= rows.length}
          onClick={() => go(index + 1)}
        >
          Next
        </button>
      </div>
      {mode && (
        <Modal
          title={mode}
          close={() => {
            if (!busy) open("");
          }}
        >
          {mode === "Import CSV" ? (
            <Import d={d} finish={finish} />
          ) : mode.startsWith("Delete") ? (
            <>
              <p>
                Delete{" "}
                {name(item) === "Unassigned" ? titles[table] : name(item)} and
                dependent records? This cannot be undone.
              </p>
              <button
                disabled={busy}
                className="danger mt-5"
                onClick={() => write({}, true)}
              >
                Confirm deletion
              </button>
            </>
          ) : (
            <form
              className="grid sm:grid-cols-2 gap-4"
              onSubmit={handleSubmit((v) => write(v))}
            >
              {[...fields, ...(person && !item ? ["password"] : [])].map(
                (k) => {
                  const rel = relations[k],
                    props = register(k),
                    optional =
                      !faculty &&
                      (table === "announcements" || k === "faculty_id");
                  return (
                    <label key={k}>
                      {label(k)}
                      {rel || options[k] ? (
                        <select {...props} required={!optional}>
                          {rel ? (
                            <>
                              <option value="">
                                {optional ? "None" : "Select…"}
                              </option>
                              {d[rel].map((x) => (
                                <option key={x.id} value={x.id}>
                                  {name(x)} ·{" "}
                                  {x.roll_number || x.code || x.employee_id}
                                </option>
                              ))}
                            </>
                          ) : (
                            options[k].map((x) => <option key={x}>{x}</option>)
                          )}
                        </select>
                      ) : k === "body" ? (
                        <textarea required {...props} />
                      ) : (
                        <input
                          {...props}
                          required
                          readOnly={!!item && k === "email"}
                          type={
                            k === "date_of_birth" || k === "due_date"
                              ? "date"
                              : ["email", "password"].includes(k)
                                ? k
                                : [
                                      "credits",
                                      "batch_year",
                                      "semester",
                                      "amount",
                                    ].includes(k)
                                  ? "number"
                                  : "text"
                          }
                          step={k === "amount" ? ".01" : undefined}
                          minLength={k === "password" ? 10 : undefined}
                          placeholder={
                            k === "academic_year"
                              ? "2026-27"
                              : k === "password"
                                ? "10–72 characters"
                                : ""
                          }
                        />
                      )}
                    </label>
                  );
                },
              )}
              {ai && table === "announcements" && (
                <div className="sm:col-span-2">
                  <DraftAssistant
                    kind="announcement"
                    apply={(draft) => {
                      const current = getValues("body") || "";
                      setValue(
                        "body",
                        [current, draft].filter(Boolean).join("\n\n"),
                        { shouldDirty: true, shouldValidate: true },
                      );
                    }}
                  />
                </div>
              )}
              <button disabled={busy} className="primary sm:col-span-2">
                {busy ? "Saving…" : "Save"}
              </button>
            </form>
          )}
        </Modal>
      )}
    </section>
  );
}
