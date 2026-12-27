import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
  compact = false,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-3xl border border-dashed border-line-strong/70 bg-surface-2/50 px-5 text-center",
        compact ? "py-7" : "py-10 sm:py-12",
        className,
      )}
    >
      <span className="icon-badge h-12 w-12 border border-line bg-surface text-accent shadow-sm">
        {icon}
      </span>
      <p className="mt-3.5 font-display text-[15px] font-bold text-ink">{title}</p>
      {description && (
        <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-muted">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
