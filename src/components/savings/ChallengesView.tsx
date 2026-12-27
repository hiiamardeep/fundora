"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  CircleAlert,
  Flag,
  LoaderCircle,
  Minus,
  Plus,
  Sparkles,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { Modal } from "@/components/ui/Modal";
import { Button, buttonClass } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { useToast } from "@/components/providers/ToastProvider";
import { apiFetch, errorMessage } from "@/lib/client";
import { cn } from "@/lib/cn";
import {
  CHALLENGE_TEMPLATES,
  CUSTOM_TILE_MAX,
  CUSTOM_TILE_MIN,
  CUSTOM_TEMPLATE_KEY,
} from "@/lib/challenges";
import { formatDate } from "@/lib/dates";
import { clampPct, formatMoney, parseAmount, sanitizeAmountInput } from "@/lib/money";
import type { ChallengeSummary } from "@/lib/types";

interface TemplateOption {
  key: string;
  name: string;
  blurb: string;
  targetMinor: number | null;
  tileCount: number | null;
}

function getTemplateOptions(currency: string): TemplateOption[] {
  return [
    ...CHALLENGE_TEMPLATES.map((tpl) => ({
      key: tpl.key,
      name: formatMoney(tpl.targetMinor, currency),
      blurb: tpl.blurb,
      targetMinor: tpl.targetMinor,
      tileCount: tpl.tileAmountsMinor.length,
    })),
    {
      key: CUSTOM_TEMPLATE_KEY,
      name: "Custom",
      blurb: "Pick your own target and choose 5 to 100 tiles.",
      targetMinor: null,
      tileCount: null,
    },
  ];
}

