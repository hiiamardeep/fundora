"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarRange, LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";
import { PERIOD_PRESETS, resolvePreset, type PeriodPreset } from "@/lib/dates";

const SHORT_LABEL: Record<PeriodPreset, string> = {
  today: "Today",
  week: "Week",
  month: "Month",
  year: "Year",
  custom: "Custom",
};

export function PeriodSelector({
  preset,
  from,
  to,
  basePath = "/dashboard",
}: {
  preset: PeriodPreset;
  from: string;
  to: string;
  basePath?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [showCustom, setShowCustom] = useState(preset === "custom");
  const [customFrom, setCustomFrom] = useState(from);
  const [customTo, setCustomTo] = useState(to);
  const [customError, setCustomError] = useState<string | null>(null);

  // The server rendered initial preset dates using its own clock. Align them
  // with this device's local calendar so "Today" is really today for the user.
  useEffect(() => {
    if (preset === "custom") return;
    const local = resolvePreset(preset);
    if (local.from !== from || local.to !== to) {
      router.replace(`${basePath}?preset=${preset}&from=${local.from}&to=${local.to}`, {
        scroll: false,
      });
    }
  }, [preset, from, to, router, basePath]);

  function choose(next: PeriodPreset) {
    setCustomError(null);
    if (next === "custom") {
      setShowCustom(true);
      if (preset !== "custom") {
        setCustomFrom(from);
        setCustomTo(to);
      }
      return;
    }
    setShowCustom(false);
    const local = resolvePreset(next);
    startTransition(() => {
      router.push(`${basePath}?preset=${next}&from=${local.from}&to=${local.to}`, {
        scroll: false,
      });
    });
  }

  function applyCustom() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(customFrom) || !/^\d{4}-\d{2}-\d{2}$/.test(customTo)) {
      setCustomError("Pick both a start and an end date.");
      return;
    }
    if (customFrom > customTo) {
      setCustomError("The start date should be on or before the end date.");
      return;
    }
    setCustomError(null);
    setShowCustom(true);
    startTransition(() => {
      router.push(`${basePath}?preset=custom&from=${customFrom}&to=${customTo}`, { scroll: false });
    });
  }

  return (
    <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
      <div
        role="group"
        aria-label="Time period"
        className={cn(
          "seg w-full flex-wrap transition-opacity sm:w-auto sm:self-end",
          pending && "opacity-70",
        )}
      >
        {PERIOD_PRESETS.map((item) => (
          <button
            key={item.key}
            type="button"
            aria-pressed={preset === item.key}
            data-active={preset === item.key}
            onClick={() => choose(item.key)}
            title={item.label}
            className="seg-item min-w-0 flex-1 px-1.5 sm:flex-none sm:px-3"
          >
            {pending && preset === item.key ? (
              <LoaderCircle size={13} className="animate-spin" aria-hidden="true" />
            ) : null}
            <span className="sm:hidden">{SHORT_LABEL[item.key]}</span>
            <span className="hidden sm:inline">{item.label}</span>
          </button>
        ))}
      </div>

      {showCustom && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            applyCustom();
          }}
          className="flex flex-wrap items-end gap-2 rounded-2xl border border-line bg-surface p-2.5 shadow-sm"
        >
          <div>
            <label htmlFor="period-from" className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-muted">
              From
            </label>
            <input
              id="period-from"
              type="date"
              value={customFrom}
              min="2000-01-01"
              max="2100-12-31"
              onChange={(e) => setCustomFrom(e.target.value)}
              className="input input-sm w-[142px]"
            />
          </div>
          <div>
            <label htmlFor="period-to" className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-muted">
              To
            </label>
            <input
              id="period-to"
              type="date"
              value={customTo}
              min="2000-01-01"
              max="2100-12-31"
              onChange={(e) => setCustomTo(e.target.value)}
              className="input input-sm w-[142px]"
            />
          </div>
          <button type="submit" className="btn btn-primary btn-sm h-[38px]">
            <CalendarRange size={14} aria-hidden="true" />
            Apply
          </button>
          {customError && (
            <p role="alert" className="w-full text-[12px] font-medium text-danger">
              {customError}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
