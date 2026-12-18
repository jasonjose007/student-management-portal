import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync, readFileSync } from "node:fs";
const file = ".env.local";
if (
  existsSync(file) &&
  !readFileSync(file, "utf8").startsWith("# CampusFlow local demo\n")
) {
  throw Error(
    "Existing .env.local preserved. Move it before switching to the local demo.",
  );
}
const run = (...args) =>
  execFileSync("supabase", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
console.log("Starting local Auth, Storage, PostgreSQL, REST API and Mailpit…");
run(
  "start",
  "-x",
  "studio,logflare,vector,realtime,supavisor,edge-runtime,imgproxy,postgres-meta",
);
const env = Object.fromEntries(
  run("status", "-o", "env")
    .split("\n")
    .flatMap((line) => {
      const match = line.match(/^(\w+)="([^"]*)"$/);
      return match ? [[match[1], match[2]]] : [];
    }),
);
if (
  !env.API_URL?.startsWith("http://127.0.0.1:") ||
  !env.ANON_KEY ||
  !env.SERVICE_ROLE_KEY
)
  throw Error("Missing local Supabase settings");
writeFileSync(
  file,
  [
    "# CampusFlow local demo",
    "NEXT_PUBLIC_SUPABASE_URL=" + env.API_URL,
    "NEXT_PUBLIC_SUPABASE_ANON_KEY=" + env.ANON_KEY,
    "SUPABASE_SERVICE_ROLE_KEY=" + env.SERVICE_ROLE_KEY,
    "NEXT_PUBLIC_DEMO=true",
    "",
  ].join("\n"),
  { mode: 0o600 },
);
console.log("Local environment configured. Run npm run dev.");
