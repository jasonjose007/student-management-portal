import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import type { Data } from "@/types";
import { attendance } from "@/lib/data";
export default function AttendanceChart({ d }: { d: Data }) {
  const chart = d.departments.map((dep) => {
    const ids = new Set(
      d.students.filter((s) => s.department_id === dep.id).map((s) => s.id),
    );
    const enrolled = new Set(
      d.enrollments.filter((e) => ids.has(e.student_id)).map((e) => e.id),
    );
    return {
      name: dep.code,
      Attendance: attendance(
        d.attendance.filter((a) => enrolled.has(a.enrollment_id)),
      ),
    };
  });
  return (
    <section className="panel">
      <h2>Attendance by department</h2>
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={chart}>
          <CartesianGrid vertical={false} stroke="#7773" />
          <XAxis dataKey="name" />
          <YAxis domain={[0, 100]} unit="%" />
          <Tooltip contentStyle={{ background: "var(--panel)" }} />
          <Bar dataKey="Attendance" fill="#9077ff" radius={[8, 8, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </section>
  );
}
