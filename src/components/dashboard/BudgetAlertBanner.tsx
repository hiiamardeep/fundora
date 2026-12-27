"use client";

import { useCallback, useSyncExternalStore } from "react";
import Link from "next/link";
import { CircleAlert, TriangleAlert, X } from "lucide-react";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { monthLabel } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { BudgetAlertState } from "@/lib/types";

const DISMISS_EVENT = "fundora:alert-dismissed";

function subscribeAlert(onChange: () => void) {
  window.addEventListener(DISMISS_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(DISMISS_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function BudgetAlertBanner({
  alert,
  month,
  currency,
}: {
  alert: BudgetAlertState;
  month: string;
  currency: string;
}) {
  const storageKey = `fundora-alert-${month}-${alert.level}`;

  // Dismissal lives in localStorage so it survives reloads. The server snapshot
  // treats the banner as hidden, and the client reveals it only if not dismissed.
  const getSnapshot = useCallback(() => {
    try {
      return window.localStorage.getItem(storageKey) !== "1";
    } catch {
      return true;
    }
  }, [storageKey]);
  const getServerSnapshot = () => false;
  const visible = useSyncExternalStore(subscribeAlert, getSnapshot, getServerSnapshot);

  if (!visible) return null;

  const over = alert.remainingMinor < 0;
  const severe = alert.level >= 100;
  const remainingText = over
    ? `${formatMoney(Math.abs(alert.remainingMinor), currency)} over budget`
    : `${formatMoney(alert.remainingMinor, currency)} remaining`;

  const title = severe
    ? "You've reached your monthly budget limit"
    : `${alert.pct}% of this month's budget is used`;

  function dismiss() {
    try {
      window.localStorage.setItem(storageKey, "1");
    } catch {
      // Dismissing is best-effort if storage is blocked.
    }
    window.dispatchEvent(new Event(DISMISS_EVENT));
  }

  return (
    <div
      role="status"
      className={cn(
        "animate-rise-in mb-4 flex flex-col gap-3 rounded-2xl border px-4 py-3 sm:flex-row sm:items-center sm:gap-4",
        severe
          ? "border-danger/30 bg-danger-soft text-danger"
          : "border-warning/30 bg-warning-soft text-warning",
      )}
    >
      <span
        className={cn(
          "icon-badge h-9 w-9 shrink-0",
          severe ? "bg-danger text-on-danger" : "bg-warning text-white",
        )}
      >
        {severe ? (
          <CircleAlert size={18} aria-hidden="true" />
        ) : (
          <TriangleAlert size={18} aria-hidden="true" />
        )}
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-bold leading-snug">{title}</p>
        <p className="mt-0.5 text-[12.5px] leading-snug opacity-90">
          You&apos;ve spent {formatMoney(alert.spentMinor, currency)} of your{" "}
          {formatMoney(alert.limitMinor, currency)} {monthLabel(month, "long")} budget —{" "}
          {remainingText}. {alert.daysLeft === 0 ? "The month wraps up today." : `${alert.daysLeft} day${alert.daysLeft === 1 ? "" : "s"} left this month.`}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-auto">
        <Link
          href="/budgets"
          className={cn(
            buttonClass("secondary", "sm"),
            severe ? "border-danger/30 text-danger" : "border-warning/30 text-warning",
          )}
        >
          Review budget
        </Link>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss budget alert"
          title="Dismiss for now"
          className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-black/5 dark:hover:bg-white/10"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
