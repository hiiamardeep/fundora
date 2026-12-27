"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  Check,
  CircleAlert,
  LoaderCircle,
} from "lucide-react";
import { CategoryIcon, PaymentIcon } from "@/components/CategoryIcon";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/providers/ToastProvider";
import { apiFetch, errorMessage } from "@/lib/client";
import { cn } from "@/lib/cn";
import { PAYMENT_METHODS, type PaymentMethod, type TxType } from "@/lib/catalog";
import { addDays, todayStr } from "@/lib/dates";
import { formatMoney, minorToInput, parseAmount, sanitizeAmountInput } from "@/lib/money";
import type { Category, TransactionItem } from "@/lib/types";

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode or quota — remembering preferences is optional.
  }
}

export function TransactionFormModal({
  onClose,
  categories,
  currency,
  editing,
  initialType,
}: {
  onClose: () => void;
  categories: Category[];
  currency: string;
  editing: TransactionItem | null;
  initialType: TxType;
}) {
  const router = useRouter();
  const toast = useToast();

  const [type, setType] = useState<TxType>(editing?.type ?? initialType);
  const [amount, setAmount] = useState(() => (editing ? minorToInput(editing.amountMinor) : ""));
  const [categoryId, setCategoryId] = useState(() => {
    if (editing) return editing.categoryId;
    const cats = categories.filter((c) => c.type === initialType);
    const remembered = readStorage(`fundora:last-category:${initialType}`);
    return cats.find((c) => c.id === remembered)?.id ?? cats[0]?.id ?? "";
  });
  const [date, setDate] = useState(() => editing?.date ?? todayStr());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() => {
    if (editing) return editing.paymentMethod;
    const remembered = readStorage(`fundora:last-payment:${initialType}`);
    return (
      PAYMENT_METHODS.find((p) => p.value === remembered)?.value ??
      (initialType === "income" ? "bank_transfer" : "upi")
    );
  });
  const [note, setNote] = useState(editing?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const today = todayStr();
  const yesterday = addDays(today, -1);
  const typeCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type],
  );

  function handleTypeChange(next: TxType) {
    if (next === type) return;
    setType(next);
    setError(null);
    const cats = categories.filter((c) => c.type === next);
    const rememberedCat = readStorage(`fundora:last-category:${next}`);
    setCategoryId(cats.find((c) => c.id === rememberedCat)?.id ?? cats[0]?.id ?? "");
    const rememberedPay = readStorage(`fundora:last-payment:${next}`);
    setPaymentMethod(
      PAYMENT_METHODS.find((p) => p.value === rememberedPay)?.value ?? (next === "income" ? "bank_transfer" : "upi"),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);

    const parsed = parseAmount(amount);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    const chosenCategory = typeCategories.find((c) => c.id === categoryId);
    if (!chosenCategory) {
      setError("Choose a category for this transaction.");
      return;
    }
    if (!date) {
      setError("Choose a date.");
      return;
    }

    const payload = {
      type,
      amount,
      categoryId: chosenCategory.id,
      date,
      paymentMethod,
      note: note.trim(),
    };

    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/api/transactions/${editing.id}`, { method: "PATCH", body: payload });
        toast.success("Transaction updated.");
      } else {
        await apiFetch("/api/transactions", { method: "POST", body: payload });
        toast.success(
          `${type === "income" ? "Income" : "Expense"} of ${formatMoney(parsed.minor, currency)} added.`,
        );
      }
      writeStorage(`fundora:last-category:${type}`, chosenCategory.id);
      writeStorage(`fundora:last-payment:${type}`, paymentMethod);
      router.refresh();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  const isIncome = type === "income";
  const amountMinorPreview = parseAmount(amount);

  return (
    <Modal
      open
      onClose={() => {
        if (!saving) onClose();
      }}
      title={editing ? "Edit transaction" : "Add transaction"}
      description={
        editing
          ? "Update the details and save your changes."
          : isIncome
            ? "Log money coming in — salary, freelance work or returns."
            : "Log a purchase or bill. It only takes a few seconds."
      }
      size="lg"
      closeDisabled={saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="transaction-form" disabled={saving}>
            {saving ? (
              <>
                <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
                Saving…
              </>
            ) : editing ? (
              "Save changes"
            ) : isIncome ? (
              "Add income"
            ) : (
              "Add expense"
            )}
          </Button>
        </>
      }
    >
      <form id="transaction-form" onSubmit={handleSubmit} className="space-y-4 pb-1" noValidate>
        {/* Type toggle */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-surface-2 p-1.5" role="group" aria-label="Transaction type">
          <button
            type="button"
            aria-pressed={isIncome}
            onClick={() => handleTypeChange("income")}
            disabled={saving}
            className={cn(
              "flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-bold transition",
              isIncome
                ? "bg-surface text-income shadow-[0_1px_2px_rgba(14,26,21,0.08),0_0_0_1px_var(--line)]"
                : "text-muted hover:text-ink",
            )}
          >
            <ArrowDownLeft size={17} aria-hidden="true" /> Income
          </button>
          <button
            type="button"
            aria-pressed={!isIncome}
            onClick={() => handleTypeChange("expense")}
            disabled={saving}
            className={cn(
              "flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-bold transition",
              !isIncome
                ? "bg-surface text-expense shadow-[0_1px_2px_rgba(14,26,21,0.08),0_0_0_1px_var(--line)]"
                : "text-muted hover:text-ink",
            )}
          >
            <ArrowUpRight size={17} aria-hidden="true" /> Expense
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[13px] font-medium leading-snug text-danger"
          >
            <CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Amount */}
        <div>
          <label htmlFor="tx-amount" className="label">
            Amount
          </label>
          <div
            className={cn(
              "flex items-center gap-2 rounded-2xl border bg-surface px-4 py-3 transition",
              error && !amountMinorPreview.ok && amount.length > 0
                ? "border-danger"
                : "border-line-strong focus-within:border-accent focus-within:shadow-[var(--ring)]",
            )}
          >
            <span
              className={cn(
                "font-display text-2xl font-extrabold",
                isIncome ? "text-income" : "text-expense",
              )}
              aria-hidden="true"
            >
              {isIncome ? "+" : "−"}
            </span>
            <input
              id="tx-amount"
              data-autofocus
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(sanitizeAmountInput(e.target.value))}
              disabled={saving}
              className="num min-w-0 flex-1 bg-transparent text-[28px] font-extrabold text-ink outline-none placeholder:text-muted/45 sm:text-[32px]"
              aria-describedby="tx-amount-hint"
            />
            <span className="shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-muted">
              {currency}
            </span>
          </div>
          <p id="tx-amount-hint" className="mt-1.5 min-h-4 text-[12px] text-muted">
            {amountMinorPreview.ok && amount.length > 0
              ? `${isIncome ? "Adding" : "Spending"} ${formatMoney(amountMinorPreview.minor, currency)}`
              : "Enter an amount in your selected currency."}
          </p>
        </div>

        {/* Category */}
        <fieldset>
          <legend className="label">Category</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {typeCategories.map((category) => {
              const active = categoryId === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategoryId(category.id)}
                  disabled={saving}
                  className={cn(
                    "flex min-h-[46px] items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-[13px] font-semibold leading-tight transition",
                    active
                      ? "border-accent bg-accent-soft text-accent-ink shadow-[0_0_0_1px_var(--accent)]"
                      : "border-line bg-surface text-ink-2 hover:border-line-strong hover:bg-surface-2",
                  )}
                >
                  <span
                    className={cn(
                      "icon-badge h-7 w-7",
                      active ? "bg-surface/70 text-accent-ink" : "bg-surface-2 text-muted",
                    )}
                  >
                    <CategoryIcon icon={category.icon} size={15} />
                  </span>
                  <span className="min-w-0 flex-1">{category.name}</span>
                  {active && <Check size={14} className="shrink-0" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Date + payment */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="tx-date" className="label">
              Date
            </label>
            <div className="relative">
              <CalendarDays
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="tx-date"
                type="date"
                value={date}
                min="2000-01-01"
                max="2100-12-31"
                onChange={(e) => setDate(e.target.value)}
                disabled={saving}
                className="input pl-10"
              />
            </div>
            <div className="mt-2 flex gap-1.5">
              <button
                type="button"
                onClick={() => setDate(today)}
                className={cn("chip transition", date === today && "border-accent bg-accent-soft text-accent-ink")}
                aria-pressed={date === today}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setDate(yesterday)}
                className={cn("chip transition", date === yesterday && "border-accent bg-accent-soft text-accent-ink")}
                aria-pressed={date === yesterday}
              >
                Yesterday
              </button>
            </div>
          </div>

          <fieldset>
            <legend className="label">Paid via</legend>
            <div className="flex flex-wrap gap-1.5">
              {PAYMENT_METHODS.map((method) => {
                const active = paymentMethod === method.value;
                return (
                  <button
                    key={method.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPaymentMethod(method.value)}
                    disabled={saving}
                    className={cn(
                      "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-semibold transition",
                      active
                        ? "border-accent bg-accent-soft text-accent-ink"
                        : "border-line bg-surface text-ink-2 hover:border-line-strong hover:bg-surface-2",
                    )}
                  >
                    <PaymentIcon icon={method.icon} size={14} />
                    {method.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>

        {/* Note */}
        <div>
          <label htmlFor="tx-note" className="label">
            Note <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id="tx-note"
            type="text"
            maxLength={160}
            placeholder={isIncome ? "e.g. December salary" : "e.g. Weekly groceries at D-Mart"}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={saving}
            className="input"
          />
        </div>
      </form>
    </Modal>
  );
}
