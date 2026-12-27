import Link from "next/link";
import { cn } from "@/lib/cn";

export function Logo({
  variant = "default",
  size = "md",
  href = "/",
}: {
  variant?: "default" | "light";
  size?: "sm" | "md" | "lg";
  href?: string | null;
}) {
  const mark =
    size === "sm"
      ? "h-8 w-8 rounded-[11px]"
      : size === "lg"
        ? "h-11 w-11 rounded-[15px]"
        : "h-9 w-9 rounded-[13px]";
  const glyph = size === "sm" ? 17 : size === "lg" ? 24 : 20;
  const word =
    size === "sm" ? "text-[19px]" : size === "lg" ? "text-[27px]" : "text-[22px]";

  const inner = (
    <>
      <span
        className={cn(
          "relative inline-flex items-center justify-center bg-accent text-on-accent",
          mark,
        )}
      >
        <svg
          width={glyph}
          height={glyph}
          viewBox="0 0 24 24"
          fill="none"
          className="relative"
          aria-hidden="true"
        >
          <path
            d="M7.4 18.2V7.6c0-1.1.9-2 2-2h6.9"
            stroke="currentColor"
            strokeWidth="2.7"
            strokeLinecap="round"
          />
          <path
            d="M7.4 11.8h6.2"
            stroke="currentColor"
            strokeWidth="2.7"
            strokeLinecap="round"
          />
          <circle cx="17.9" cy="17.8" r="2.25" fill="#FFD15C" />
        </svg>
      </span>
      <span
        className={cn(
          "font-display font-extrabold leading-none tracking-[-0.045em]",
          word,
          variant === "light" ? "text-white" : "text-ink",
        )}
      >
        fundora
      </span>
    </>
  );

  if (!href) {
    return <span className="inline-flex select-none items-center gap-2.5">{inner}</span>;
  }
  return (
    <Link
      href={href}
      aria-label="Fundora home"
      className="inline-flex select-none items-center gap-2.5 rounded-2xl"
    >
      {inner}
    </Link>
  );
}
