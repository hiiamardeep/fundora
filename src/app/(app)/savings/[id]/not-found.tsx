import Link from "next/link";
import { SearchX } from "lucide-react";
import { buttonClass } from "@/components/ui/Button";

export default function ChallengeNotFound() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="card w-full max-w-md p-6 text-center sm:p-8">
        <span className="icon-badge mx-auto h-14 w-14 bg-surface-2 text-muted">
          <SearchX size={26} aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-display text-xl font-extrabold text-ink">Challenge not found</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          This savings challenge doesn&apos;t exist or may have been deleted. Head back to your
          boards to pick up where you left off.
        </p>
        <Link href="/savings" className={buttonClass("primary", "md", "mt-5")}>
          Back to savings challenges
        </Link>
      </div>
    </div>
  );
}
