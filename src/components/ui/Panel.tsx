import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Panel({
  title,
  subtitle,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("card flex min-w-0 flex-col p-4 sm:p-5", className)}>
      {(title || action) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h2 className="font-display text-[16px] font-bold leading-snug tracking-[-0.025em] text-ink sm:text-[17.5px]">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-1 text-[12px] leading-relaxed text-muted sm:text-[12.5px]">
                {subtitle}
              </p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={cn("min-w-0 flex-1", bodyClassName)}>{children}</div>
    </section>
  );
}
