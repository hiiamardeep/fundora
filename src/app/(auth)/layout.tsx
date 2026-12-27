import type { ReactNode } from "react";
import Link from "next/link";
import { Check, ShieldCheck, Wallet } from "lucide-react";
import { Logo } from "@/components/ui/Logo";

const TILES = [
  { label: "₹1,000", saved: true },
  { label: "₹500", saved: true },
  { label: "₹250", saved: true },
  { label: "₹1,000", saved: true },
  { label: "₹2,000", saved: true },
  { label: "₹500", saved: true },
  { label: "₹250", saved: true },
  { label: "₹500", saved: true },
  { label: "₹2,000", saved: true },
  { label: "₹1,000", saved: true },
  { label: "₹500", saved: true },
  { label: "₹1,000", saved: true },
  { label: "₹250", saved: false },
  { label: "₹2,000", saved: false },
  { label: "₹500", saved: false },
  { label: "₹250", saved: false },
];

const FEATURES = [
  "See every rupee — income, spending and savings in one calm view",
  "Set monthly budgets that nudge you before you overspend",
  "Turn savings goals into something you actually enjoy ticking off",
];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg lg:flex-row">
      {/* Brand panel */}
      <aside className="relative hidden w-[46%] max-w-[640px] shrink-0 overflow-hidden p-10 lg:flex lg:flex-col xl:p-14">
        <div className="absolute inset-0 bg-[linear-gradient(158deg,#09281f_0%,#0c3a2c_50%,#071c16_100%)]" />
        <div className="absolute -left-24 top-1/3 h-80 w-80 rounded-full bg-[#2fcf97]/20 blur-3xl" />
        <div className="absolute -right-16 -top-20 h-80 w-80 rounded-full bg-[#f6c445]/15 blur-3xl" />

        <div className="relative flex items-center justify-between">
          <Logo variant="light" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#b9e6d5]">
            <ShieldCheck size={13} aria-hidden="true" /> Private by design
          </span>
        </div>

        <div className="relative mt-14 max-w-md">
          <h2 className="font-display text-[34px] font-extrabold leading-[1.12] tracking-[-0.035em] text-white xl:text-[40px]">
            Money feels lighter when you can{" "}
            <span className="text-[#ffd65c]">see the whole picture.</span>
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-[#b9d3c8]">
            Fundora is a personal finance workspace for everyday people — track spending, plan
            your month, and celebrate every step of your savings journey.
          </p>
          <ul className="mt-7 space-y-3">
            {FEATURES.map((feature) => (
              <li key={feature} className="flex items-start gap-2.5 text-[14px] leading-snug text-[#dcece4]">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#34d399]/20 text-[#7fe9bd]">
                  <Check size={12} strokeWidth={2.6} aria-hidden="true" />
                </span>
                {feature}
              </li>
            ))}
          </ul>
        </div>

        {/* Decorative golden challenge board */}
        <div className="relative mt-auto pt-10">
          <div className="rounded-[26px] border border-white/10 bg-white/[0.06] p-4 backdrop-blur-sm">
            <div className="mb-3 flex items-center justify-between px-1">
              <div>
                <p className="font-display text-sm font-bold text-white">₹20,000 Savings Challenge</p>
                <p className="text-[11px] text-[#a9c4e6]">12 of 16 milestones saved</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ffd65c] px-2.5 py-1 text-[11px] font-bold text-[#1b2440]">
                <Wallet size={12} aria-hidden="true" /> 75%
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {TILES.map((tile, index) => (
                <div
                  key={index}
                  className={
                    tile.saved
                      ? "flex h-[52px] flex-col items-center justify-center rounded-xl border border-white/35 bg-gradient-to-br from-[#ffe07a] via-[#f8c63c] to-[#e7a80b] text-[#1b2440] shadow-[0_8px_16px_-10px_rgba(247,197,56,0.7)]"
                      : "flex h-[52px] flex-col items-center justify-center rounded-xl border border-[#ffd65c]/35 bg-white/[0.04] text-[#ffd65c]/80"
                  }
                >
                  {tile.saved ? (
                    <Check size={14} strokeWidth={3} aria-hidden="true" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-current opacity-60" />
                  )}
                  <span className="num mt-0.5 text-[11px] font-bold">{tile.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* Form panel */}
      <main className="relative flex flex-1 flex-col">
        <div className="flex items-center justify-between px-5 pt-5 sm:px-8 lg:hidden">
          <Logo />
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-8">
          <div className="w-full max-w-[420px]">{children}</div>
        </div>
        <footer className="px-5 pb-6 text-center text-xs leading-relaxed text-muted sm:px-8">
          <p>Your data lives in your own Fundora workspace. We never sell or share it.</p>
          <p className="mt-1 flex items-center justify-center gap-3">
            <Link href="/privacy" className="underline underline-offset-2 hover:text-ink">
              Privacy Policy
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/terms" className="underline underline-offset-2 hover:text-ink">
              Terms of Service
            </Link>
          </p>
        </footer>
      </main>
    </div>
  );
}
