import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const TONES = {
  neutral: "border border-line bg-surface-2 text-ink-2",
  accent: "bg-accent-soft text-accent-ink",
  danger: "bg-danger-soft text-danger",
  warning: "bg-warning-soft text-warning",
  info: "bg-info-soft text-info",
} as const;

export function StatTile({
  label,
  value,
  sub,
  icon,
  tone = "neutral",
  valueClassName,
  className,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: ReactNode;
  tone?: keyof typeof TONES;
  valueClassName?: string;
  className?: string;
}) {
  return (
    <div className={cn("card flex min-w-0 flex-col gap-3 p-4", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[11px] font-semibold uppercase tracking-[0.09em] text-muted sm:text-xs">
          {label}
        </p>
        {icon && <span className={cn("icon-badge h-8 w-8 shrink-0", TONES[tone])}>{icon}</span>}
      </div>
      <div className="min-w-0">
        <p
          className={cn(
            "num truncate text-[19px] font-extrabold leading-tight text-ink sm:text-[23px]",
            valueClassName,
          )}
        >
          {value}
        </p>
        {sub && <p className="mt-1 text-[11.5px] leading-snug text-muted sm:text-xs">{sub}</p>}
      </div>
    </div>
  );
}
