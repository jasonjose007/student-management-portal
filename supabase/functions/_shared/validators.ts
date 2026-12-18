import { z } from "zod";
const text = z.string().trim().min(1).max(150),
  id = z.uuid(),
  phone = z
    .string()
    .trim()
    .regex(/^[+0-9 ()-]{6,24}$/),
  address = z.string().trim().max(500),
  semester = z.coerce.number().int().min(1).max(8);
export const login = z.object({
  email: z.email(),
  password: z.string().min(1).max(128),
});
export const password = z.string().min(10).max(72);
export const contact = z.object({
  phone,
  address,
  avatar_url: z.string().max(180).nullable(),
});
const person = {
  full_name: text,
  email: z.email().toLowerCase(),
  phone,
  department_id: id,
};
export const forms = {
  students: z.object({
    ...person,
    roll_number: text,
    batch_year: z.coerce.number().int().min(1900).max(2200),
    semester,
    date_of_birth: z.iso
      .date()
      .refine((x) => Date.parse(x) < Date.now(), "Enter a past date"),
    address,
    guardian_name: text,
    guardian_phone: phone,
  }),
  faculty: z.object({ ...person, employee_id: text, designation: text }),
  departments: z.object({ name: text, code: text, hod_name: text }),
  courses: z.object({
    code: text,
    title: text,
    credits: z.coerce.number().int().min(1).max(30),
    semester,
    department_id: id,
    faculty_id: id.nullable(),
    schedule: text,
  }),
  enrollments: z.object({
    student_id: id,
    course_id: id,
    academic_year: z.string().regex(/^\d{4}-\d{2,4}$/, "Use YYYY-YY"),
  }),
  announcements: z.object({
    title: text,
    body: z.string().trim().min(1).max(5000),
    target_role: z.enum(["all", "student", "faculty"]),
    department_id: id.nullable(),
    course_id: id.nullable(),
  }),
  fees: z.object({
    student_id: id,
    title: text,
    amount: z.coerce.number().positive().max(9999999999.99).multipleOf(0.01),
    due_date: z.iso.date(),
    status: z.enum(["paid", "pending", "overdue"]),
  }),
};
export type Table = keyof typeof forms;
export const tables = Object.keys(forms) as Table[];
const mark = (max: number) =>
  z
    .union([z.number(), z.string().regex(/^\d+$/)])
    .pipe(z.coerce.number<string | number>().int().min(0).max(max));
export const batches = {
  grades: z
    .array(
      z.object({
        enrollment_id: id,
        internal_marks: mark(40),
        semester_marks: mark(60),
      }),
    )
    .min(1)
    .max(1000),
  attendance: z
    .array(
      z.object({
        enrollment_id: id,
        date: z.iso.date(),
        status: z.enum(["absent", "late", "present"]),
      }),
    )
    .min(1)
    .max(1000),
};
export const command = z.object({
  table: z.enum([...tables, "grades", "attendance", "contact"]),
  id: id.optional(),
  remove: z.boolean().optional(),
  data: z.unknown(),
  password: password.optional(),
});
