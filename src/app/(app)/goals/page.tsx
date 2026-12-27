import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { GoalsBoard } from "@/components/goals/GoalsBoard";
import { requireUser } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { listGoals } from "@/lib/queries";

export const metadata: Metadata = { title: "Savings Goals" };

export default async function GoalsPage() {
  const user = await requireUser();
  const goals = await listGoals(user.id);
  const currency = user.currency;

  const open = goals.filter((g) => !g.completed);
  const completed = goals.filter((g) => g.completed);
  const openTarget = open.reduce((sum, g) => sum + g.targetMinor, 0);
  const openSaved = open.reduce((sum, g) => sum + g.savedMinor, 0);
  const totalSaved = goals.reduce((sum, g) => sum + g.savedMinor, 0);
  const totalTarget = goals.reduce((sum, g) => sum + g.targetMinor, 0);
  const overallPct = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;

  return (
    <div className="animate-rise-in">
      <PageHeader
        title="Savings goals"
        subtitle="Big things, broken into steady steps. Name what you're saving for, add money as you go and watch each goal fill up."
      />

      {goals.length > 0 && (
        <section
          aria-label="Savings goals summary"
          className="card mb-6 grid grid-cols-2 gap-4 p-4 sm:p-5 lg:grid-cols-4"
        >
          <div className="min-w-0">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted">
              Saved across goals
            </p>
            <p className="num mt-1 truncate text-[22px] font-extrabold leading-tight text-ink sm:text-[25px]">
              {formatMoney(totalSaved, currency)}
            </p>
            <p className="mt-0.5 text-[11.5px] text-muted">of {formatMoney(totalTarget, currency)} in targets</p>
          </div>
          <div className="min-w-0">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted">
              Overall progress
            </p>
            <p className="num mt-1 truncate text-[22px] font-extrabold leading-tight text-ink sm:text-[25px]">
              {overallPct}%
            </p>
            <div
              role="progressbar"
              aria-label="Overall goals progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.min(100, Math.max(0, overallPct))}
              className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-3"
            >
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-700 ease-out"
                style={{ width: `${Math.min(100, Math.max(0, overallPct))}%` }}
              />
            </div>
          </div>
          <div className="min-w-0">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted">
              Still to save
            </p>
            <p className="num mt-1 truncate text-[22px] font-extrabold leading-tight text-ink sm:text-[25px]">
              {formatMoney(Math.max(0, openTarget - openSaved), currency)}
            </p>
            <p className="mt-0.5 text-[11.5px] text-muted">
              across {open.length} active {open.length === 1 ? "goal" : "goals"}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted">
              Goals reached
            </p>
            <p className="num mt-1 truncate text-[22px] font-extrabold leading-tight text-accent-ink sm:text-[25px]">
              {completed.length}
            </p>
            <p className="mt-0.5 text-[11.5px] text-muted">
              of {goals.length} {goals.length === 1 ? "goal" : "goals"} completed
            </p>
          </div>
        </section>
      )}

      <GoalsBoard goals={goals} currency={currency} />

      <p className="mt-6 rounded-2xl bg-surface-2 px-4 py-3 text-[12px] leading-relaxed text-muted">
        Savings goals are kept separate from your income and expense ledger, so adding money to a
        goal never changes your Available Balance, budgets or reports. Pair them with a{" "}
        <Link href="/savings" className="link">
          savings challenge
        </Link>{" "}
        for a more playful way to save.
      </p>
    </div>
  );
}
