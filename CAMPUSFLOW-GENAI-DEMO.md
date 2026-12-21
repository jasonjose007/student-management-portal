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
