import { cn } from "@/lib/cn";

const HEIGHTS = { xs: "h-1", sm: "h-1.5", md: "h-2", lg: "h-3" } as const;

const TONES = {
  accent: "var(--accent)",
  ok: "var(--accent)",
  warn: "var(--warning)",
  warning: "var(--warning)",
  danger: "var(--danger)",
  income: "var(--income)",
  expense: "var(--expense)",
} as const;

export function ProgressBar({
  value,
  tone = "accent",
  color,
  className,
  trackClassName,
  height = "md",
  label,
}: {
  value: number;
  tone?: keyof typeof TONES;
  color?: string;
  className?: string;
  trackClassName?: string;
  height?: keyof typeof HEIGHTS;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      className={cn(
        "w-full overflow-hidden rounded-full bg-surface-3",
        HEIGHTS[height],
        trackClassName,
        className,
      )}
    >
      <div
        className="progress-fill h-full rounded-full transition-[width] duration-700 ease-out"
        style={{ width: `${clamped}%`, background: color ?? TONES[tone] }}
      />
    </div>
  );
}
