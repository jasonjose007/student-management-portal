# CampusFlow before and after GenAI

Career Essentials in Generative AI by Microsoft and LinkedIn · Completed December 19, 2026

CampusFlow uses LaMini-Flan-T5 in a browser worker. Microsoft Copilot is not embedded. First use needs a WASM-capable browser and about 260 MB of model assets. Warm the cache by generating once before presenting. If loading fails or a candidate is rejected, keep writing manually.

## No-login walkthrough

1. Open **/genai-demo**. The left panel is the original manual workflow. Edit the fictional lab details. Select **Generative-AI** to compare both panels.
2. Choose **Formal** → **View prompt · task and tone only** → **Generate AI draft**. Compare the prompt with your announcement. Review and edit the closing note, then choose **Add reviewed text to announcement**. The original details stay in place.
3. Select **Attendance reminder** → **Friendly** → **Generate AI draft**. Check the saved 72% and 75% threshold, edit the wording and choose **Copy reviewed reminder**.
4. Select **Report summary** → **Generate AI draft**. Verify CS at 18/25 and EE at 22/25 against the chart. The overall rate is 40/50 or 80%. CampusFlow counts late as attended. Review the generated request for colleagues to check the report, then **Copy reviewed summary**. Only the request is editable. CampusFlow attaches the verified figures separately.
5. Choose **Back to original**. Manual work remains in the demo until reload. No demo action saves or sends anything.

## Staff portal

Start on the original dashboard. Open the sidebar on mobile. Choose the purple **Generative-AI** box below **Sign out** and check the **With GenAI** badge. The same records and role permissions apply. **Back to original** reloads the current page, so finish any unsaved edits first.

- Admin or faculty → **Announcements** → **Add announcement**. Enter facts yourself. Review and add the generated note. Close without saving for the demonstration. Only the existing Save action publishes.
- Faculty → **Attendance** → select course and year → **Draft reminder** beside a saved result below 75%. Unsaved changes do not change the reminder.
- Admin → **Reports** → compare the department chart, verified summary and original attendance table. Generate, check and copy the summary. The model receives neither totals nor rows.
- Students retain the original portal. No model controls appear.

The worker receives only an approved task and tone. The prompt contains no names, credentials, grades, dates from forms, or attendance records. Generated wording may be wrong. Check tone and meaning before using it. The model cannot publish, save, calculate grades or change attendance.

## Practice one attendance email

Open /genai-demo → Attendance reminder → Generative-AI. The fictional student's saved attendance is 72%. Pick Friendly → Generate AI draft. Review the wording. Only a sentence matching one of two reviewed model outputs is eligible for email. Otherwise use Standard portal reminder. You can also skip the download and practice with the standard option immediately.

Select Preview email. Check the fictional recipient, neutral subject, private sign-in link and plain text. No percentages or course names go into the email. Tick the approval box → Capture test locally. The capture stays in this tab and disappears on leaving the task. It never calls the mail API.

## Faculty setup for a separately authorized pilot

Sending is off by default. Never use production data in previews. Run npm test for isolated PostgreSQL and fake transport checks. The migration is prepared only. Review and apply supabase/migrations/20261221000000_reminder.sql separately to an isolated project after the existing schema. Keep reminder_private outside exposed schemas.

1. Confirm the student controls the mailbox through an approved independent verification process. Existing administrator-created accounts can be auto-confirmed. Do not treat that flag alone as proof. Use the existing password reset flow for an authorized existing account. Never request a mailbox password.
2. A trusted database operator records the verified student UUID and exact current Auth address in reminder_private.verified (student, address) using bound parameters. Remove the entry on withdrawal or address change. The profile and confirmed Auth email must match. No verified entry means no preview or send.
3. Set server-only REMINDER_ORIGIN to the trusted HTTPS portal origin without a trailing slash and SUPABASE_SERVICE_ROLE_KEY for that isolated project. Never expose the service key to the browser. Preview without a sender first.
4. Only after approval of the mailbox, sender and wording, configure a verified Resend sender address in REMINDER_FROM and a send-only RESEND_API_KEY. Set REMINDER_ENABLED=true only in the intended environment. Leave previews disabled. No automatic sending is configured.
5. Faculty → Generative-AI → Attendance → select the course and year → Draft reminder below 75% → review wording → Preview email → verify recipient, subject and body → approve → Send one reminder. Preview expires after five minutes. A changed address or rate requires a fresh preview.
6. Provider acceptance does not confirm inbox delivery. Check provider activity and the authorized test inbox independently. On timeout or rejection, investigate before another attempt. A committed reservation blocks retries for 24 hours per enrollment even if delivery is uncertain. Faculty are limited to ten attempts per rolling hour. The private attempt ledger contains enrollment, actor and time only. Set an approved retention policy before rollout.

Implementation references include [Supabase getUser](https://supabase.com/docs/reference/javascript/auth-getuser), [RPC](https://supabase.com/docs/reference/javascript/rpc), [Resend send email](https://resend.com/docs/api-reference/emails/send-email) and [idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys).
