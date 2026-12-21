// Audited outputs of the pinned attendance model. Never forward arbitrary text.
export const choices = [
  "Please check your CampusFlow portal and contact your teacher if you need support.",
  "Attend your upcoming classes and ask your teacher for assistance if needed.",
  "Attend your upcoming classes and seek assistance from your teacher if needed.",
] as const;
export function message(choice: number, origin: string) {
  if (!Number.isInteger(choice) || !choices[choice])
    throw Error("Unknown wording");
  return {
    subject: "A message from CampusFlow",
    text:
      choices[choice] +
      "\n\nSign in to review your records privately.\n" +
      origin +
      "/login",
  };
}
