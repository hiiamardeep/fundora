import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/ui/Logo";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Fundora collects, uses, stores and protects your account and financial data.",
};

const EFFECTIVE_DATE = "December 27, 2026";
const CONTACT_EMAIL = "hiiamardeep@gmail.com";

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-t border-line pt-6 first:border-t-0 first:pt-0">
      <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">{title}</h2>
      <div className="mt-2.5 space-y-3 text-sm leading-relaxed text-muted">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <div className="min-h-dvh bg-bg">
      <header className="border-b border-line bg-surface/80 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4 sm:px-8">
          <Logo />
          <Link href="/login" className="btn btn-secondary btn-sm">
            <ArrowLeft size={14} aria-hidden="true" />
            Back to sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="hero-soft rounded-[26px] p-6 sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/20 bg-accent-soft px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-accent-ink">
            <ShieldCheck size={13} aria-hidden="true" /> Privacy Policy
          </span>
          <h1 className="mt-4 font-display text-3xl font-extrabold tracking-[-0.035em] text-ink sm:text-4xl">
            Your money, your data, kept private.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
            Fundora is a personal finance workspace for tracking income, expenses, budgets and
            savings goals. This policy explains what information we collect, why we collect it,
            and how you can control it. Effective {EFFECTIVE_DATE}.
          </p>
        </div>

        <div className="card mt-6 space-y-7 rounded-[24px] p-6 sm:p-8">
          <Section title="Information we collect">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="font-semibold text-ink">Account information.</strong> When you
                create an account or sign in with Google, we receive your name, email address and
                Google account identifier. If you use email and password instead, we store your
                email and name and keep your password only as a salted cryptographic hash. We do
                not receive or store your Google password.
              </li>
              <li>
                <strong className="font-semibold text-ink">Financial information you enter.</strong>{" "}
                Categories, income and expense transactions, budgets, savings goals and challenge
                progress that you choose to save in your workspace.
              </li>
              <li>
                <strong className="font-semibold text-ink">Essential cookies.</strong> A session
                cookie keeps you signed in, and a short-lived OAuth state cookie protects the
                Google sign-in flow. We use these cookies only to operate the app.
              </li>
            </ul>
          </Section>

          <Section title="How we use information">
            <p>
              We use your information to authenticate you, provide and sync your personal finance
              workspace, keep the service secure, and respond when you contact us. We do not sell
              your personal or financial information, use it for advertising, or use Google user
              data for any purpose other than providing sign-in and the features you request.
            </p>
          </Section>

          <Section title="Where and how data is stored">
            <p>
              Account and financial records are stored in a managed PostgreSQL database hosted by
              Neon, and the application runs on Render. Data is transmitted over HTTPS. Passwords
              are hashed, session cookies are HttpOnly, and state-changing requests are protected
              against cross-site request forgery.
            </p>
            <p>
              Google sign-in is handled by Google OAuth. Google&apos;s handling of your Google
              account data is governed by Google&apos;s own privacy policy.
            </p>
          </Section>

          <Section title="Data retention and deletion">
            <p>
              We keep your data for as long as your Fundora account exists. You can delete your
              account from <strong className="font-semibold text-ink">Settings</strong> at any
              time; deletion removes your account and the categories, transactions, budgets, goals
              and challenge data associated with it, and signs you out everywhere. You can also
              export a copy of your data from Settings.
            </p>
          </Section>

          <Section title="Your choices">
            <p>
              You may update your profile, currency and notification preferences, change or set a
              password, export your data, or delete your account in Settings. You can also contact
              us to ask questions about this policy or request help with your data.
            </p>
          </Section>

          <Section title="Changes to this policy">
            <p>
              If we make material changes to how your data is handled, we will update this page
              and revise the effective date above.
            </p>
          </Section>

          <Section title="Contact">
            <p>
              Questions about privacy or your data? Email{" "}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="font-semibold text-accent-ink underline underline-offset-2"
              >
                {CONTACT_EMAIL}
              </a>
              .
            </p>
          </Section>
        </div>

        <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted">
          <span>© {new Date().getFullYear()} Fundora. Personal finance, made calm.</span>
          <Link href="/terms" className="underline underline-offset-2 hover:text-ink">
            Terms of Service
          </Link>
        </footer>
      </main>
    </div>
  );
}
