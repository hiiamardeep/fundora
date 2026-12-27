"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  CircleCheck,
  LoaderCircle,
  Pencil,
  Plus,
  Sparkles,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/providers/ToastProvider";
import { apiFetch, errorMessage } from "@/lib/client";
import { GOAL_COLORS, GOAL_ICONS, goalColorHex } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { formatDate, isValidDateStr, todayStr } from "@/lib/dates";
import { clampPct, formatMoney, minorToInput, parseAmount, sanitizeAmountInput } from "@/lib/money";
import type { Goal, GoalEntry } from "@/lib/types";

function softColor(hex: string, pct = 16): string {
  return `color-mix(in srgb, ${hex} ${pct}%, transparent)`;
}

/* ------------------------------ goal form modal ----------------------------- */

function GoalFormModal({
  onClose,
  goal,
  currency,
}: {
  onClose: () => void;
  goal: Goal | null;
  currency: string;
}) {
  const router = useRouter();
  const toast = useToast();

  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(goal ? minorToInput(goal.targetMinor) : "");
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? "");
  const [icon, setIcon] = useState(goal?.icon ?? "🎯");
  const [color, setColor] = useState(goal?.color ?? "emerald");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const hex = goalColorHex(color);
  const parsed = parseAmount(target);
  const previewName = name.trim() || "Your new goal";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);

    if (name.trim().length < 2) {
      setError("Give your goal a name of at least 2 characters.");
      return;
    }
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    if (targetDate && !isValidDateStr(targetDate)) {
      setError("Choose a valid target date, or leave it blank.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        target,
        targetDate: targetDate || null,
        icon,
        color,
      };
      if (goal) {
        await apiFetch(`/api/goals/${goal.id}`, { method: "PATCH", body: payload });
        toast.success(`"${name.trim()}" updated.`);
      } else {
        await apiFetch("/api/goals", { method: "POST", body: payload });
        toast.success(`Goal "${name.trim()}" created. Time to start saving!`);
      }
      router.refresh();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={() => {
        if (!saving) onClose();
      }}
      title={goal ? "Edit savings goal" : "New savings goal"}
      description={
        goal
          ? "Adjust the name, target, date or look of this goal."
          : "Give your goal a name, an amount and (optionally) a date to aim for."
      }
      size="lg"
      closeDisabled={saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="goal-form" disabled={saving}>
            {saving ? (
              <>
                <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> Saving…
              </>
            ) : goal ? (
              "Save changes"
            ) : (
              "Create goal"
            )}
          </Button>
        </>
      }
    >
      <form id="goal-form" onSubmit={handleSubmit} className="space-y-4 pb-1" noValidate>
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[13px] font-medium leading-snug text-danger"
          >
            <CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Live preview */}
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2/60 p-3.5">
          <span
            className="icon-badge h-12 w-12 text-[24px]"
            style={{ background: softColor(hex, 20) }}
            aria-hidden="true"
          >
            {icon}
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-[15px] font-extrabold text-ink">{previewName}</p>
            <p className="mt-0.5 truncate text-[12px] text-muted">
              Target {parsed.ok ? formatMoney(parsed.minor, currency) : formatMoney(0, currency)}
              {targetDate ? ` · by ${formatDate(targetDate, "medium")}` : " · no deadline"}
            </p>
          </div>
        </div>

        <div>
          <label htmlFor="goal-name" className="label">
            Goal name
          </label>
          <input
            id="goal-name"
            data-autofocus
            type="text"
            maxLength={50}
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={saving}
            placeholder="e.g. Emergency fund, Japan trip, New laptop"
            className="input"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="goal-target" className="label">
              Target amount
            </label>
            <div
              className={cn(
                "flex items-center gap-1.5 rounded-xl border bg-surface px-3 transition focus-within:border-accent focus-within:shadow-[var(--ring)]",
                target.length > 0 && !parsed.ok ? "border-danger" : "border-line-strong",
              )}
            >
              <span className="shrink-0 text-[13px] font-bold text-muted" aria-hidden="true">
                {currency}
              </span>
              <input
                id="goal-target"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="e.g. 30000"
                value={target}
                onChange={(e) => setTarget(sanitizeAmountInput(e.target.value))}
                disabled={saving}
                className="num h-[40px] w-full min-w-0 bg-transparent text-[15px] font-bold text-ink outline-none placeholder:font-medium placeholder:text-muted/50"
              />
            </div>
            {target.length > 0 && !parsed.ok && (
              <p className="mt-1 text-[12px] font-medium text-danger">{parsed.error}</p>
            )}
          </div>

          <div>
            <label htmlFor="goal-date" className="label">
              Target date <span className="font-normal text-muted">(optional)</span>
            </label>
            <div className="relative">
              <CalendarDays
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="goal-date"
                type="date"
                value={targetDate}
                min="2000-01-01"
                max="2100-12-31"
                onChange={(e) => setTargetDate(e.target.value)}
                disabled={saving}
                className="input pl-10"
              />
            </div>
            {targetDate && (
              <button
                type="button"
                onClick={() => setTargetDate("")}
                className="btn btn-ghost btn-sm mt-1.5 h-7 px-2 text-[11.5px]"
              >
                Remove date
              </button>
            )}
          </div>
        </div>

        <fieldset>
          <legend className="label">Icon</legend>
          <div className="grid grid-cols-8 gap-1.5">
            {GOAL_ICONS.map((item) => {
              const active = icon === item;
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={active}
                  aria-label={`Icon ${item}`}
                  onClick={() => setIcon(item)}
                  disabled={saving}
                  className={cn(
                    "flex aspect-square items-center justify-center rounded-xl border text-[20px] transition",
                    active
                      ? "border-accent bg-accent-soft shadow-[0_0_0_1px_var(--accent)]"
                      : "border-line bg-surface hover:border-line-strong hover:bg-surface-2",
                  )}
                >
                  <span aria-hidden="true">{item}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="label">Accent colour</legend>
          <div className="flex flex-wrap gap-2.5">
            {GOAL_COLORS.map((item) => {
              const active = color === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  aria-label={item.label}
                  title={item.label}
                  onClick={() => setColor(item.key)}
                  disabled={saving}
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-full border-2 transition",
                    active ? "scale-110" : "border-transparent hover:scale-105",
                  )}
                  style={{
                    background: item.hex,
                    boxShadow: active ? `0 0 0 2px var(--surface), 0 0 0 4px ${item.hex}` : undefined,
                  }}
                >
                  {active && <Check size={16} strokeWidth={3} className="text-white" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}

/* ------------------------------ entry form modal ----------------------------- */

function EntryModal({
  onClose,
  goal,
  currency,
}: {
  onClose: () => void;
  goal: Goal;
  currency: string;
}) {
  const router = useRouter();
  const toast = useToast();

  const [direction, setDirection] = useState<"contribution" | "withdrawal">("contribution");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => todayStr());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const parsed = parseAmount(amount);
  const isContribution = direction === "contribution";
  const willComplete =
    isContribution && parsed.ok && goal.savedMinor < goal.targetMinor && goal.savedMinor + parsed.minor >= goal.targetMinor;
  const remainingToGoal = Math.max(0, goal.targetMinor - goal.savedMinor);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);

    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    if (!isContribution && parsed.minor > goal.savedMinor) {
      setError(
        goal.savedMinor <= 0
          ? "Nothing has been saved in this goal yet, so there's nothing to withdraw."
          : `You can withdraw up to ${formatMoney(goal.savedMinor, currency)} — the amount saved in this goal so far.`,
      );
      return;
    }
    if (!isValidDateStr(date)) {
      setError("Choose a valid date.");
      return;
    }

    setSaving(true);
    try {
      await apiFetch(`/api/goals/${goal.id}/entries`, {
        method: "POST",
        body: { amount, direction, date, note: note.trim() },
      });
      toast.success(
        isContribution
          ? `${formatMoney(parsed.minor, currency)} added to ${goal.name}.`
          : `${formatMoney(parsed.minor, currency)} withdrawn from ${goal.name}.`,
      );
      router.refresh();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={() => {
        if (!saving) onClose();
      }}
      title={isContribution ? `Add money to ${goal.name}` : `Withdraw from ${goal.name}`}
      description={`Saved so far: ${formatMoney(goal.savedMinor, currency)} of ${formatMoney(goal.targetMinor, currency)} target.`}
      size="md"
      closeDisabled={saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="entry-form" variant={isContribution ? "primary" : "danger"} disabled={saving}>
            {saving ? (
              <>
                <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> Saving…
              </>
            ) : isContribution ? (
              "Add to goal"
            ) : (
              "Record withdrawal"
            )}
          </Button>
        </>
      }
    >
      <form id="entry-form" onSubmit={handleSubmit} className="space-y-4 pb-1" noValidate>
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[13px] font-medium leading-snug text-danger"
          >
            <CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-surface-2 p-1.5" role="group" aria-label="Entry type">
          <button
            type="button"
            aria-pressed={isContribution}
            onClick={() => {
              setDirection("contribution");
              setError(null);
            }}
            disabled={saving}
            className={cn(
              "flex h-10 items-center justify-center gap-2 rounded-xl text-[13px] font-bold transition",
              isContribution
                ? "bg-surface text-accent-ink shadow-[0_1px_2px_rgba(14,26,21,0.08),0_0_0_1px_var(--line)]"
                : "text-muted hover:text-ink",
            )}
          >
            <TrendingUp size={16} aria-hidden="true" /> Add money
          </button>
          <button
            type="button"
            aria-pressed={!isContribution}
            onClick={() => {
              setDirection("withdrawal");
              setError(null);
            }}
            disabled={saving || goal.savedMinor <= 0}
            className={cn(
              "flex h-10 items-center justify-center gap-2 rounded-xl text-[13px] font-bold transition disabled:cursor-not-allowed disabled:opacity-45",
              !isContribution
                ? "bg-surface text-danger shadow-[0_1px_2px_rgba(14,26,21,0.08),0_0_0_1px_var(--line)]"
                : "text-muted hover:text-ink",
            )}
          >
            <TrendingDown size={16} aria-hidden="true" /> Withdraw
          </button>
        </div>

        <div>
          <label htmlFor="entry-amount" className="label">
            Amount
          </label>
          <div
            className={cn(
              "flex items-center gap-2 rounded-2xl border bg-surface px-4 py-3 transition",
              error && amount.length > 0
                ? "border-danger"
                : "border-line-strong focus-within:border-accent focus-within:shadow-[var(--ring)]",
            )}
          >
            <span
              className={cn("font-display text-2xl font-extrabold", isContribution ? "text-accent" : "text-danger")}
              aria-hidden="true"
            >
              {isContribution ? "+" : "−"}
            </span>
            <input
              id="entry-amount"
              data-autofocus
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(sanitizeAmountInput(e.target.value))}
              disabled={saving}
              className="num min-w-0 flex-1 bg-transparent text-[26px] font-extrabold text-ink outline-none placeholder:text-muted/45"
            />
            <span className="shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-muted">
              {currency}
            </span>
          </div>
          {isContribution && remainingToGoal > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAmount(minorToInput(remainingToGoal))}
                className="chip transition hover:border-accent hover:bg-accent-soft hover:text-accent-ink"
              >
                Fill the gap · {formatMoney(remainingToGoal, currency)}
              </button>
              {[50000, 100000, 250000].map((minor) => (
                <button
                  key={minor}
                  type="button"
                  onClick={() => setAmount(minorToInput(minor))}
                  className="chip transition hover:border-accent hover:bg-accent-soft hover:text-accent-ink"
                >
                  +{formatMoney(minor, currency)}
                </button>
              ))}
            </div>
          )}
          {willComplete && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-[12px] font-semibold text-accent-ink">
              <Sparkles size={13} aria-hidden="true" /> This will complete your goal!
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="entry-date" className="label">
              Date
            </label>
            <input
              id="entry-date"
              type="date"
              value={date}
              min="2000-01-01"
              max="2100-12-31"
              onChange={(e) => setDate(e.target.value)}
              disabled={saving}
              className="input"
            />
          </div>
          <div>
            <label htmlFor="entry-note" className="label">
              Note <span className="font-normal text-muted">(optional)</span>
            </label>
            <input
              id="entry-note"
              type="text"
              maxLength={120}
              placeholder={isContribution ? "e.g. Bonus set aside" : "e.g. Car repair"}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={saving}
              className="input"
            />
          </div>
        </div>
        <p className="text-[12px] leading-relaxed text-muted">
          Goal contributions and withdrawals are kept separate from your income and expense ledger.
        </p>
      </form>
    </Modal>
  );
}

