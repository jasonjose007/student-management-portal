"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  Library,
  GraduationCap,
  ClipboardCheck,
  Bell,
  Wallet,
  ChartColumn,
  Calendar,
  UserRound,
  Menu,
  X,
  LogOut,
  FileText,
  School,
  Trash2,
} from "lucide-react";
import AttendanceChart from "./AttendanceChart";
import { ReportDraft, ModeSwitch, ModeBadge } from "./GenAI";
import { Role, Row, Data, routes } from "@/types";
import {
  label,
  find,
  name,
  attendance,
  money,
  save,
  problem,
} from "@/lib/data";
import { contact, Table, tables } from "@/lib/validators";
import { browser } from "@/lib/supabase/client";
import Management, { Modal } from "./Management";
import { CourseList, Log, Transcript, Book, gpa } from "./Academics";
import Reports, { Grid } from "./Reports";
import { Theme, Brand } from "./Auth";
const icons: Record<string, typeof Users> = {
  dashboard: LayoutDashboard,
  students: Users,
  faculty: GraduationCap,
  departments: School,
  courses: BookOpen,
  enrollments: Library,
  announcements: Bell,
  fees: Wallet,
  reports: ChartColumn,
  attendance: ClipboardCheck,
  grades: FileText,
  gradebook: FileText,
  timetable: Calendar,
  profile: UserRound,
};
function Notices({ d, all = false }: { d: Data; all?: boolean }) {
  return (
    <section className="panel">
      <h2>{all ? "All announcements" : "Recent announcements"}</h2>
      {!d.announcements.length && <p>No announcements yet.</p>}
      {d.announcements.slice(0, all ? undefined : 4).map((r) => (
        <article key={r.id}>
          <small>
            {r.created_at.slice(0, 10)} ·{" "}
            {r.course_id ? name(find(d.courses, r.course_id)) : r.target_role}
          </small>
          <h3>{r.title}</h3>
          <p>{r.body}</p>
        </article>
      ))}
    </section>
  );
}
function Dashboard({ d, me, suffix }: { suffix: string; d: Data; me: Row }) {
  const rate = attendance(d.attendance),
    pending = d.fees.reduce(
      (n, f) => n + (f.status === "paid" ? 0 : Number(f.amount)),
      0,
    );
  const admin = me.role === "admin",
    faculty = me.role === "faculty";
  const metrics = admin
    ? {
        students: d.students.length,
        faculty: d.faculty.length,
        courses: d.courses.length,
        attendance: rate + "%",
        fees: money(pending),
      }
    : faculty
      ? {
          courses: d.courses.length,
          students: new Set(d.enrollments.map((e) => e.student_id)).size,
        }
      : {
          grades: gpa(d),
          attendance: d.attendance.length ? rate + "%" : "—",
          fees: money(pending),
        };
  const titles: Record<string, string> = {
    students: "Total students",
    faculty: "Total faculty",
    courses: admin ? "Active courses" : "Assigned courses",
    attendance: "Overall attendance",
    fees: "Pending fees",
    grades: "Current CGPA",
  };
  return (
    <>
      <div>
        <h1>Welcome, {me.full_name.split(" ")[0]}</h1>
        <p>Here’s your academic overview.</p>
      </div>
      <div className="cards">
        {Object.entries(metrics).map(([key, value]) => {
          const Icon = icons[key];
          return (
            <a
              key={key}
              className="panel"
              href={
                "/" +
                me.role +
                "/" +
                (admin && key === "attendance"
                  ? "reports"
                  : faculty && key === "students"
                    ? "attendance"
                    : key) +
                suffix
              }
            >
              <Icon />
              <p>{titles[key]}</p>
              <strong className="text-[var(--ink)]">{value}</strong>
              {!admin &&
                key === "attendance" &&
                !!d.attendance.length &&
                rate < 75 && (
                  <small className="danger">Below 75% attendance</small>
                )}
              {!admin && key === "fees" && pending > 0 && (
                <small className="danger">Payment due</small>
              )}
            </a>
          );
        })}
      </div>
      {faculty && (
        <>
          <a
            className="btn primary justify-self-start"
            href={"/faculty/attendance" + suffix}
          >
            Take today’s attendance
          </a>
          <CourseList d={d} />
        </>
      )}
      <div className={admin ? "grid lg:grid-cols-2 gap-5" : ""}>
        {admin && <AttendanceChart d={d} />}
        <Notices d={d} />
      </div>
    </>
  );
}
function Fees({ d }: { d: Data }) {
  return (
    <section className="panel">
      <h2>Fee records</h2>
      <Grid
        head={["Fee", "Amount", "Due date", "Status", "Paid on"]}
        rows={d.fees.map((f) => [
          f.title,
          money(f.amount),
          f.due_date,
          f.status,
          f.paid_at?.slice(0, 10) || "—",
        ])}
      />
    </section>
  );
}
function Profile({ d, s, edit }: { d: Data; s: Row; edit: boolean }) {
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<{ phone: string; address: string; avatar: FileList }>();
  const [photo, url] = useState(""),
    [files, list] = useState<string[]>([]),
    [remove, ask] = useState(""),
    [rev, refresh] = useState(0);
  const router = useRouter();
  useEffect(() => {
    const storage = browser().storage;
    if (s.avatar_url)
      storage
        .from("avatars")
        .createSignedUrl(s.avatar_url, 3600)
        .then(({ data }) => url(data?.signedUrl || ""));
    storage
      .from("documents")
      .list(s.id, { limit: 1000 })
      .then(({ data, error }) =>
        error ? problem(error) : list(data.map((x) => x.name)),
      );
  }, [s, rev]);
  async function upload(f: File, avatar = false) {
    if (
      avatar
        ? !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
          f.size > 2097152
        : f.type !== "application/pdf" || f.size > 10485760
    )
      throw Error(
        avatar
          ? "Choose PNG, JPEG or WebP up to 2 MB"
          : "Choose a PDF up to 10 MB",
      );
    const path =
      s.id +
      "/" +
      crypto.randomUUID() +
      "-" +
      f.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const { error } = await browser()
      .storage.from(avatar ? "avatars" : "documents")
      .upload(path, f);
    if (error) throw error;
    return path;
  }
  return (
    <section className="panel stack">
      <div className="tools">
        {photo && (
          <img
            className="size-20 rounded-full object-cover"
            src={photo}
            alt="Profile"
          />
        )}
        <div>
          <h2>{s.full_name}</h2>
          <p>{s.email}</p>
        </div>
      </div>
      <div className="cards">
        {[
          "roll_number",
          "department_id",
          "batch_year",
          "semester",
          "date_of_birth",
          "guardian_name",
          "guardian_phone",
          ...(edit ? [] : ["phone", "address"]),
        ].map((k) => (
          <div key={k}>
            <small>{label(k)}</small>
            <div>
              {k === "department_id" ? name(find(d.departments, s[k])) : s[k]}
            </div>
          </div>
        ))}
      </div>
      {edit && (
        <form
          className="stack"
          onSubmit={handleSubmit(async (v) => {
            try {
              const data = contact.parse({
                phone: v.phone,
                address: v.address,
                avatar_url: s.avatar_url,
              });
              if (v.avatar?.[0])
                data.avatar_url = await upload(v.avatar[0], true);
              await save({ table: "contact", data });
              if (s.avatar_url && s.avatar_url !== data.avatar_url)
                await browser().storage.from("avatars").remove([s.avatar_url]);
              router.refresh();
              toast.success("Profile updated");
            } catch (e) {
              problem(e);
            }
          })}
        >
          <label>
            Phone
            <input {...register("phone")} defaultValue={s.phone} />
          </label>
          <label>
            Address
            <textarea {...register("address")} defaultValue={s.address} />
          </label>
          <label>
            Profile photo
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              {...register("avatar")}
            />
          </label>
          <button className="primary" disabled={isSubmitting}>
            Update profile
          </button>
        </form>
      )}
      <h2>Documents</h2>
      {edit && (
        <label>
          Upload PDF (10 MB maximum)
          <input
            type="file"
            accept="application/pdf"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f)
                try {
                  await upload(f);
                  refresh(rev + 1);
                  toast.success("Uploaded");
                } catch (err) {
                  problem(err);
                }
            }}
          />
        </label>
      )}
      {files.map((f) => (
        <div key={f} className="tools">
          <button
            className="break-all"
            onClick={async () => {
              const { data, error } = await browser()
                .storage.from("documents")
                .createSignedUrl(s.id + "/" + f, 60, { download: true });
              if (error) return problem(error);
              location.assign(data.signedUrl);
            }}
          >
            {f.slice(37)}
          </button>
          {edit && (
            <button title="Delete document" onClick={() => ask(f)}>
              <Trash2 size={16} />
            </button>
          )}
        </div>
      ))}
      {remove && (
        <Modal title="Delete this document?" close={() => ask("")}>
          <button
            className="danger"
            onClick={async () => {
              const { error } = await browser()
                .storage.from("documents")
                .remove([s.id + "/" + remove]);
              if (error) return problem(error);
              ask("");
              refresh(rev + 1);
            }}
          >
            Confirm deletion
          </button>
        </Modal>
      )}
    </section>
  );
}
export default function Portal({
  d,
  me,
  page,
  detail,
  ai,
}: {
  d: Data;
  me: Row;
  page: string;
  ai: boolean;
  detail?: string;
}) {
  const [open, toggle] = useState(false);
  const role: Role = me.role,
    s = find(d.students, detail || me.id)!;
  const suffix = ai ? "?mode=genai" : "";
  function content() {
    if (detail) {
      const enrollments = d.enrollments.filter((e) => e.student_id === detail);
      const related = (x: Row) =>
        enrollments.some((e) => e.id === x.enrollment_id);
      const own = {
        ...d,
        enrollments,
        grades: d.grades.filter(related),
        attendance: d.attendance.filter(related),
        fees: d.fees.filter((f) => f.student_id === detail),
        courses: d.courses.filter((c) =>
          enrollments.some((e) => e.course_id === c.id),
        ),
      };
      return (
        <>
          <Profile d={d} s={s} edit={false} />
          <CourseList d={own} />
          <Transcript d={own} s={s} />
          <Log d={own} s={s} />
          <Fees d={own} />
        </>
      );
    }
    if (page === "dashboard")
      return <Dashboard suffix={suffix} d={d} me={me} />;
    if (
      (role === "admin" && tables.includes(page as Table)) ||
      (role === "faculty" && page === "announcements")
    )
      return <Management ai={ai} table={page as Table} d={d} me={me} />;
    switch (page) {
      case "reports":
        return (
          <>
            {ai && role === "admin" && (
              <>
                <AttendanceChart d={d} />
                <ReportDraft records={d.attendance} />
              </>
            )}
            <Reports d={d} />
          </>
        );
      case "courses":
      case "timetable":
        return <CourseList d={d} />;
      case "fees":
        return <Fees d={d} />;
      case "announcements":
        return <Notices d={d} all />;
      case "profile":
        return <Profile d={d} s={s} edit />;
      case "grades":
        return <Transcript d={d} s={s} />;
      default:
        return role === "faculty" ? (
          <Book ai={ai} d={d} grades={page === "gradebook"} />
        ) : (
          <Log d={d} s={s} />
        );
    }
  }
  return (
    <>
      <aside className={open ? "open" : ""}>
        <Brand />
        <button
          className="mobile mt-4"
          title="Close navigation"
          onClick={() => toggle(false)}
        >
          <X />
        </button>
        <p className="uppercase tracking-widest text-xs mt-9 mb-4 ml-3">
          {role} portal
        </p>
        {routes[role].map((key) => {
          const Icon = icons[key];
          return (
            <a
              key={key}
              className={key === page ? "active" : ""}
              href={
                "/" + role + (key === "dashboard" ? "" : "/" + key) + suffix
              }
            >
              <Icon />
              {label(key)}
            </a>
          );
        })}
        <button
          className="mt-6"
          onClick={async () => {
            const { error } = await browser().auth.signOut();
            if (error) return problem(error);
            location.assign("/login");
          }}
        >
          <LogOut size={17} />
          Sign out
        </button>
        {role !== "student" && <ModeSwitch ai={ai} />}{" "}
      </aside>
      <main className="workspace">
        <div className="top">
          <div className="tools">
            <button
              className="mobile"
              title="Navigation"
              onClick={() => toggle(true)}
            >
              <Menu />
            </button>
            <h1>{detail ? "Student details" : label(page)}</h1>
            {ai && <ModeBadge />}
          </div>
          <div className="tools">
            <span className="hidden sm:inline">{me.full_name}</span>
            <Theme />
          </div>
        </div>
        <div className="stack">
          {ai && page === "dashboard" && (
            <section className="panel stack">
              <h2>CampusFlow with GenAI</h2>
              <div className="tools">
                <a href={"/" + role + "/announcements" + suffix}>
                  Draft an announcement
                </a>
                {role === "admin" ? (
                  <a href={"/admin/reports" + suffix}>Summarize attendance</a>
                ) : (
                  <a href={"/faculty/attendance" + suffix}>Draft a reminder</a>
                )}
              </div>
            </section>
          )}
          {content()}
        </div>
      </main>
    </>
  );
}
