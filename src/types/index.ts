export type Role = "admin" | "faculty" | "student";
export type Row = { id: string; [key: string]: any };
export type Data = Record<string, Row[]>;
export const routes = {
  admin: [
    "dashboard",
    "students",
    "faculty",
    "departments",
    "courses",
    "enrollments",
    "announcements",
    "fees",
    "reports",
  ],
  faculty: ["dashboard", "courses", "attendance", "gradebook", "announcements"],
  student: [
    "dashboard",
    "courses",
    "attendance",
    "grades",
    "timetable",
    "announcements",
    "fees",
    "profile",
  ],
};