/* --------------------------------- goal card -------------------------------- */

function EntryRow({
  entry,
  currency,
  onDelete,
}: {
  entry: GoalEntry;
  currency: string;
  onDelete: () => void;
}) {
  const positive = entry.amountMinor >= 0;
  return (
    <li className="flex items-center gap-2 py-2">
      <span
        className={cn(
          "icon-badge h-7 w-7 shrink-0",
          positive ? "bg-accent-soft text-accent-ink" : "bg-warning-soft text-warning",
        )}
      >
        {positive ? <TrendingUp size={13} aria-hidden="true" /> : <TrendingDown size={13} aria-hidden="true" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12.5px] font-semibold text-ink">
          {entry.note || (positive ? "Contribution" : "Withdrawal")}
        </p>
        <p className="text-[11px] text-muted">{formatDate(entry.date, "medium")}</p>
      </div>
      <p className={cn("num shrink-0 text-[12.5px] font-bold", positive ? "text-accent-ink" : "text-warning")}>
        {positive ? "+" : "−"}
        {formatMoney(Math.abs(entry.amountMinor), currency)}
      </p>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`Delete ${positive ? "contribution" : "withdrawal"} of ${formatMoney(Math.abs(entry.amountMinor), currency)}`}
        title="Delete entry"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-danger-soft hover:text-danger"
      >
        <Trash2 size={13} aria-hidden="true" />
      </button>
    </li>
  );
}

