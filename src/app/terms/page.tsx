import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { Logo } from "@/components/ui/Logo";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms for using Fundora, a personal finance workspace.",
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

export default function TermsPage() {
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
            <FileText size={13} aria-hidden="true" /> Terms of Service
          </span>
          <h1 className="mt-4 font-display text-3xl font-extrabold tracking-[-0.035em] text-ink sm:text-4xl">
            Simple terms for using Fundora.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
            These terms describe the rules for using Fundora. By creating an account or using the
            app, you agree to them. Effective {EFFECTIVE_DATE}.
          </p>
        </div>

        <div className="card mt-6 space-y-7 rounded-[24px] p-6 sm:p-8">
          <Section title="The service">
            <p>
              Fundora is a personal finance workspace for recording income and expenses, planning
              budgets, tracking savings goals and challenges, and reviewing your own financial
              activity. Features may change or be improved over time.
            </p>
          </Section>

          <Section title="Not financial advice">
            <p>
              Fundora is a record-keeping and planning tool, not a bank, financial adviser or tax
              professional. Totals, insights and projections are based only on the information you
              enter and are provided for general informational purposes. Make important financial
              decisions with appropriate professional advice.
            </p>
          </Section>

          <Section title="Your account">
            <p>
              You are responsible for the activity in your account and for keeping your sign-in
              credentials secure. Provide accurate information when creating an account, and let us
              know if you believe your account has been accessed without authorization. You can
              delete your account at any time from Settings.
            </p>
          </Section>

          <Section title="Acceptable use">
            <p>
              Use Fundora lawfully and only for your own personal finance records or those you are
              authorized to manage. Do not attempt to disrupt the service, access another
              person&apos;s data, probe or bypass security controls, or use the app to store
              unlawful content.
            </p>
          </Section>

          <Section title="Your data">
            <p>
              You keep ownership of the information you enter. Our{" "}
              <Link
                href="/privacy"
                className="font-semibold text-accent-ink underline underline-offset-2"
              >
                Privacy Policy
              </Link>{" "}
              explains what we collect, how it is stored and how you can export or delete it.
            </p>
          </Section>

          <Section title="Availability and termination">
            <p>
              The service is provided on an &ldquo;as available&rdquo; basis, and we may suspend or
              discontinue it or an individual account for misuse or to protect the service. To the
              extent permitted by law, Fundora is not liable for indirect or consequential losses
              arising from use of the app.
            </p>
          </Section>

          <Section title="Changes and contact">
            <p>
              We may update these terms and will revise the effective date above when we do.
              Questions? Email{" "}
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
          <Link href="/privacy" className="underline underline-offset-2 hover:text-ink">
            Privacy Policy
          </Link>
        </footer>
      </main>
    </div>
  );
}
