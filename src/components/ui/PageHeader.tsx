import type { ReactNode } from "react";

export function PageHeader({
  title,
  subtitle,
  actions,
  eyebrow,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:mb-7 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-2 inline-flex max-w-full items-center gap-2 rounded-full border border-line bg-surface/75 px-3 py-1 text-[10.5px] font-bold uppercase leading-relaxed tracking-[0.12em] text-muted shadow-[0_1px_2px_rgba(13,33,25,0.03)] backdrop-blur-sm">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-[28px] font-extrabold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[34px]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-muted sm:text-sm">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 sm:justify-end">{actions}</div>}
    </header>
  );
}