function GoalCard({
  goal,
  currency,
  today,
  onAdd,
  onEdit,
  onDelete,
  onDeleteEntry,
}: {
  goal: Goal;
  currency: string;
  today: string | null;
  onAdd: (goal: Goal) => void;
  onEdit: (goal: Goal) => void;
  onDelete: (goal: Goal) => void;
  onDeleteEntry: (goal: Goal, entry: GoalEntry) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const hex = goalColorHex(goal.color);
  const remaining = Math.max(0, goal.targetMinor - goal.savedMinor);
  const pct = Math.max(0, goal.pct);

  let dateHint: string | null = null;
  if (goal.targetDate && !goal.completed && today) {
    const dayDiff = Math.round(
      (new Date(`${goal.targetDate}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime()) / 86_400_000,
    );
    if (dayDiff > 0) dateHint = `${dayDiff} day${dayDiff === 1 ? "" : "s"} to go`;
    else if (dayDiff === 0) dateHint = "Target date is today";
    else dateHint = `${Math.abs(dayDiff)} day${Math.abs(dayDiff) === 1 ? "" : "s"} past target`;
  }

  const visibleEntries = showAll ? goal.entries : goal.entries.slice(0, 2);

  return (
    <article
      className={cn(
        "card flex min-w-0 flex-col p-4 sm:p-5",
        goal.completed && "ring-1 ring-[color-mix(in_srgb,var(--accent)_35%,transparent)]",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className="icon-badge h-12 w-12 shrink-0 text-[24px]"
          style={{ background: softColor(hex, 18) }}
          aria-hidden="true"
        >
          {goal.icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="min-w-0 break-words font-display text-[16px] font-extrabold leading-snug text-ink">
              {goal.name}
            </h3>
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => onEdit(goal)}
                aria-label={`Edit ${goal.name}`}
                title="Edit goal"
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition hover:bg-surface-3 hover:text-ink"
              >
                <Pencil size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(goal)}
                aria-label={`Delete ${goal.name}`}
                title="Delete goal"
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition hover:bg-danger-soft hover:text-danger"
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {goal.completed ? (
              <span className="badge bg-accent text-on-accent">
                <CircleCheck size={12} aria-hidden="true" /> Goal reached
              </span>
            ) : (
              <span className="badge" style={{ background: softColor(hex, 16), color: hex }}>
                {pct}% funded
              </span>
            )}
            {goal.targetDate && (
              <span className="inline-flex items-center gap-1 text-[11.5px] text-muted">
                <CalendarDays size={12} aria-hidden="true" />
                {formatDate(goal.targetDate, "medium")}
                {dateHint ? ` · ${dateHint}` : ""}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="num truncate text-[22px] font-extrabold leading-none text-ink">
              {formatMoney(goal.savedMinor, currency)}
            </p>
            <p className="mt-1.5 text-[11.5px] text-muted">
              saved of {formatMoney(goal.targetMinor, currency)} target
            </p>
          </div>
          <span className="shrink-0 pb-0.5 text-[11.5px] font-semibold" style={{ color: hex }}>
            {goal.completed ? "Fully funded" : `${formatMoney(remaining, currency)} to go`}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label={`${goal.name} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(clampPct(pct))}
          className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-surface-3"
        >
          <div
            className="h-full rounded-full transition-[width] duration-700 ease-out"
            style={{ width: `${clampPct(pct)}%`, background: hex }}
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onAdd(goal)}
          className="btn btn-soft btn-md flex-1"
          style={{ background: softColor(hex, 16), color: hex }}
        >
          <Plus size={16} strokeWidth={2.3} aria-hidden="true" />
          {goal.completed ? "Add more" : "Add money"}
        </button>
      </div>

      {goal.entries.length > 0 && (
        <div className="mt-4 border-t border-line pt-2">
          <ul className="divide-y divide-line/70">
            {visibleEntries.map((entry) => (
              <EntryRow
                key={entry.id}
                entry={entry}
                currency={currency}
                onDelete={() => onDeleteEntry(goal, entry)}
              />
            ))}
          </ul>
          {goal.entries.length > 2 && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="btn btn-ghost btn-sm mt-1 h-8 w-full text-[12px]"
              aria-expanded={showAll}
            >
              {showAll ? (
                <>
                  <ChevronUp size={14} aria-hidden="true" /> Show fewer entries
                </>
              ) : (
                <>
                  <ChevronDown size={14} aria-hidden="true" /> Show all {goal.entries.length} entries
                </>
              )}
            </button>
          )}
        </div>
      )}
    </article>
  );
}

const subscribeToToday = () => () => {};
const getTodaySnapshot = () => todayStr();
const getServerTodaySnapshot = (): string => "";

/* -------------------------------- main board -------------------------------- */

export function GoalsBoard({ goals, currency }: { goals: Goal[]; currency: string }) {
  const router = useRouter();
  const toast = useToast();

  const today = useSyncExternalStore(subscribeToToday, getTodaySnapshot, getServerTodaySnapshot);
  const [goalFormOpen, setGoalFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [entryGoal, setEntryGoal] = useState<Goal | null>(null);
  const [deletingGoal, setDeletingGoal] = useState<Goal | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<{ goal: Goal; entry: GoalEntry } | null>(null);

  const open = goals.filter((g) => !g.completed);
  const completed = goals.filter((g) => g.completed);

  function openCreate() {
    setEditingGoal(null);
    setGoalFormOpen(true);
  }

  function openEdit(goal: Goal) {
    setEditingGoal(goal);
    setGoalFormOpen(true);
  }

  const newGoalButton = (
    <Button size="sm" onClick={openCreate}>
      <Plus size={15} strokeWidth={2.4} aria-hidden="true" />
      New goal
    </Button>
  );

  return (
    <>
      {goals.length === 0 ? (
        <div className="card p-4 sm:p-6">
          <EmptyState
            icon={<Target size={22} aria-hidden="true" />}
            title="No savings goals yet"
            description="Whether it's an emergency fund, a laptop or a trip, give it a name and a number. Then add money whenever you set some aside."
            action={
              <Button onClick={openCreate}>
                <Plus size={16} aria-hidden="true" /> Create your first goal
              </Button>
            }
          />
        </div>
      ) : (
        <div className="space-y-8">
          {open.length > 0 && (
            <section aria-labelledby="open-goals-heading">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 id="open-goals-heading" className="font-display text-[17px] font-extrabold text-ink">
                  Working towards <span className="ml-1 text-muted">{open.length}</span>
                </h2>
                {open.length > 0 && newGoalButton}
              </div>
              <div
                className={cn(
                  "stagger grid items-start gap-4 sm:grid-cols-2",
                  open.length !== 2 && "xl:grid-cols-3",
                )}
              >
                {open.map((goal) => (
                  <GoalCard
                    key={goal.id}
                    goal={goal}
                    currency={currency}
                    today={today}
                    onAdd={setEntryGoal}
                    onEdit={openEdit}
                    onDelete={setDeletingGoal}
                    onDeleteEntry={(g, e) => setDeletingEntry({ goal: g, entry: e })}
                  />
                ))}
              </div>
            </section>
          )}

          {completed.length > 0 && (
            <section aria-labelledby="completed-goals-heading">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CircleCheck size={17} className="text-accent" aria-hidden="true" />
                  <h2 id="completed-goals-heading" className="font-display text-[17px] font-extrabold text-ink">
                    Reached <span className="ml-1 text-muted">{completed.length}</span>
                  </h2>
                </div>
                {open.length === 0 && newGoalButton}
              </div>
              <div className="stagger grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {completed.map((goal) => (
                  <GoalCard
                    key={goal.id}
                    goal={goal}
                    currency={currency}
                    today={today}
                    onAdd={setEntryGoal}
                    onEdit={openEdit}
                    onDelete={setDeletingGoal}
                    onDeleteEntry={(g, e) => setDeletingEntry({ goal: g, entry: e })}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {goalFormOpen && (
        <GoalFormModal
          key={editingGoal?.id ?? "new"}
          onClose={() => setGoalFormOpen(false)}
          goal={editingGoal}
          currency={currency}
        />
      )}
      {entryGoal && (
        <EntryModal
          key={entryGoal.id}
          onClose={() => setEntryGoal(null)}
          goal={entryGoal}
          currency={currency}
        />
      )}

      <ConfirmDialog
        open={deletingGoal !== null}
        onClose={() => setDeletingGoal(null)}
        title={deletingGoal ? `Delete "${deletingGoal.name}"?` : "Delete goal?"}
        description={
          deletingGoal
            ? `This permanently removes the goal and its ${deletingGoal.entries.length} ${
                deletingGoal.entries.length === 1 ? "entry" : "entries"
              }. Your income, expenses and other savings are not affected.`
            : undefined
        }
        confirmLabel="Delete goal"
        onConfirm={async () => {
          if (!deletingGoal) return;
          await apiFetch(`/api/goals/${deletingGoal.id}`, { method: "DELETE" });
          toast.success(`Goal "${deletingGoal.name}" deleted.`);
          router.refresh();
        }}
      />

      <ConfirmDialog
        open={deletingEntry !== null}
        onClose={() => setDeletingEntry(null)}
        title="Delete this goal entry?"
        description={
          deletingEntry
            ? `This removes the ${formatMoney(Math.abs(deletingEntry.entry.amountMinor), currency)} ${
                deletingEntry.entry.amountMinor >= 0 ? "contribution to" : "withdrawal from"
              } "${deletingEntry.goal.name}" on ${formatDate(deletingEntry.entry.date, "medium")} and recalculates the saved total.`
            : undefined
        }
        confirmLabel="Delete entry"
        onConfirm={async () => {
          if (!deletingEntry) return;
          await apiFetch(`/api/goals/${deletingEntry.goal.id}/entries/${deletingEntry.entry.id}`, {
            method: "DELETE",
          });
          toast.success("Entry removed.");
          router.refresh();
        }}
      />
    </>
  );
}
