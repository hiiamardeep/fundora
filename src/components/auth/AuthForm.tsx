"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CircleAlert,
  Eye,
  EyeOff,
  LoaderCircle,
  Lock,
  Mail,
  Sparkles,
  UserRound,
} from "lucide-react";
import { Button, buttonClass } from "@/components/ui/Button";
import { apiFetch, errorMessage } from "@/lib/client";

type Mode = "login" | "register";

export function AuthForm({ mode, initialError = null }: { mode: Mode; initialError?: string | null }) {
  const router = useRouter();
  const isLogin = mode === "login";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const busy = submitting || demoLoading;

  const goToApp = () => {
    router.replace("/dashboard");
    router.refresh();
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setSubmitting(true);
    try {
      if (isLogin) {
        await apiFetch("/api/auth/login", { method: "POST", body: { email, password } });
      } else {
        await apiFetch("/api/auth/register", { method: "POST", body: { name, email, password } });
      }
      goToApp();
    } catch (err) {
      setError(errorMessage(err));
      setSubmitting(false);
    }
  }

  async function handleDemo() {
    if (busy) return;
    setError(null);
    setDemoLoading(true);
    try {
      await apiFetch("/api/auth/demo", { method: "POST" });
      goToApp();
    } catch (err) {
      setError(errorMessage(err));
      setDemoLoading(false);
    }
  }

  return (
    <div className="animate-rise-in">
      <div className="mb-7">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-accent-ink">
          {isLogin ? "Welcome back" : "Start fresh"}
        </span>
        <h1 className="mt-3 font-display text-[30px] font-extrabold leading-tight tracking-[-0.035em] text-ink sm:text-[34px]">
          {isLogin ? "Sign in to Fundora" : "Create your Fundora account"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {isLogin
            ? "Pick up right where you left off — your money snapshot is waiting."
            : "Track spending, set budgets and make saving feel like a win. Free and private."}
        </p>
      </div>

      <div className="card p-5 sm:p-6">
        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-2xl border border-danger/25 bg-danger-soft px-3.5 py-3 text-[13px] font-medium leading-snug text-danger"
          >
            <CircleAlert size={17} className="mt-px shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <a
          href="/api/auth/google"
          aria-disabled={busy}
          onClick={(event) => {
            if (busy) event.preventDefault();
          }}
          className={`${buttonClass("primary", "lg", "w-full")}${busy ? " pointer-events-none opacity-60" : ""}`}
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white">
            <GoogleMark />
          </span>
          Continue with Google
        </a>

        <div className="my-5 flex items-center gap-3">
          <span className="h-px flex-1 bg-line" />
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
            or use email
          </span>
          <span className="h-px flex-1 bg-line" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {!isLogin && (
            <div>
              <label htmlFor="name" className="label">
                Full name
              </label>
              <div className="relative">
                <UserRound
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  id="name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={60}
                  placeholder="Riya Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input pl-10"
                  disabled={busy}
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="email" className="label">
              Email address
            </label>
            <div className="relative">
              <Mail
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input pl-10"
                disabled={busy}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="label">
                Password
              </label>
              {!isLogin && (
                <span className="mb-1.5 text-[11.5px] text-muted">At least 8 characters</span>
              )}
            </div>
            <div className="relative">
              <Lock
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={isLogin ? "current-password" : "new-password"}
                required
                minLength={isLogin ? 1 : 8}
                maxLength={100}
                placeholder={isLogin ? "Enter your password" : "Create a strong password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input px-10"
                disabled={busy}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted transition hover:bg-surface-3 hover:text-ink"
              >
                {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              </button>
            </div>
          </div>

          <Button type="submit" size="lg" variant="secondary" className="mt-1 w-full" disabled={busy}>
            {submitting ? (
              <>
                <LoaderCircle size={17} className="animate-spin" aria-hidden="true" />
                {isLogin ? "Signing in…" : "Creating account…"}
              </>
            ) : (
              <>
                {isLogin ? "Sign in" : "Create free account"}
                <ArrowRight size={17} aria-hidden="true" />
              </>
            )}
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <span className="h-px flex-1 bg-line" />
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">or</span>
          <span className="h-px flex-1 bg-line" />
        </div>

        <button
          type="button"
          onClick={handleDemo}
          disabled={busy}
          className={buttonClass("soft", "lg", "w-full")}
        >
          {demoLoading ? (
            <>
              <LoaderCircle size={17} className="animate-spin" aria-hidden="true" />
              Preparing your demo…
            </>
          ) : (
            <>
              <Sparkles size={17} aria-hidden="true" />
              Explore the live demo
            </>
          )}
        </button>
        <p className="mt-2.5 text-center text-[12px] leading-relaxed text-muted">
          A fresh sandbox with 6 months of sample data. No sign-up needed.
        </p>
      </div>

      <p className="mt-6 text-center text-sm text-muted">
        {isLogin ? "New to Fundora?" : "Already have an account?"}{" "}
        <Link href={isLogin ? "/register" : "/login"} className="link">
          {isLogin ? "Create an account" : "Sign in instead"}
        </Link>
      </p>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" className="shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.4 5.4 0 0 1-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29a7.2 7.2 0 0 1 0-4.58V6.62H1.29a12 12 0 0 0 0 10.76l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.69 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75Z"
      />
    </svg>
  );
}
