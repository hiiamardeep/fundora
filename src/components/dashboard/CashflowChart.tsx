import { formatMoney } from "@/lib/money";
import { monthLabel } from "@/lib/dates";
import type { MonthPoint } from "@/lib/types";

export function CashflowChart({
  series,
  currency,
  highlightMonth,
}: {
  series: MonthPoint[];
  currency: string;
  highlightMonth?: string;
}) {
  const max = Math.max(1, ...series.map((p) => Math.max(p.incomeMinor, p.expenseMinor)));
  const hasData = series.some((p) => p.incomeMinor > 0 || p.expenseMinor > 0);

  const barHeight = (value: number) => {
    if (value <= 0) return "0%";
    // Keep tiny values visible while staying proportionate.
    return `${Math.max(3, Math.round((value / max) * 100))}%`;
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] font-semibold text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true" /> Income
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--expense)]" aria-hidden="true" /> Expenses
        </span>
        {hasData && (
          <span className="ml-auto rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-muted">
            Peak {formatMoney(max, currency, { compact: true })}
          </span>
        )}
      </div>

      {!hasData ? (
        <div className="flex h-[212px] flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface-2/50 px-4 text-center">
          <p className="text-[13px] font-semibold text-ink-2">No cashflow to chart yet</p>
          <p className="mt-1 text-xs text-muted">
            Add your first income or expense and the last six months will come to life here.
          </p>
        </div>
      ) : (
        <div>
          <div className="flex h-[212px] items-stretch gap-2 sm:gap-4" role="img" aria-label="Income and expenses over the last six months">
            {series.map((point, index) => {
              const current = point.month === highlightMonth;
              return (
                <div key={point.month} className="group relative flex min-w-0 flex-1 flex-col justify-end">
                  {/* hover/focus detail */}
                  <div className="pointer-events-none absolute -top-1 left-1/2 z-10 hidden w-max -translate-x-1/2 -translate-y-full rounded-xl border border-line bg-surface px-2.5 py-2 text-[11px] font-medium text-ink shadow-[var(--shadow-pop)] group-hover:block">
                    <p className="font-display text-xs font-bold">{monthLabel(point.month, "long")}</p>
                    <p className="mt-1 text-accent">Income {formatMoney(point.incomeMinor, currency)}</p>
                    <p className="text-expense">Expenses {formatMoney(point.expenseMinor, currency)}</p>
                  </div>

                  <div className="flex h-full items-end justify-center gap-1.5 rounded-xl bg-surface-2/60 px-1.5 pb-0 pt-3 transition-colors group-hover:bg-surface-2 sm:gap-2.5">
                    <div
                      className="animate-bar-rise w-[38%] max-w-[26px] rounded-t-lg bg-gradient-to-t from-[var(--accent-strong)] to-[var(--accent)] transition-all duration-500"
                      style={{ height: barHeight(point.incomeMinor), animationDelay: `${index * 65}ms` }}
                      title={`${monthLabel(point.month, "long")} income ${formatMoney(point.incomeMinor, currency)}`}
                    />
                    <div
                      className="animate-bar-rise w-[38%] max-w-[26px] rounded-t-lg bg-gradient-to-t from-[#b9343a] to-[#e26a6d] transition-all duration-500 dark:from-[#e05a5f] dark:to-[#f79a9d]"
                      style={{ height: barHeight(point.expenseMinor), animationDelay: `${index * 65 + 90}ms` }}
                      title={`${monthLabel(point.month, "long")} expenses ${formatMoney(point.expenseMinor, currency)}`}
                    />
                  </div>
                  <p
                    className={
                      current
                        ? "mt-2 text-center text-[11px] font-bold text-ink"
                        : "mt-2 text-center text-[11px] font-semibold text-muted"
                    }
                  >
                    {monthLabel(point.month, "short")}
                    {current && <span className="sr-only"> (this month)</span>}
                  </p>
                </div>
              );
            })}
          </div>
          <table className="sr-only">
            <caption>Monthly income and expenses</caption>
            <thead>
              <tr>
                <th>Month</th>
                <th>Income</th>
                <th>Expenses</th>
                <th>Net saved</th>
              </tr>
            </thead>
            <tbody>
              {series.map((point) => (
                <tr key={point.month}>
                  <td>{monthLabel(point.month, "long")}</td>
                  <td>{formatMoney(point.incomeMinor, currency)}</td>
                  <td>{formatMoney(point.expenseMinor, currency)}</td>
                  <td>{formatMoney(point.netMinor, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
