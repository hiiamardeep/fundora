"use client";

import { useEffect } from "react";
import Link from "next/link";
import { CircleAlert, RotateCcw } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/Button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="card w-full max-w-md p-6 text-center sm:p-8">
        <span className="icon-badge mx-auto h-14 w-14 bg-danger-soft text-danger">
          <CircleAlert size={26} aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-display text-xl font-extrabold text-ink">Something went wrong</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          We couldn&apos;t load this part of your workspace. Your data is safe — try again in a
          moment.
        </p>
        <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
          <Button onClick={reset}>
            <RotateCcw size={16} aria-hidden="true" /> Try again
          </Button>
          <Link href="/dashboard" className={buttonClass("secondary")}>
            Back to dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
