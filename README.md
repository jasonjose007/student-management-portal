# CampusFlow

Student management portal built with Next.js App Router, React, TypeScript, Tailwind CSS, Lucide, Recharts and Supabase. Requires Node.js 22.13+ (24 recommended), npm, and an isolated Supabase project. The sign-in page can render without credentials. Authenticated workflows require Supabase.

## Optional local sandbox

On a machine running Docker, install dependencies with `npm ci` and use `npm run local` to provision local Supabase with the initial migration, seed data, Auth and private Storage. The script creates a private .env.local for local demo use only and refuses to overwrite hosted settings. Run `npm run dev` and use http://localhost:3000/login. Stop the local database services using `npm run local:stop`. Never expose the sandbox ports or demo credentials on a public network. The demo credentials below apply to the unmodified local seed only.

## Connect Supabase

1. Create a project in the [Supabase dashboard](https://supabase.com/dashboard). Choose the region and protect the database password. Use a fresh project with the default Auth and Storage schemas and the default API row limit of 1,000.
2. In SQL Editor, execute [schema.sql](supabase/schema.sql) once as the project owner. This installs the application tables, triggers, role policies, functions and two private Storage buckets in a transaction. In Storage check that **avatars** is private with a 2 MB limit and JPEG, PNG and WebP enabled. **documents** is private with a 10 MB PDF limit. If you manage buckets manually, use New bucket with these exact names and settings before running the schema. Do not enable public access.
3. In Authentication disable public signups. Admins provision accounts through the portal. In URL Configuration set Site URL to http://localhost:3000 for development and add http://localhost:3000/auth/callback to Redirect URLs. Add the corresponding exact HTTPS callback and site URL when deploying. Keep the recovery email template's ConfirmationURL link and configure SMTP for real users. Open recovery links in the requesting browser to complete PKCE.
4. For an isolated demo only, run [seed.sql](supabase/seed.sql) once in SQL Editor. It creates Auth users, email identities and linked academic data. Never load the seed in a production project. The demo emails use a reserved domain and cannot receive mail.
5. For production, skip the seed. Create a confirmed user via Authentication → Users with a unique strong password, then run this SQL with the actual email. Verify exactly one row is returned.

```sql
insert into public.profiles(id,role,full_name,email)
select id,'admin','Campus Administrator',email from auth.users
where email='your-admin@your-institution.edu'
returning id;
```

6. Copy the project URL and keys from Project Settings → API Keys or the project's Connect dialog. Use the public anon key for the browser and service_role key only on the server. Keep the latter out of Git, client code, Docker build arguments and logs.

```sh
cp .env.example .env.local
npm ci
```

Set these values in .env.local before starting or building.

|Variable|Value|
|---|---|
|NEXT_PUBLIC_SUPABASE_URL|Project API URL|
|NEXT_PUBLIC_SUPABASE_ANON_KEY|Public anon key|
|SUPABASE_SERVICE_ROLE_KEY|Optional server-only key for account provisioning and deletion when using the direct Next.js handler|
|NEXT_PUBLIC_DEMO|false in production. true enables seeded account shortcuts for isolated demos|

```sh
npm run dev
```

Visit [sign in](http://localhost:3000/login). Restart after changing environment settings. Public variables are compiled into the client at build time.

## Hosted account management

The configured hosted project uses the deployed portal-accounts Supabase Edge Function. Leave SUPABASE_SERVICE_ROLE_KEY unset in Next.js for this mode. The Next.js route forwards the signed-in user token. The function verifies that token with Auth and checks the admin role in profiles before using its managed server credential. The shared handler validates input and only provisions or removes student and faculty accounts.

For a fresh project, either set the private server variable above or sign in to the Supabase CLI and run `npx supabase functions deploy portal-accounts --project-ref YOUR_PROJECT_REF` from this directory. Keep JWT verification enabled. For a local demo the setup script uses the local service key in Next.js. Keep real credentials out of source control.

## Demo credentials

All demo passwords are `CampusDemo!846`. Anyone with these credentials can change or delete demo records. Never store real data in a seeded project.

|Role|Email|Dashboard|
|---|---|---|
|Admin|admin@campus.example|/admin|
|Faculty|faculty1@campus.example through faculty3@campus.example|/faculty|
|Student|student1@campus.example through student10@campus.example|/student|

## Workflows

- Admins create departments first, then staff and students. Enter a course schedule including weekday, time and room. Assign a faculty member, create enrollments by academic year and use the student's name to open their detail page. Email and role identify an account and remain fixed during profile edits. Department deletion requires moving linked staff, students and courses first. Deleting a course removes its enrollments, marks, attendance and course notices. Deleting a student also removes their files, fees and academic records. Storage cleanup precedes Auth deletion and cannot be rolled back.
- Import UTF-8 CSV through Students → Import CSV. Use 1–500 records, at most 2 MB, ISO dates, department code or UUID, unique emails and rolls, and individual temporary passwords of 10–72 characters. Securely deliver credentials and delete the CSV after use. Check the preview before importing. Accounts are created sequentially. If a request fails, earlier records stay saved. Refresh before retrying a corrected file containing only the remaining rows.
- Faculty select course, academic year and date. Unmarked attendance defaults to present until changed. The preview includes that date, and saving upserts one row per enrollment and date. Present and late count as attended. Students below 75% receive a warning. The gradebook saves a complete roster of integer internal and semester marks. A batch supports up to 1,000 enrollments.
- Points and letters for totals of 90+, 80+, 70+, 60+, 50+, 40+ and lower are 10/O, 9/A+, 8/A, 7/B+, 6/B, 5/C and 0/F respectively. SGPA and CGPA weight recorded grades by course credits, including repeated enrollments. Dashboard active courses count all course records. Department attendance groups sessions by student department. Fees use INR and overdue display uses the UTC due date. Marking paid records a timestamp. No payment processor is required.
- Students can edit contact details, upload a photo and manage private PDFs under Profile. Reports and marksheets download in the browser. Use Print for the browser's print or PDF dialog. Built-in jsPDF fonts have limited Unicode coverage.
- Admin reports export directory and attendance CSV with formula escaping. Course announcements reach enrolled students. Department and role filters apply together when selected.

CSV header and sample row

```csv
full_name,email,phone,department_id,roll_number,batch_year,semester,date_of_birth,address,guardian_name,guardian_phone,password
Sara Roy,sara@campus.example,+919000000100,CS,CS202501,2025,3,2006-07-13,14 Lake Road,Sam Roy,+919000000101,ExampleOnly!293
```

## Verification and deployment

```sh
npm test
npx tsc --noEmit
npm audit --omit=dev
npm run build
```

The automated database test runs both SQL files on PGlite with local Auth and Storage table fixtures. It exercises real PostgreSQL constraints, RLS, contact updates, grade boundaries and course-specific writes. It does not exercise hosted Supabase services. Before rollout, test all three logins, unauthorized URLs, password recovery using a deliverable email, account creation and deletion, photo and PDF access, CSV imports, roster updates and reports against a staging project. Test the intended data volume. Pages aggregate relevant RLS-visible records in memory, including the full dataset for the admin dashboard.

### Docker

Install Docker with Compose v2, configure .env.local, then run

```sh
docker compose --env-file .env.local up --build -d
docker compose --env-file .env.local logs -f portal
docker compose --env-file .env.local down
```

The standalone Next.js container listens on port 3000 and runs as the node user. Supabase remains external. The final command stops the app. For a local standalone build without Docker, copy .next/static to .next/standalone/.next/static and run `node --env-file=.env.local .next/standalone/server.js`.

### Vercel

Import the GitHub repository as a Next.js project with the root directory unchanged. Use Node.js 24, default build settings and all four environment variables. Mark the service role key sensitive. Use separate Supabase projects for preview and production. Deploy, register the exact production URL and callback in Supabase, and retest recovery. Redeploy after changing public variables. Enable backups and access monitoring before admitting real student records.

## Code map

- src/app/[[...path]] resolves the role dashboards and child pages using the route lists in src/types. Middleware verifies Supabase sessions and role access. Server reads and the POST /api/portal handler use the user's session with RLS. The handler checks the table query parameter against the validated JSON command. Privileged access is scoped to admin user lifecycle operations.
- src/components contains the login, dashboards, forms, roster tools and exports. src/lib contains shared validation, calculations and Supabase clients. The auth callback exchanges the recovery code for cookies.
- supabase contains installation SQL and disposable demo data. tests contains the database integration suite.
