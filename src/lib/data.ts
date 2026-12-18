import type { Data, Row } from "@/types";
import { toast } from "sonner";
export const label = (key: string) =>
  key
    .replace(/_id$/, "")
    .replaceAll("_", " ")
    .replace(/^./, (x) => x.toUpperCase());
export const today = () => new Date().toLocaleDateString("sv-SE");
export const attendance = (a: Row[]) =>
  a.length
    ? Math.round(
        (100 * a.filter((x) => x.status !== "absent").length) / a.length,
      )
    : 0;
export const money = (n: number) =>
  "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const find = (rows: Row[], id: string) => rows.find((x) => x.id === id);
export function name(row?: Row) {
  return row?.full_name || row?.title || row?.name || "Unassigned";
}
export function course(d: Data, e: Row) {
  return find(d.courses, e.course_id)!;
}
export async function save(payload: { table: string; [key: string]: unknown }) {
  const res = await fetch(
    "/api/portal?table=" + encodeURIComponent(payload.table),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) throw Error((await res.json()).error);
}
export function problem(e: unknown) {
  toast.error(e instanceof Error ? e.message : "Operation failed");
}