function CreateChallengeModal({
  onClose,
  currency,
}: {
  onClose: () => void;
  currency: string;
}) {
  const router = useRouter();
  const toast = useToast();

  const [templateKey, setTemplateKey] = useState("20000");
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [tileCount, setTileCount] = useState(20);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);

  const isCustom = templateKey === CUSTOM_TEMPLATE_KEY;
  const templateOptions = useMemo(() => getTemplateOptions(currency), [currency]);
  const template = templateOptions.find((t) => t.key === templateKey) ?? templateOptions[0];
  const parsedTarget = parseAmount(target);

  function chooseTemplate(option: TemplateOption) {
    setTemplateKey(option.key);
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);

    if (isCustom) {
      if (!parsedTarget.ok) {
        setError(parsedTarget.error);
        return;
      }
      if (!Number.isInteger(tileCount) || tileCount < CUSTOM_TILE_MIN || tileCount > CUSTOM_TILE_MAX) {
        setError(`Choose between ${CUSTOM_TILE_MIN} and ${CUSTOM_TILE_MAX} tiles.`);
        return;
      }
      if (parsedTarget.minor < tileCount) {
        setError("That target is too small for the number of tiles. Increase the amount or lower the tile count.");
        return;
      }
    }

    setSaving(true);
    try {
      const response = await apiFetch<{ id: string }>("/api/challenges", {
        method: "POST",
        body: {
          template: templateKey,
          name: name.trim(),
          target: isCustom ? target.trim() : "",
          tileCount: isCustom ? tileCount : undefined,
        },
      });
      setCreatedId(response.id);
      setShowSuccess(true);
      toast.success("Challenge created. Tap a tile whenever you save!");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  function goToBoard() {
    setShowSuccess(false);
    onClose();
    if (createdId) router.push(`/savings/${createdId}`);
  }

  const successTitle =
    name.trim() ||
    (isCustom && parsedTarget.ok
      ? `${formatMoney(parsedTarget.minor, currency)} Savings Challenge`
      : `${template.name} Savings Challenge`);

  return (
    <>
      <Modal
        open={!showSuccess}
        onClose={() => {
          if (!saving) onClose();
        }}
        title="New savings challenge"
        description="Pick a target. We'll make a board of random amount tiles that add up to it."
        size="lg"
        closeDisabled={saving}
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="challenge-form" disabled={saving}>
              {saving ? (
                <>
                  <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> Creating…
                </>
              ) : (
                <>
                  <Flag size={16} aria-hidden="true" /> Create challenge
                </>
              )}
            </Button>
          </>
        }
      >
        <form id="challenge-form" onSubmit={handleSubmit} className="space-y-5 pb-1" noValidate>
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[13px] font-medium leading-snug text-danger"
            >
              <CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <fieldset>
            <legend className="label">Choose a target</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {templateOptions.map((option) => {
                const active = templateKey === option.key;
                return (
                  <button
                    key={option.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => chooseTemplate(option)}
                    disabled={saving}
                    className={cn(
                      "flex flex-col items-start rounded-xl border p-3 text-left transition",
                      active
                        ? "border-accent bg-accent-soft text-accent-ink"
                        : "border-line bg-surface hover:border-line-strong hover:bg-surface-2",
                    )}
                  >
                    <span className="flex w-full items-center justify-between gap-1">
                      <span className="font-display text-[15px] font-extrabold leading-none text-ink">
                        {option.name}
                      </span>
                      {active && <Sparkles size={14} className="shrink-0 text-accent" aria-hidden="true" />}
                    </span>
                    <span className="mt-1.5 text-[11.5px] leading-snug text-muted">
                      {option.tileCount ? `${option.tileCount} tiles · ` : ""}
                      {option.blurb}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {isCustom && (
            <div className="grid gap-4 rounded-xl border border-line bg-surface-2/60 p-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="custom-target" className="label">
                  Target amount
                </label>
                <div className="flex items-center gap-1.5 rounded-[10px] border border-line-strong bg-surface px-3 focus-within:border-accent focus-within:shadow-[var(--ring)]">
                  <span className="text-[13px] font-bold text-muted" aria-hidden="true">
                    {currency}
                  </span>
                  <input
                    id="custom-target"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="e.g. 15000"
                    value={target}
                    onChange={(e) => setTarget(sanitizeAmountInput(e.target.value))}
                    disabled={saving}
                    className="num h-[40px] w-full min-w-0 bg-transparent text-[15px] font-bold text-ink outline-none placeholder:font-medium placeholder:text-muted/50"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="custom-tiles" className="label">
                  Number of random amount tiles
                </label>
                <div className="flex max-w-[220px] items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTileCount((n) => Math.max(CUSTOM_TILE_MIN, n - 1))}
                    disabled={saving || tileCount <= CUSTOM_TILE_MIN}
                    aria-label="Fewer tiles"
                    className="btn btn-secondary btn-icon btn-sm shrink-0"
                  >
                    <Minus size={14} aria-hidden="true" />
                  </button>
                  <input
                    id="custom-tiles"
                    type="number"
                    inputMode="numeric"
                    min={CUSTOM_TILE_MIN}
                    max={CUSTOM_TILE_MAX}
                    step={1}
                    value={tileCount}
                    onChange={(e) => setTileCount(Number(e.target.value) || 0)}
                    disabled={saving}
                    className="input input-sm num h-[38px] text-center"
                  />
                  <button
                    type="button"
                    onClick={() => setTileCount((n) => Math.min(CUSTOM_TILE_MAX, n + 1))}
                    disabled={saving || tileCount >= CUSTOM_TILE_MAX}
                    aria-label="More tiles"
                    className="btn btn-secondary btn-icon btn-sm shrink-0"
                  >
                    <Plus size={14} aria-hidden="true" />
                  </button>
                </div>
                <p className="mt-2 text-[12px] leading-relaxed text-muted">
                  {parsedTarget.ok
                    ? `${tileCount} random tiles that add up to exactly ${formatMoney(parsedTarget.minor, currency)}.`
                    : `Between ${CUSTOM_TILE_MIN} and ${CUSTOM_TILE_MAX} tiles. Enter an amount to continue.`}
                </p>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="challenge-name" className="label">
              Challenge name <span className="font-normal text-muted">(optional)</span>
            </label>
            <input
              id="challenge-name"
              type="text"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={saving}
              placeholder={
                isCustom ? "e.g. Emergency fund booster" : `e.g. ${template.name} Savings Challenge`
              }
              className="input"
            />
          </div>
        </form>
      </Modal>

      {/* Success step */}
      <Modal
        open={showSuccess}
        onClose={goToBoard}
        title="Your challenge is ready"
        description="Random amount tiles are waiting. Tap one whenever you set money aside."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={goToBoard}>
              Back to savings
            </Button>
            <Button onClick={goToBoard}>
              Open my board <Sparkles size={15} aria-hidden="true" />
            </Button>
          </>
        }
      >
        <div className="flex flex-col items-center py-3 text-center">
          <span className="icon-badge h-16 w-16 bg-accent-soft text-accent-ink">
            <Trophy size={30} aria-hidden="true" />
          </span>
          <p className="mt-3 font-display text-[17px] font-extrabold text-ink">{successTitle}</p>
          <p className="mt-1 text-[13px] text-muted">
            {isCustom && parsedTarget.ok
              ? `${tileCount} random tiles · ${formatMoney(parsedTarget.minor, currency)} target`
              : template.targetMinor
                ? `${template.tileCount} random tiles · ${formatMoney(template.targetMinor, currency)} target`
                : ""}
          </p>
        </div>
      </Modal>
    </>
  );
}

function ChallengeCard({
  challenge,
  currency,
}: {
  challenge: ChallengeSummary;
  currency: string;
}) {
  const completed = challenge.status === "completed";
  return (
    <Link
      href={`/savings/${challenge.id}`}
      className={cn("card card-hover flex min-w-0 flex-col p-4 sm:p-5", completed && "bg-surface-2")}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            "badge",
            completed
              ? "bg-accent text-on-accent"
              : challenge.status === "paused"
                ? "bg-warning-soft text-warning"
                : "bg-accent-soft text-accent-ink",
          )}
        >
          {completed ? (
            <>
              <Trophy size={12} aria-hidden="true" /> Completed
            </>
          ) : challenge.status === "paused" ? (
            "Paused"
          ) : (
            "Active"
          )}
        </span>
        <span className="text-[11.5px] font-medium text-muted">
          {challenge.savedCount} of {challenge.tileCount} tiles
        </span>
      </div>

      <h3 className="mt-3 line-clamp-2 font-display text-[16.5px] font-bold leading-snug text-ink">
        {challenge.name}
      </h3>

      <div className="mt-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="num truncate text-[21px] font-extrabold leading-none text-ink">
            {formatMoney(challenge.savedMinor, currency)}
          </p>
          <p className="mt-1.5 text-[11.5px] text-muted">
            saved of {formatMoney(challenge.targetMinor, currency)}
          </p>
        </div>
        <span className="num shrink-0 text-[14px] font-bold text-accent-ink">{challenge.pct}%</span>
      </div>

      <div className="mt-3">
        <ProgressBar
          value={clampPct(challenge.pct)}
          height="sm"
          label={`${challenge.name} progress`}
        />
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 text-[11.5px] text-muted">
        <span>
          {completed
            ? challenge.completedAt
              ? `Completed ${formatDate(challenge.completedAt.slice(0, 10), "short")}`
              : "Completed"
            : challenge.status === "paused"
              ? "Paused — resume anytime"
              : "Open board"}
        </span>
        {!completed && (
          <span className="font-semibold text-ink-2" aria-hidden="true">
            →
          </span>
        )}
      </div>
    </Link>
  );
}

export function ChallengesView({
  challenges,
  currency,
}: {
  challenges: ChallengeSummary[];
  currency: string;
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const open = challenges.filter((c) => c.status !== "completed");
  const completed = challenges.filter((c) => c.status === "completed");

  return (
    <>
      {challenges.length === 0 ? (
        <div className="card p-4 sm:p-6">
          <EmptyState
            icon={<Flag size={22} aria-hidden="true" />}
            title="Start your first savings challenge"
            description="Pick a target like ₹20,000. We'll make a board of random amount tiles — tap one whenever you set that much aside."
            action={
              <Button onClick={() => setCreateOpen(true)}>
                <Plus size={16} aria-hidden="true" /> Create a challenge
              </Button>
            }
          />
        </div>
      ) : (
        <div className="space-y-8">
          <section aria-labelledby="open-challenges-heading">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 id="open-challenges-heading" className="font-display text-[17px] font-bold text-ink">
                In progress <span className="ml-1 font-normal text-muted">{open.length}</span>
              </h2>
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus size={15} aria-hidden="true" />
                New challenge
              </Button>
            </div>
            {open.length === 0 ? (
              <div className="card px-4 py-6 text-center">
                <p className="text-[13px] font-semibold text-ink">Nothing in progress right now</p>
                <p className="mt-1 text-[12.5px] text-muted">
                  Start a new challenge whenever you&apos;re ready for the next goal.
                </p>
              </div>
            ) : (
              <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {open.map((challenge) => (
                  <ChallengeCard key={challenge.id} challenge={challenge} currency={currency} />
                ))}
              </div>
            )}
          </section>

          {completed.length > 0 && (
            <section aria-labelledby="completed-challenges-heading">
              <div className="mb-3 flex items-center gap-2">
                <Trophy size={17} className="text-accent" aria-hidden="true" />
                <h2
                  id="completed-challenges-heading"
                  className="font-display text-[17px] font-bold text-ink"
                >
                  Completed <span className="ml-1 font-normal text-muted">{completed.length}</span>
                </h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {completed.map((challenge) => (
                  <ChallengeCard key={challenge.id} challenge={challenge} currency={currency} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {challenges.length === 0 && (
        <div className="mt-4 text-center">
          <Link href="/goals" className={buttonClass("ghost", "sm")}>
            Prefer a classic savings goal? Set one up
          </Link>
        </div>
      )}

      {createOpen && (
        <CreateChallengeModal onClose={() => setCreateOpen(false)} currency={currency} />
      )}
    </>
  );
}
