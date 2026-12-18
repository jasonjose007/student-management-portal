"use client";
import {
  GraduationCap,
  Sun,
  Moon,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { browser } from "@/lib/supabase/client";
import { login, password } from "@/lib/validators";
import { useState, useEffect } from "react";
export function Theme() {
  return (
    <button
      className="theme"
      title="Toggle light and dark mode"
      onClick={() => {
        localStorage.theme = document.documentElement.classList.toggle("light")
          ? "light"
          : "dark";
      }}
    >
      <Sun />
      <Moon />
    </button>
  );
}
export function Brand() {
  return (
    <strong className="brand">
      <GraduationCap size={35} strokeWidth={2.2} />
      CampusFlow
    </strong>
  );
}
function Landscape() {
  let seed = 748;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return (
    <svg
      className="scene"
      viewBox="0 0 1600 1000"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          {["#080e29", "#192658", "#494a99", "#aa78bc", "#ffada2"].map(
            (c, i) => (
              <stop key={c} offset={i / 4} stopColor={c} />
            ),
          )}
        </linearGradient>
        <linearGradient id="lake" x2="0" y2="1">
          <stop stopColor="#c387b4" />
          <stop offset=".24" stopColor="#665b9c" />
          <stop offset="1" stopColor="#141d44" />
        </linearGradient>
        <radialGradient id="glow">
          <stop stopColor="#f5d4ff" stopOpacity=".36" />
          <stop offset="1" stopColor="#edbeff" stopOpacity="0" />
        </radialGradient>
        <g id="pine">
          <path d="M-1 0L0 -100L2 0Z M0 -100L-6 -78L-3 -80L-10 -65L-5 -68L-14 -50L-7 -53L-17 -35L-9 -39L-21 -17L-13 -21L-23 -6L0 -10L21 -5L13 -20L19 -17L9 -38L16 -34L7 -55L13 -51L5 -68L10 -65L3 -81L6 -78Z" />
        </g>
      </defs>
      <path fill="url(#sky)" d="M0 0H1600V680H0Z" />
      {Array.from({ length: 340 }, (_, i) => (
        <circle
          key={i}
          cx={rand() * 1600}
          cy={rand() * 515}
          r={rand() * 1.35 + 0.25}
          fill="white"
          opacity={rand() * 0.8 + 0.2}
        />
      ))}
      <circle cx="330" cy="278" r="210" fill="url(#glow)" />
      <circle cx="330" cy="278" r="55" fill="#ffefda" />
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          d={`M${1200 + i * 130} ${235 - i * 52}l-124 53 104 -47Z`}
          fill="#ddd9ff"
          opacity=".56"
        />
      ))}
      <path
        fill="#7163a2"
        d="M0 502L115 428 184 479 245 450 369 539 480 463 803 596 1109 516 1192 462 1244 498 1373 389 1479 472 1600 435V680H0Z"
      />
      <path
        fill="#c38db9"
        d="M1373 389L1244 498 1325 454 1312 479 1360 428 1407 459Z M115 428L184 479 141 457 157 481Z"
      />
      <path
        fill="#454584"
        d="M0 416L88 492 158 508 262 586 465 532 724 630 1111 569 1241 527 1316 556 1467 455 1600 506V680H0Z"
      />
      <path fill="url(#lake)" d="M0 660H1600V1000H0Z" />
      {Array.from({ length: 250 }, (_, i) => (
        <rect
          key={i}
          x={rand() * 1600}
          y={660 + rand() * 295}
          width={rand() * 120}
          height={rand() * 2}
          fill="#ffbfd9"
          opacity={rand() * 0.35}
        />
      ))}
      {["#303469", "#1a2450", "#101938", "#080f26"].map((fill, k) => {
        const ridge = Array.from({ length: 261 }, (_, i) => {
          const x = i * 6.2;
          return [
            x,
            668 +
              k * 111 -
              (1 + Math.cos(x / 255)) * (80 + k * 10) +
              Math.sin(x / 69 + k) * 18 +
              rand() * 5,
          ];
        });
        return (
          <g fill={fill} key={k}>
            <polygon
              points={ridge.join(" ") + " 1612,1050 0,1050"}
              style={{
                clipPath:
                  k < 3
                    ? "polygon(0 0,100% 0,100% " +
                      (680 + k * 64) +
                      "px,0 " +
                      (680 + k * 64) +
                      "px)"
                    : undefined,
              }}
            />
            {ridge.map(([x, y], i) => {
              const s =
                (0.08 + rand() * 0.22) *
                (1 + k * k * 0.65) *
                (k === 3 && Math.min(x, 1600 - x) < 180 ? 2 : 1);
              return y < 672 + k * 64 ? (
                <use
                  key={i}
                  href="#pine"
                  transform={`translate(${x} ${y + 5}) scale(${s * 0.74} ${s})`}
                />
              ) : null;
            })}
          </g>
        );
      })}
    </svg>
  );
}
export default function Auth({ mode }: { mode: string }) {
  const sign = mode === "login",
    forgot = mode === "forgot-password";
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<{ email: string; password: string }>();
  const [show, toggle] = useState(false),
    [error, set] = useState(""),
    [done, message] = useState("");
  useEffect(() => {
    if (forgot && location.search.includes("expired=1"))
      set("This link is invalid or expired. Request another email.");
  }, [forgot]);
  async function submit(values: { email: string; password: string }) {
    set("");
    message("");
    try {
      if (
        !process.env.NEXT_PUBLIC_SUPABASE_URL ||
        !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      )
        throw Error("Connect Supabase in .env.local to enable authentication.");
      const db = browser();
      if (sign) {
        const { error } = await db.auth.signInWithPassword(login.parse(values));
        if (error) throw error;
        const role = await db.rpc("portal_role");
        if (!role.data)
          throw Error(
            "No portal profile assigned. Contact your administrator.",
          );
        location.assign("/" + role.data);
      } else if (forgot) {
        const { error } = await db.auth.resetPasswordForEmail(
          login.shape.email.parse(values.email),
          { redirectTo: location.origin + "/auth/callback" },
        );
        if (error) throw error;
        message("Check your email. Open the reset link in this browser.");
      } else {
        const { error } = await db.auth.updateUser({
          password: password.parse(values.password),
        });
        if (error) throw error;
        await db.auth.signOut();
        location.assign("/login");
      }
    } catch (e) {
      set(
        e instanceof Error && e.name !== "ZodError"
          ? e.message
          : "Check your email or password. New passwords need 10–72 characters.",
      );
    }
  }
  return (
    <main className="entry">
      <Landscape />
      <header>
        <Brand />
        <Theme />
      </header>
      <form className="login" onSubmit={handleSubmit(submit)}>
        <div className="emblem">
          <GraduationCap size={38} />
        </div>
        <h1>
          {sign
            ? "Welcome back"
            : forgot
              ? "Forgot password?"
              : "Reset password"}
        </h1>
        <p>
          {sign
            ? "Sign in to your student management portal"
            : forgot
              ? "Enter your email to receive a reset link."
              : "Choose a new password of 10–72 characters."}
        </p>
        {(sign || forgot) && (
          <label>
            Email address
            <div className="field">
              <Mail />
              <input
                required
                type="email"
                autoComplete="email"
                placeholder="Enter your email"
                {...register("email")}
              />
            </div>
          </label>
        )}
        {!forgot && (
          <label>
            {sign ? "Password" : "New password"}
            <div className="field">
              <LockKeyhole />
              <input
                required
                type={show ? "text" : "password"}
                autoComplete={sign ? "current-password" : "new-password"}
                placeholder="Enter your password"
                {...register("password")}
              />
              <button
                type="button"
                title={show ? "Hide password" : "Show password"}
                onClick={() => toggle(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
        )}
        {sign && (
          <a className="forgot" href="/forgot-password">
            Forgot password?
          </a>
        )}
        {error && <p role="alert">{error}</p>}
        {done && <p>{done}</p>}
        <button className="primary w-full" disabled={isSubmitting}>
          {isSubmitting
            ? "Please wait…"
            : sign
              ? "Sign in"
              : forgot
                ? "Send reset link"
                : "Update password"}{" "}
          <ArrowRight size={19} />
        </button>
        {!sign ? (
          <a className="block mt-5" href="/login">
            Back to sign in
          </a>
        ) : (
          <div className="secure">
            <ShieldCheck size={17} /> Secure access for students, faculty &
            admins
          </div>
        )}
        {process.env.NEXT_PUBLIC_DEMO === "true" && sign && (
          <div className="flex justify-center mt-4">
            {["admin", "faculty1", "student1"].map((r) => (
              <button
                type="button"
                key={r}
                onClick={() =>
                  submit({
                    email: r + "@campus.example",
                    password: "CampusDemo!846",
                  })
                }
              >
                {r.replace("1", "")}
              </button>
            ))}
          </div>
        )}
      </form>
    </main>
  );
}
