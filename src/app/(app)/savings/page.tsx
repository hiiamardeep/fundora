import type { Metadata } from "next";
import Link from "next/link";
import {
  Check,
  Flag,
  Pause,
  PiggyBank,
  Play,
  RotateCcw,
  Trophy,
  Undo2,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Panel } from "@/components/ui/Panel";
import { buttonClass } from "@/components/ui/Button";
import { ChallengesView } from "@/components/savings/ChallengesView";
import { requireUser } from "@/lib/auth";
import { getChallengeTheme } from "@/lib/challenges";
import { formatMoney } from "@/lib/money";
import { getChallengeHistory, getSavingsSummary, listChallenges, type ChallengeHistoryItem } from "@/lib/queries";

export const metadata: Metadata = { title: "Savings" };

function historyText(item: ChallengeHistoryItem, currency: string): string {
  const amount = formatMoney(item.amountMinor, currency);
  switch (item.action) {
    case "saved":
      return `Marked tile ${item.tilePosition ?? ""} saved (+${amount})`;
    case "unsaved":
      return `Reopened tile ${item.tilePosition ?? ""} (−${amount})`;
    case "completed":
      return "Completed the challenge";
    case "paused":
      return "Paused the challenge";
    case "resumed":
      return "Resumed the challenge";
    case "reset":
      return "Reset the board";
    default:
      return "Started the challenge";
  }
}

function HistoryIcon({ action }: { action: string }) {
  const common = { size: 13, strokeWidth: 2.2, "aria-hidden": true } as const;
  if (action === "saved") return <Check {...common} />;
  if (action === "unsaved") return <Undo2 {...common} />;
  if (action === "completed") return <Trophy {...common} />;
  if (action === "paused") return <Pause {...common} />;
  if (action === "resumed") return <Play {...common} />;
  if (action === "reset") return <RotateCcw {...common} />;
  return <Flag {...common} />;
}

export default async function SavingsPage() {
  const user = await requireUser();
  const currency = user.currency;
  const [challenges, summary, history] = await Promise.all([
    listChallenges(user.id),
    getSavingsSummary(user.id),
    getChallengeHistory(user.id, 10),
  ]);

  return (
    <div className="animate-rise-in">
      <PageHeader
        title="Savings challenges"
        subtitle="Turn saving into a game of small wins. Pick a target, tap tiles as you set money aside, and celebrate when the board is full."
      />

      <section className="card mb-6 p-4 sm:p-5" aria-label="Savings challenge summary">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="icon-badge h-12 w-12 shrink-0 bg-accent-soft text-accent-ink">
              <PiggyBank size={24} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
                Saved across challenges
              </p>
              <p className="num mt-0.5 truncate text-[27px] font-extrabold leading-tight text-ink sm:text-[31px]">
                {formatMoney(summary.totalSavedMinor, currency)}
              </p>
              <p className="mt-0.5 text-[11.5px] text-muted">
                Tracked separately from your income and expenses
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-3 gap-3 sm:gap-4">
            <div className="rounded-2xl bg-surface-2 px-3.5 py-3">
              <dt className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                Tiles saved
              </dt>
              <dd className="num mt-1 text-[19px] font-extrabold leading-none text-ink">
                {summary.tilesSaved}
                <span className="text-[13px] font-bold text-muted"> / {summary.tilesTotal}</span>
              </dd>
            </div>
            <div className="rounded-2xl bg-surface-2 px-3.5 py-3">
              <dt className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                Open
              </dt>
              <dd className="num mt-1 text-[19px] font-extrabold leading-none text-ink">
                {summary.activeCount}
              </dd>
            </div>
            <div className="rounded-2xl bg-surface-2 px-3.5 py-3">
              <dt className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                Completed
              </dt>
              <dd className="num mt-1 text-[19px] font-extrabold leading-none text-ink">
                {summary.completedCount}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <ChallengesView challenges={challenges} currency={currency} />

      {history.length > 0 && (
        <div className="mt-8">
          <Panel
            title="Recent challenge activity"
            subtitle="A running record of savings milestones across all your boards"
            action={
              <span className="icon-badge h-8 w-8 bg-surface-2 text-ink-2">
                <Trophy size={15} aria-hidden="true" />
              </span>
            }
          >
            <ul className="divide-y divide-line">
              {history.map((item) => {
                const theme = getChallengeTheme(item.theme);
                return (
                  <li key={item.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                    <span
                      className="icon-badge h-8 w-8 shrink-0"
                      style={{ background: theme.tileBg, color: theme.tileText, border: `1px solid ${theme.tileBorder}` }}
                    >
                      <HistoryIcon action={item.action} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-bold text-ink">
                        <Link href={`/savings/${item.challengeId}`} className="hover:underline hover:underline-offset-2">
                          {item.challengeName}
                        </Link>
                      </p>
                      <p className="truncate text-[11.5px] text-muted">{historyText(item, currency)}</p>
                      <time className="mt-0.5 block text-[10.5px] font-medium text-muted sm:hidden">{item.when}</time>
                    </div>
                    <time className="hidden shrink-0 text-[11px] font-medium text-muted sm:block">{item.when}</time>
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-[11.5px] leading-relaxed text-muted">
              Looking for classic goals instead?{" "}
              <Link href="/goals" className={buttonClass("ghost", "sm", "h-auto px-1.5 py-0.5 align-baseline text-[11.5px]")}>
                Visit Savings Goals
              </Link>
            </p>
          </Panel>
        </div>
      )}
    </div>
  );
}
