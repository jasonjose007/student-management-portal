import { Data, Row } from "@/types";
import { find, name, attendance, course } from "@/lib/data";
import Papa from "papaparse";
import { Download, Printer } from "lucide-react";
import { toast } from "sonner";
export function Grid({
  head,
  rows,
}: {
  head: string[];
  rows: React.ReactNode[][];
}) {
  return (
    <div className="overflow-auto">
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((v, j) => (
                <td key={j}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="py-5">No records available.</p>}
    </div>
  );
}
type Report = { title: string; head: string[]; rows: (string | number)[][] };
export function Export({
  report,
  csv = false,
}: {
  report: Report;
  csv?: boolean;
}) {
  const { title, head, rows } = report;
  async function download() {
    if (!rows.length) return toast.info("No records to export");
    if (csv) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([Papa.unparse([head, ...rows], { escapeFormulae: true })], {
          type: "text/csv;charset=utf-8;",
        }),
      );
      a.download = title + ".csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } else {
      const { jsPDF } = await import("jspdf"),
        { autoTable } = await import("jspdf-autotable");
      const pdf = new jsPDF({ orientation: "landscape" });
      pdf.setFontSize(14);
      pdf.text(pdf.splitTextToSize(title, 265), 14, 16);
      autoTable(pdf, {
        head: [head],
        body: rows,
        startY: 36,
        headStyles: { fillColor: [95, 75, 200] },
      });
      pdf.save(title.slice(0, 60) + ".pdf");
    }
  }
  return (
    <button onClick={download}>
      <Download size={17} />
      {csv
        ? title + " CSV"
        : title.startsWith("Marksheet")
          ? "Download PDF Marksheet"
          : "Download attendance PDF"}
    </button>
  );
}
export function Print() {
  return (
    <button onClick={() => window.print()}>
      <Printer size={17} />
      Print
    </button>
  );
}
export function stats(d: Data, e: Row) {
  const list = d.attendance.filter((a) => a.enrollment_id === e.id);
  return [
    name(course(d, e)),
    e.academic_year,
    list.length,
    list.filter((a) => a.status === "present").length,
    list.filter((a) => a.status === "late").length,
    list.filter((a) => a.status === "absent").length,
    attendance(list) + "%",
  ];
}
export const statHead = [
  "Course",
  "Year",
  "Sessions",
  "Present",
  "Late",
  "Absent",
  "Attendance",
];
export default function Reports({ d }: { d: Data }) {
  const summary = {
    title: "Attendance summary",
    head: ["Student", "Roll", ...statHead],
    rows: d.enrollments.map((e) => {
      const s = find(d.students, e.student_id)!;
      return [s.full_name, s.roll_number, ...stats(d, e)];
    }),
  };
  return (
    <section className="panel stack">
      <div className="tools">
        <Export
          csv
          report={{
            title: "Student directory",
            head: [
              "Roll",
              "Name",
              "Email",
              "Phone",
              "Department",
              "Semester",
              "Batch",
            ],
            rows: d.students.map((s) => [
              s.roll_number,
              s.full_name,
              s.email,
              s.phone,
              name(find(d.departments, s.department_id)),
              s.semester,
              s.batch_year,
            ]),
          }}
        />
        <Export csv report={summary} />
        <Export report={summary} />
        <Print />
      </div>
      <Grid {...summary} />
    </section>
  );
}
