import { server } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import Auth from "@/components/Auth";
import Portal from "@/components/Portal";
import { routes, Role, Data, Row } from "@/types";
import { tables } from "@/lib/validators";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
  params: Promise<{ path?: string[] }>;
}) {
  const { path = [] } = await params;
  const [section, page = "dashboard", detail] = path;
  if (
    path.length === 1 &&
    ["login", "forgot-password", "reset-password"].includes(section)
  )
    return <Auth mode={section} />;
  if (
    !Object.hasOwn(routes, section) ||
    !routes[section as Role].includes(page) ||
    path.length > 3 ||
    (detail && (section !== "admin" || page !== "students"))
  )
    notFound();
  const db = await server();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");
  const d: Data = {};
  const sources: Record<string, string[]> = {
    students: ["students", "departments"],
    faculty: ["faculty", "departments"],
    departments: ["departments"],
    courses: ["courses", "faculty", "departments"],
    enrollments: ["enrollments", "courses", "students"],
    fees: ["fees", "students"],
    announcements: ["announcements", "departments", "courses"],
    reports: [
      "students",
      "departments",
      "attendance",
      "enrollments",
      "courses",
    ],
    attendance: ["students", "attendance", "enrollments", "courses"],
    gradebook: ["students", "grades", "enrollments", "courses"],
    timetable: ["courses"],
    profile: ["students", "departments"],
    grades: ["students", "grades", "courses", "enrollments"],
  };
  await Promise.all(
    [...tables, "profiles", "attendance", "grades"].map(async (table) => {
      if (
        !detail &&
        page !== "dashboard" &&
        table !== "profiles" &&
        !sources[page]?.includes(table)
      ) {
        d[table] = [];
        return;
      }
      const rows: Row[] = [];
      for (let start = 0; ; start += 1000) {
        let query = db.from(table).select("*");
        if (
          table === "profiles" &&
          page !== "dashboard" &&
          !detail &&
          !sources[page]?.some((t) => ["faculty", "students"].includes(t))
        )
          query = query.eq("id", user.id);
        const { data } = await query
          .order("id")
          .range(start, start + 999)
          .throwOnError();
        rows.push(...data);
        if (data.length < 1000) break;
      }
      d[table] = rows;
    }),
  );
  const me = d.profiles.find((x) => x.id === user.id);
  if (me?.role !== section) redirect("/login");
  for (const t of ["students", "faculty"])
    d[t] = d[t]
      .map((x) => ({ ...d.profiles.find((p) => p.id === x.id), ...x }))
      .sort((a, b) => a.full_name.localeCompare(b.full_name));
  if (detail && !d.students.some((x) => x.id === detail)) notFound();
  d.announcements.sort((a, b) => b.created_at.localeCompare(a.created_at));
  d.attendance.sort((a, b) => b.date.localeCompare(a.date));
  d.fees.forEach((f) => {
    if (
      f.status === "pending" &&
      f.due_date < new Date().toISOString().slice(0, 10)
    )
      f.status = "overdue";
  });
  return (
    <Portal
      ai={section !== "student" && (await searchParams).mode === "genai"}
      key={path.join("/")}
      d={d}
      me={me}
      page={page}
      detail={detail}
    />
  );
}
