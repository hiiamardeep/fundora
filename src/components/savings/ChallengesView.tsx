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
import { useToast } from "@/components/providers/ToastProvider";
import { apiFetch, errorMessage } from "@/lib/client";
import { cn } from "@/lib/cn";
import {
  CHALLENGE_TEMPLATES,
  CHALLENGE_THEME_KEYS,
  CHALLENGE_THEMES,
  CUSTOM_TILE_MAX,
  CUSTOM_TILE_MIN,
  CUSTOM_TEMPLATE_KEY,
  buildCustomTiles,
  getChallengeTheme,
  type ChallengeThemeKey,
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
  defaultTheme: ChallengeThemeKey;
}

function getTemplateOptions(currency: string): TemplateOption[] {
  return [
    ...CHALLENGE_TEMPLATES.map((tpl) => ({
      key: tpl.key,
      name: formatMoney(tpl.targetMinor, currency),
      blurb: tpl.blurb,
      targetMinor: tpl.targetMinor,
      tileCount: tpl.tileAmountsMinor.length,
      defaultTheme: tpl.defaultTheme,
    })),
    {
      key: CUSTOM_TEMPLATE_KEY,
      name: "Custom",
      blurb: "Pick your own target amount and choose between 5 and 100 tiles.",
      targetMinor: null,
      tileCount: null,
      defaultTheme: "golden_classic",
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
  const [theme, setTheme] = useState<ChallengeThemeKey>("emerald");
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
  const customTiles = useMemo(() => {
    if (!isCustom || !parsedTarget.ok) return null;
    return buildCustomTiles(parsedTarget.minor, Math.min(CUSTOM_TILE_MAX, Math.max(CUSTOM_TILE_MIN, Math.round(tileCount) || 0)));
  }, [isCustom, parsedTarget, tileCount]);

  function chooseTemplate(option: TemplateOption) {
    setTemplateKey(option.key);
    setTheme(option.defaultTheme);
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
          theme,
          target: isCustom ? target.trim() : "",
          tileCount: isCustom ? tileCount : undefined,
        },
      });
      setCreatedId(response.id);
      setShowSuccess(true);
      toast.success("Challenge created. Tap a tile whenever you set money aside!");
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

  return (
    <>
      <Modal
        open={!showSuccess}
        onClose={() => {
          if (!saving) onClose();
        }}
        title="Start a savings challenge"
        description="Choose a target, pick a look, and mark tiles as saved whenever you put money aside."
        size="xl"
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
              className="flex items-start gap-2.5 rounded-2xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[13px] font-medium leading-snug text-danger"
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
                      "flex flex-col items-start rounded-2xl border p-3 text-left transition",
                      active
                        ? "border-accent bg-accent-soft shadow-[0_0_0_1px_var(--accent)]"
                        : "border-line bg-surface hover:border-line-strong hover:bg-surface-2",
                    )}
                  >
                    <span className="flex w-full items-center justify-between gap-1">
                      <span className="font-display text-[16px] font-extrabold leading-none text-ink">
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
            <div className="rounded-2xl border border-line bg-surface-2/60 p-3.5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="custom-target" className="label">
                    Target amount
                  </label>
                  <div className="flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface px-3 focus-within:border-accent focus-within:shadow-[var(--ring)]">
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

                <div>
                  <label htmlFor="custom-tiles" className="label">
                    Number of tiles
                  </label>
                  <div className="flex items-center gap-2">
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
                  <input
                    type="range"
                    min={CUSTOM_TILE_MIN}
                    max={CUSTOM_TILE_MAX}
                    step={1}
                    value={Math.min(CUSTOM_TILE_MAX, Math.max(CUSTOM_TILE_MIN, Math.round(tileCount) || CUSTOM_TILE_MIN))}
                    onChange={(e) => setTileCount(Number(e.target.value))}
                    aria-label="Tile count slider"
                    className="mt-2.5 w-full accent-[var(--accent)]"
                    disabled={saving}
                  />
                </div>
              </div>
              <p className="mt-3 text-[12px] leading-relaxed text-muted">
                {parsedTarget.ok && customTiles
                  ? `${tileCount} tiles between ${formatMoney(customTiles[0], currency)} and ${formatMoney(
                      customTiles[customTiles.length - 1],
                      currency,
                    )} — the tile amounts add up to exactly ${formatMoney(parsedTarget.minor, currency)}.`
                  : `Between ${CUSTOM_TILE_MIN} and ${CUSTOM_TILE_MAX} tiles. Enter an amount to see how it splits.`}
              </p>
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
                isCustom
                  ? "e.g. Emergency fund booster"
                  : `e.g. ${template.name} Savings Challenge`
              }
              className="input"
            />
            <p className="mt-1.5 text-[12px] text-muted">
              Leave blank and we&apos;ll name it after your target.
            </p>
          </div>

          <fieldset>
            <legend className="label">Board theme</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {CHALLENGE_THEME_KEYS.map((key) => {
                const t = CHALLENGE_THEMES[key];
                const active = theme === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTheme(key)}
                    disabled={saving}
                    className={cn(
                      "flex items-center gap-2.5 rounded-2xl border p-2.5 text-left transition",
                      active
                        ? "border-accent bg-accent-soft shadow-[0_0_0_1px_var(--accent)]"
                        : "border-line bg-surface hover:border-line-strong hover:bg-surface-2",
                    )}
                  >
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center gap-[3px] rounded-xl border border-black/10"
                      style={{ background: t.swatch[0] }}
                      aria-hidden="true"
                    >
                      <span className="h-4 w-[5px] rounded-full" style={{ background: t.swatch[1] }} />
                      <span className="h-3 w-[5px] rounded-full" style={{ background: t.swatch[2] }} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px] font-bold text-ink">{t.name}</span>
                      <span className="block truncate text-[11px] text-muted">{t.tagline}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        </form>
      </Modal>

      {/* Success step */}
      <Modal
        open={showSuccess}
        onClose={goToBoard}
        title="Your challenge is ready!"
        description="Tiles start empty. Every time you set money aside, tap the tile that matches what you saved."
        size="md"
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
        <div className="flex flex-col items-center py-2 text-center">
          <span className="icon-badge h-16 w-16 bg-accent-soft text-accent-ink">
            <Trophy size={30} aria-hidden="true" />
          </span>
          <p className="mt-3 font-display text-[17px] font-extrabold text-ink">
            {name.trim() || (isCustom && parsedTarget.ok
              ? `${formatMoney(parsedTarget.minor, currency)} Savings Challenge`
              : `${template.name} Savings Challenge`)}
          </p>
          <p className="mt-1 text-[13px] text-muted">
            {isCustom && parsedTarget.ok
              ? `${tileCount} tiles · ${formatMoney(parsedTarget.minor, currency)} target`
              : template.targetMinor
                ? `${template.tileCount} tiles · ${formatMoney(template.targetMinor, currency)} target`
                : ""}
          </p>
          <div
            className="mt-4 flex h-20 w-full items-center justify-center rounded-2xl border"
            style={{
              background: getChallengeTheme(theme).board,
              borderColor: getChallengeTheme(theme).panelBorder,
            }}
          >
            <span className="text-[12px] font-semibold" style={{ color: getChallengeTheme(theme).muted }}>
              Theme: {getChallengeTheme(theme).name}
            </span>
          </div>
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
  const theme = getChallengeTheme(challenge.theme);
  const completed = challenge.status === "completed";
  return (
    <Link
      href={`/savings/${challenge.id}`}
      className="group relative flex min-w-0 flex-col overflow-hidden rounded-[24px] border p-4 shadow-[0_18px_36px_-26px_rgba(6,20,14,0.6)] transition duration-200 hover:-translate-y-0.5 sm:p-5"
      style={{
        background: theme.board,
        borderColor: theme.panelBorder,
        color: theme.text,
      }}
    >
      <div
        className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full opacity-25 blur-2xl"
        style={{ background: theme.accent }}
        aria-hidden="true"
      />
      <div className="relative flex items-center justify-between gap-2">
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.08em]"
          style={{
            background: completed ? theme.accent : theme.panel,
            color: completed ? theme.accentText : theme.text,
            border: `1px solid ${theme.panelBorder}`,
          }}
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
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.09em]" style={{ color: theme.muted }}>
          {theme.name}
        </span>
      </div>

      <h3 className="relative mt-3 line-clamp-2 font-display text-[17px] font-extrabold leading-snug" style={{ color: theme.text }}>
        {challenge.name}
      </h3>

      <div className="relative mt-4 flex items-end justify-between gap-3">
        <div>
          <p className="num text-[22px] font-extrabold leading-none" style={{ color: theme.accent }}>
            {formatMoney(challenge.savedMinor, currency)}
          </p>
          <p className="mt-1.5 text-[11.5px]" style={{ color: theme.muted }}>
            saved of {formatMoney(challenge.targetMinor, currency)}
          </p>
        </div>
        <span className="num text-[15px] font-bold" style={{ color: theme.text }}>
          {challenge.pct}%
        </span>
      </div>

      <div className="relative mt-3">
        <div
          role="progressbar"
          aria-label={`${challenge.name} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(clampPct(challenge.pct))}
          className="h-1.5 w-full overflow-hidden rounded-full"
          style={{ background: theme.ringTrack }}
        >
          <div
            className="h-full rounded-full transition-[width] duration-700 ease-out"
            style={{ width: `${clampPct(challenge.pct)}%`, background: theme.accent }}
          />
        </div>
      </div>

      <div className="relative mt-4 flex items-center justify-between gap-2 text-[11.5px]" style={{ color: theme.muted }}>
        <span>
          {challenge.savedCount} of {challenge.tileCount} tiles saved
        </span>
        <span className="font-semibold" style={{ color: theme.text }}>
          {completed
            ? challenge.completedAt
              ? `Completed ${formatDate(challenge.completedAt.slice(0, 10), "short")}`
              : "Completed"
            : "Open board →"}
        </span>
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
            description="Pick a target like ₹20,000, then tap tiles as you put money aside. It's a simple, satisfying way to build a cushion — and it never touches your expense totals."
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
              <h2 id="open-challenges-heading" className="font-display text-[17px] font-extrabold text-ink">
                In progress <span className="ml-1 text-muted">{open.length}</span>
              </h2>
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus size={15} strokeWidth={2.4} aria-hidden="true" />
                New challenge
              </Button>
            </div>
            {open.length === 0 ? (
              <div className="card px-4 py-6 text-center">
                <p className="text-[13px] font-semibold text-ink">Nothing in progress right now</p>
                <p className="mt-1 text-[12.5px] text-muted">
                  All caught up! Start a new challenge whenever you&apos;re ready for the next goal.
                </p>
              </div>
            ) : (
              <div
                className={cn(
                  "stagger grid gap-4 sm:grid-cols-2",
                  open.length !== 2 && "xl:grid-cols-3",
                )}
              >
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
                <h2 id="completed-challenges-heading" className="font-display text-[17px] font-extrabold text-ink">
                  Completed <span className="ml-1 text-muted">{completed.length}</span>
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
