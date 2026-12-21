# CampusFlow: before and after the GenAI certificate

Course: **Career Essentials in Generative AI by Microsoft and LinkedIn**. The link to the course is a design connection, not a claim that CampusFlow embeds Microsoft Copilot: it runs the LaMini-FLAN-T5 model on your device.

| Workflow            | Before                                                                                              | After                                                                                                                                                                                                                                                     |
| ------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Attendance          | Faculty recorded attendance. CampusFlow calculated the percentage and flagged attendance below 75%. | Faculty can open a reminder for a student below 75% **using saved records only**. A local language model writes supportive wording; CampusFlow adds the saved percentage and existing threshold. The faculty member reviews and copies the draft.         |
| Announcements       | Staff typed a notice and used the existing Save action to publish it.                               | The model writes a short note to accompany the notice. Staff review or edit it, add it to the form, enter the actual dates and instructions, and decide whether to Save. Existing recipients and permissions are unchanged.                               |
| Privacy and control | Database rules and role permissions controlled access, grades, and writes.                          | The model receives only the task and tone. No names, IDs, grades, attendance values, existing announcement text or credentials go to it. The browser downloads model files; generation then runs locally. The model has no database or publishing access. |

## Presentation run-through

For a no-login presentation, open **/genai-demo**. It uses fictional records, has no save or send action, and runs the same model and review controls as the staff portal.

1. Use an isolated demo with synthetic data. On desktop Chrome, click Generate once before presenting so model downloads are cached.
2. Sign in as faculty and open **Attendance**. Pick a course and year with a saved row below 75%. Point out that the rightmost **Draft reminder** shows a saved figure even if you make an unsaved attendance edit.
3. Generate a friendly draft. Show the exact percentage above the draft, then edit and copy the reminder. Nothing is sent and no attendance record changes.
4. Open **Announcements**, start a notice and enter the title and factual details. Generate a formal note, review it, and use **Add reviewed text to announcement**. The notice is still a draft until you choose the existing Save action. You can close the form without publishing.
5. Show the student view separately. Neither drafting control is exposed to students. There is no AI API route.
6. Closing point: “CampusFlow still decides the facts using fixed rules. The new model helps staff communicate those facts; it does not calculate marks or make decisions.”

The first model load needs a working connection to Hugging Face and a WASM-capable browser. After caching, first inference speed is still device-dependent. Keep manual editing as the fallback; the app does not label a fixed template as AI. Compare actual time saved only after timing both workflows on identical demo examples.
