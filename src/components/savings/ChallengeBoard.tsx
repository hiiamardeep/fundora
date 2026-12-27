"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Flag,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
  Undo2,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/providers/ToastProvider";
import { apiFetch, errorMessage } from "@/lib/client";
import { cn } from "@/lib/cn";
import { getChallengeTheme } from "@/lib/challenges";
import { formatDate } from "@/lib/dates";
import { clampPct, formatMoney } from "@/lib/money";
import type { ChallengeDetail, ChallengeTile } from "@/lib/types";

type BoardAction =
  | { type: "undo"; tile: ChallengeTile }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "reset" }
  | { type: "delete" };

const CONFETTI_COLORS = ["#FFD15C", "#34D399", "#60A5FA", "#F472B6", "#FCA5A5", "#A78BFA"];
const CONFETTI = Array.from({ length: 30 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  dx: `${((i * 53) % 130) - 65}px`,
  rot: `${((i * 97) % 900) - 450}deg`,
  delay: `${(i % 10) * 0.09}s`,
  duration: `${2.3 + (i % 5) * 0.35}s`,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  width: i % 3 === 0 ? 8 : 6,
  height: i % 3 === 0 ? 13 : 8,
  round: i % 2 === 0,
}));

function Confetti() {
  if (typeof document === "undefined") return null;
  return createPortal(
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[95] overflow-hidden">
      {CONFETTI.map((c, i) => (
        <span
          key={i}
          className="absolute top-0 block"
          style={
            {
              left: c.left,
              width: c.width,
              height: c.height,
              background: c.color,
              borderRadius: c.round ? "999px" : "2px",
              "--dx": c.dx,
              "--rot": c.rot,
              animation: `confettiFall ${c.duration} cubic-bezier(0.2, 0.6, 0.4, 1) ${c.delay} forwards`,
            } as CSSProperties
          }
        />
      ))}
    </div>,
    document.body,
  );
}

function eventCopy(
  action: string,
  amountMinor: number,
  tilePosition: number | null,
  currency: string,
): { title: string; detail: string } {
  switch (action) {
    case "saved":
      return {
        title: `Tile ${tilePosition ?? ""} marked saved`.replace("  ", " "),
        detail: `+${formatMoney(amountMinor, currency)} set aside`,
      };
    case "unsaved":
      return {
        title: `Tile ${tilePosition ?? ""} reopened`.replace("  ", " "),
        detail: `−${formatMoney(amountMinor, currency)} removed from the challenge`,
      };
    case "completed":
      return { title: "Challenge completed!", detail: "Every tile is marked saved." };
    case "paused":
      return { title: "Challenge paused", detail: "Saved tiles were kept safely in place." };
    case "resumed":
      return { title: "Challenge resumed", detail: "Back to saving, one tile at a time." };
    case "reset":
      return { title: "Challenge reset", detail: "All tiles were cleared to start fresh." };
    case "created":
      return { title: "Challenge created", detail: "A fresh board, ready for its first tile." };
    default:
      return { title: action, detail: "" };
  }
}

function EventIcon({ action }: { action: string }) {
  const common = { size: 14, strokeWidth: 2.2, "aria-hidden": true } as const;
  switch (action) {
    case "saved":
      return <Check {...common} />;
    case "unsaved":
      return <Undo2 {...common} />;
    case "completed":
      return <Trophy {...common} />;
    case "paused":
      return <Pause {...common} />;
    case "resumed":
      return <Play {...common} />;
    case "reset":
      return <RotateCcw {...common} />;
    default:
      return <Flag {...common} />;
  }
}

export function ChallengeBoard({
  challenge,
  currency,
}: {
  challenge: ChallengeDetail;
  currency: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const theme = getChallengeTheme(challenge.theme);

  const [tiles, setTiles] = useState<ChallengeTile[]>(challenge.tiles);
  const [status, setStatus] = useState<ChallengeDetail["status"]>(challenge.status);
  const [completedAt, setCompletedAt] = useState<string | null>(challenge.completedAt);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const pendingRef = useRef(0);
  const [justSaved, setJustSaved] = useState<string | null>(null);
  const popTimer = useRef<number | null>(null);
  const [action, setAction] = useState<BoardAction | null>(null);
  const [celebrate, setCelebrate] = useState(false);

  useEffect(() => {
    return () => {
      if (popTimer.current) window.clearTimeout(popTimer.current);
    };
  }, []);

  const targetMinor = challenge.targetMinor;
  const savedMinor = tiles.reduce((sum, t) => sum + (t.saved ? t.amountMinor : 0), 0);
  const savedCount = tiles.filter((t) => t.saved).length;
  const pct = targetMinor > 0 ? Math.round((savedMinor / targetMinor) * 100) : 0;

  function applyServerDetail(detail: ChallengeDetail) {
    setTiles(detail.tiles);
    setStatus(detail.status);
    setCompletedAt(detail.completedAt);
  }

  function flashSaved(id: string) {
    setJustSaved(id);
    if (popTimer.current) window.clearTimeout(popTimer.current);
    popTimer.current = window.setTimeout(() => setJustSaved(null), 520);
  }

  async function handleTileClick(tile: ChallengeTile) {
    if (pendingIds.has(tile.id)) return;
    if (status === "paused") {
      toast.info("This challenge is paused. Resume it to keep marking tiles.");
      return;
    }
    if (tile.saved) {
      setAction({ type: "undo", tile });
      return;
    }

    // Optimistically fill the tile so the tap feels instant.
    pendingRef.current += 1;
    setPendingIds((prev) => new Set(prev).add(tile.id));
    setTiles((prev) => prev.map((t) => (t.id === tile.id ? { ...t, saved: true } : t)));
    flashSaved(tile.id);

    try {
      const response = await apiFetch<{ challenge: ChallengeDetail }>(
        `/api/challenges/${challenge.id}/tiles`,
        { method: "POST", body: { tileId: tile.id, saved: true } },
      );
      const serverTile = response.challenge.tiles.find((t) => t.id === tile.id);
      setTiles((prev) =>
        prev.map((t) =>
          t.id === tile.id ? { ...t, saved: true, savedAt: serverTile?.savedAt ?? new Date().toISOString() } : t,
        ),
      );
      const wasCompleted = status === "completed";
      setStatus(response.challenge.status);
      setCompletedAt(response.challenge.completedAt);
      if (response.challenge.status === "completed" && !wasCompleted) {
        setCelebrate(true);
      }
      router.refresh();
    } catch (err) {
      // Roll the tile back if the save didn't stick.
      setTiles((prev) => prev.map((t) => (t.id === tile.id ? { ...t, saved: false } : t)));
      setJustSaved(null);
      toast.error(errorMessage(err));
    } finally {
      pendingRef.current = Math.max(0, pendingRef.current - 1);
      setPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(tile.id);
        return next;
      });
    }
  }

  async function runAction() {
    if (!action) return;
    const current = action;

    if (current.type === "undo") {
      const response = await apiFetch<{ challenge: ChallengeDetail }>(
        `/api/challenges/${challenge.id}/tiles`,
        { method: "POST", body: { tileId: current.tile.id, saved: false } },
      );
      applyServerDetail(response.challenge);
      toast.success(
        `Tile ${current.tile.position} reopened — ${formatMoney(current.tile.amountMinor, currency)} removed from this challenge.`,
      );
      router.refresh();
      return;
    }

    if (current.type === "delete") {
      await apiFetch(`/api/challenges/${challenge.id}`, { method: "DELETE" });
      setAction(null);
      toast.success("Challenge deleted.");
      router.push("/savings");
      router.refresh();
      return;
    }

    const response = await apiFetch<{ challenge: ChallengeDetail }>(
      `/api/challenges/${challenge.id}`,
      { method: "PATCH", body: { action: current.type } },
    );
    applyServerDetail(response.challenge);
    if (current.type === "pause") toast.success("Challenge paused. Your tiles are safe.");
    if (current.type === "resume") toast.success("Challenge resumed. Ready when you are.");
    if (current.type === "reset") toast.success("Challenge reset. A clean board awaits.");
    router.refresh();
  }

  const dialogCopy = (() => {
    if (!action) return null;
    if (action.type === "undo") {
      return {
        title: "Undo this saved tile?",
        description: `Tile #${action.tile.position} (${formatMoney(action.tile.amountMinor, currency)}) will be marked as not saved and removed from your challenge total. You can always tap it again later.`,
        confirmLabel: "Undo tile",
        tone: "danger" as const,
      };
    }
    if (action.type === "pause") {
      return {
        title: "Pause this challenge?",
        description:
          "Your saved tiles stay exactly as they are, but you won't be able to mark new tiles until you resume. You can pick it back up anytime.",
        confirmLabel: "Pause challenge",
        tone: "primary" as const,
      };
    }
    if (action.type === "resume") {
      return {
        title: "Resume this challenge?",
        description: "Your board becomes active again and you can keep marking tiles as saved.",
        confirmLabel: "Resume challenge",
        tone: "primary" as const,
      };
    }
    if (action.type === "reset") {
      return {
        title: "Reset all tiles?",
        description: `All ${savedCount} saved ${savedCount === 1 ? "tile" : "tiles"} will be cleared and this challenge's history will start over. This can't be undone.`,
        confirmLabel: "Reset challenge",
        tone: "danger" as const,
      };
    }
    return {
      title: "Delete this challenge?",
      description:
        "The board and its history will be permanently removed. Your income, expenses, budgets and other savings stay completely untouched.",
      confirmLabel: "Delete challenge",
      tone: "danger" as const,
    };
  })();

  const themedButton =
    "inline-flex h-9 items-center justify-center gap-1.5 rounded-full border px-3.5 text-[12.5px] font-semibold transition hover:brightness-110 active:scale-95 disabled:pointer-events-none disabled:opacity-50";
  const themedButtonStyle: CSSProperties = {
    background: theme.panel,
    borderColor: theme.panelBorder,
    color: theme.text,
  };

  const badgeBg = theme.key === "minimal_white" ? "#ffffff" : theme.accent;
  const badgeFg = theme.key === "minimal_white" ? "#0B8A5F" : theme.accentText;
  const manyTiles = tiles.length > 30;

  return (
    <div className="animate-rise-in">
      <Link
        href="/savings"
        className="link mb-4 inline-flex items-center gap-1.5 text-[13px] font-semibold no-underline hover:underline"
      >
        <ArrowLeft size={15} aria-hidden="true" /> All savings challenges
      </Link>

      {/* Themed board */}
      <section
        className="relative overflow-hidden rounded-[28px] border p-4 shadow-[0_28px_60px_-34px_rgba(4,16,12,0.7)] sm:p-6"
        style={{ background: theme.board, borderColor: theme.panelBorder, color: theme.text }}
        aria-labelledby="challenge-title"
      >
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.09em]"
                style={{
                  background: status === "completed" ? theme.accent : theme.panel,
                  color: status === "completed" ? theme.accentText : theme.text,
                  border: `1px solid ${theme.panelBorder}`,
                }}
              >
                {status === "completed" ? (
                  <>
                    <Trophy size={12} aria-hidden="true" /> Completed
                  </>
                ) : status === "paused" ? (
                  <>
                    <Pause size={12} aria-hidden="true" /> Paused
                  </>
                ) : (
                  <>
                    <SpanDot color={theme.accent} /> Active
                  </>
                )}
              </span>
              <span
                className="rounded-full px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.09em]"
                style={{ background: theme.panel, color: theme.muted, border: `1px solid ${theme.panelBorder}` }}
              >
                {theme.name}
              </span>
            </div>
            <h1
              id="challenge-title"
              className="mt-3 break-words font-display text-[25px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[31px]"
              style={{ color: theme.text }}
            >
              {challenge.name}
            </h1>
            <p className="mt-1.5 text-[12.5px]" style={{ color: theme.muted }}>
              Started {formatDate(challenge.createdAt.slice(0, 10), "medium")} · {tiles.length}{" "}
              {tiles.length === 1 ? "tile" : "tiles"}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-1.5">
            {status === "active" && (
              <button type="button" className={themedButton} style={themedButtonStyle} onClick={() => setAction({ type: "pause" })}>
                <Pause size={14} aria-hidden="true" /> Pause
              </button>
            )}
            {status === "paused" && (
              <button type="button" className={themedButton} style={themedButtonStyle} onClick={() => setAction({ type: "resume" })}>
                <Play size={14} aria-hidden="true" /> Resume
              </button>
            )}
            <button type="button" className={themedButton} style={themedButtonStyle} onClick={() => setAction({ type: "reset" })}>
              <RotateCcw size={14} aria-hidden="true" /> Reset
            </button>
            <button type="button" className={themedButton} style={themedButtonStyle} onClick={() => setAction({ type: "delete" })}>
              <Trash2 size={14} aria-hidden="true" /> Delete
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="relative mt-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em]" style={{ color: theme.muted }}>
              Saved so far
            </p>
            <p className="num mt-1 text-[30px] font-extrabold leading-none sm:text-[38px]" style={{ color: theme.accent }}>
              {formatMoney(savedMinor, currency)}
            </p>
            <p className="mt-1.5 text-[12px] font-medium" style={{ color: theme.muted }}>
              of {formatMoney(targetMinor, currency)} target
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em]" style={{ color: theme.muted }}>
              Progress
            </p>
            <p className="num mt-1 text-[24px] font-extrabold leading-none sm:text-[28px]" style={{ color: theme.text }}>
              {pct}%
            </p>
            <p className="mt-1.5 text-[12px] font-medium" style={{ color: theme.muted }}>
              {savedCount} of {tiles.length} tiles saved
            </p>
          </div>
        </div>

        <div
          role="progressbar"
          aria-label="Challenge progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(clampPct(pct))}
          className="relative mt-4 h-2.5 w-full overflow-hidden rounded-full"
          style={{ background: theme.ringTrack }}
        >
          <div
            className="h-full rounded-full transition-[width] duration-700 ease-out"
            style={{ width: `${clampPct(pct)}%`, background: theme.accent }}
          />
        </div>

        {status === "paused" && (
          <div
            className="relative mt-4 flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 text-[12.5px] leading-relaxed"
            style={{ background: theme.panel, borderColor: theme.panelBorder, color: theme.text }}
            role="status"
          >
            <Pause size={16} className="mt-0.5 shrink-0" style={{ color: theme.accent }} aria-hidden="true" />
            <span>
              <strong className="font-bold">This challenge is paused.</strong>{" "}
              <span style={{ color: theme.muted }}>
                Your saved tiles are safe. Resume whenever you&apos;re ready to continue.
              </span>
            </span>
          </div>
        )}

        {status === "completed" && (
          <div
            className="relative mt-4 flex flex-col gap-2 rounded-2xl border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
            style={{ background: theme.panel, borderColor: theme.panelBorder }}
            role="status"
          >
            <div className="flex items-start gap-3">
              <span
                className="icon-badge h-9 w-9 shrink-0"
                style={{ background: theme.accent, color: theme.accentText }}
              >
                <Trophy size={17} aria-hidden="true" />
              </span>
              <div>
                <p className="font-display text-[14.5px] font-extrabold" style={{ color: theme.text }}>
                  Challenge complete — {formatMoney(targetMinor, currency)} set aside!
                </p>
                <p className="mt-0.5 text-[12px]" style={{ color: theme.muted }}>
                  {completedAt
                    ? `Finished on ${formatDate(completedAt.slice(0, 10), "medium")}. `
                    : ""}
                  Every tile is saved. Tap a saved tile to reopen the challenge if you need to.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Tiles */}
        <div className="relative mt-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12.5px] font-semibold" style={{ color: theme.text }}>
              {status === "completed"
                ? "All tiles saved — beautiful work."
                : status === "paused"
                  ? "Resume the challenge to tap tiles again."
                  : "Tap a tile the moment you set that amount aside."}
            </p>
            <span className="text-[11.5px]" style={{ color: theme.muted }}>
              Tap a saved tile to undo
            </span>
          </div>

          <div
            className={cn(
              "grid gap-2 sm:gap-3",
              manyTiles ? "grid-cols-5 sm:grid-cols-8 lg:grid-cols-10" : "grid-cols-4 sm:grid-cols-5",
            )}
          >
            {tiles.map((tile) => {
              const pending = pendingIds.has(tile.id);
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => handleTileClick(tile)}
                  aria-pressed={tile.saved}
                  aria-label={`Tile ${tile.position}: ${formatMoney(tile.amountMinor, currency)}. ${
                    tile.saved ? "Saved. Activate to undo." : "Not saved. Activate to mark as saved."
                  }`}
                  className={cn(
                    "group relative flex aspect-square flex-col items-center justify-center rounded-2xl border p-1 text-center align-middle transition duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
                    tile.saved
                      ? "hover:-translate-y-0.5"
                      : status === "paused"
                        ? "opacity-70"
                        : "hover:-translate-y-1 active:scale-95",
                    justSaved === tile.id && "animate-tile-pop",
                    pending && "opacity-75",
                  )}
                  style={
                    tile.saved
                      ? {
                          background: theme.savedBg,
                          color: theme.savedText,
                          borderColor: theme.savedBorder,
                          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)",
                        }
                      : {
                          background: theme.tileBg,
                          color: theme.tileText,
                          borderColor: theme.tileBorder,
                          boxShadow: theme.tileShadow,
                        }
                  }
                >
                  <span className="absolute left-2 top-1.5 text-[10px] font-bold leading-none opacity-60">
                    {String(tile.position).padStart(2, "0")}
                  </span>
                  {tile.saved && (
                    <span
                      className="animate-check-pop absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full"
                      style={{ background: badgeBg, color: badgeFg }}
                      aria-hidden="true"
                    >
                      <Check size={11} strokeWidth={3.2} />
                    </span>
                  )}
                  <span
                    className={cn(
                      "num px-0.5 font-extrabold leading-tight",
                      manyTiles ? "text-[10px] sm:text-[11px]" : "text-[12px] sm:text-[15px]",
                      tile.saved && "mt-1.5",
                    )}
                  >
                    {formatMoney(tile.amountMinor, currency)}
                  </span>
                  <span className="mt-1 text-[8.5px] font-bold uppercase tracking-[0.08em] opacity-70 sm:text-[9.5px]">
                    {tile.saved ? "Saved" : "Tap to save"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Guidance + history */}
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-12">
        <section className="card p-4 sm:p-5 lg:col-span-5" aria-labelledby="how-it-works-heading">
          <h2 id="how-it-works-heading" className="font-display text-[16px] font-bold text-ink sm:text-[17px]">
            How this board works
          </h2>
          <ol className="mt-4 space-y-3.5">
            {[
              "Pick any tile that matches the amount you're putting aside today.",
              "Tap it to mark it saved. Tap it again if you need to undo it.",
              "Mark every tile saved to complete the challenge and celebrate.",
            ].map((step, index) => (
              <li key={step} className="flex items-start gap-3">
                <span className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[11.5px] font-extrabold text-accent-ink">
                  {index + 1}
                </span>
                <p className="text-[13px] leading-relaxed text-ink-2">{step}</p>
              </li>
            ))}
          </ol>
          <p className="mt-4 rounded-2xl bg-surface-2 px-3.5 py-3 text-[12px] leading-relaxed text-muted">
            Savings challenges are tracked separately from your ledger. Marking a tile never creates
            an expense or income entry, and these amounts don&apos;t change your Available Balance or
            budgets.
          </p>
        </section>

        <section className="card p-4 sm:p-5 lg:col-span-7" aria-labelledby="challenge-history-heading">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 id="challenge-history-heading" className="font-display text-[16px] font-bold text-ink sm:text-[17px]">
                Challenge history
              </h2>
              <p className="mt-0.5 text-xs text-muted">Every tile, pause and milestone, newest first.</p>
            </div>
            <span className="icon-badge h-9 w-9 bg-surface-2 text-ink-2">
              <Sparkles size={16} aria-hidden="true" />
            </span>
          </div>

          {challenge.events.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line-strong/70 px-4 py-6 text-center text-[13px] text-muted">
              No activity yet. Your challenge history will appear here as you save.
            </p>
          ) : (
            <ol className="relative space-y-0">
              {challenge.events.map((event, index) => {
                const copy = eventCopy(event.action, event.amountMinor, event.tilePosition, currency);
                const positive = event.action === "saved" || event.action === "completed" || event.action === "resumed";
                const negative = event.action === "unsaved";
                return (
                  <li key={event.id} className="relative flex gap-3 pb-4 last:pb-0">
                    {index < challenge.events.length - 1 && (
                      <span className="absolute left-[15px] top-8 h-[calc(100%-24px)] w-px bg-line" aria-hidden="true" />
                    )}
                    <span
                      className={cn(
                        "icon-badge relative z-[1] h-8 w-8 shrink-0",
                        positive
                          ? "bg-accent-soft text-accent-ink"
                          : negative
                            ? "bg-warning-soft text-warning"
                            : "bg-surface-3 text-muted",
                      )}
                    >
                      <EventIcon action={event.action} />
                    </span>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                        <p className="text-[13px] font-bold text-ink">{copy.title}</p>
                        <time className="shrink-0 text-[11px] font-medium text-muted">{event.when}</time>
                      </div>
                      {copy.detail && (
                        <p
                          className={cn(
                            "mt-0.5 text-[12px] leading-snug",
                            event.action === "saved"
                              ? "font-semibold text-accent-ink"
                              : negative
                                ? "font-semibold text-warning"
                                : "text-muted",
                          )}
                        >
                          {copy.detail}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>

      {/* Confirmation dialog */}
      <ConfirmDialog
        open={action !== null}
        onClose={() => setAction(null)}
        onConfirm={runAction}
        title={dialogCopy?.title ?? ""}
        description={dialogCopy?.description}
        confirmLabel={dialogCopy?.confirmLabel}
        tone={dialogCopy?.tone}
      />

      {/* Completion celebration */}
      {celebrate && <Confetti />}
      <Modal
        open={celebrate}
        onClose={() => setCelebrate(false)}
        title="Challenge complete!"
        description="Every single tile is saved. That's something to be proud of."
        size="sm"
        footer={
          <Button onClick={() => setCelebrate(false)} className="w-full sm:w-auto">
            <Sparkles size={16} aria-hidden="true" /> Love it — keep going
          </Button>
        }
      >
        <div className="flex flex-col items-center py-3 text-center">
          <span className="animate-pulse-ring icon-badge h-20 w-20 bg-accent-soft text-accent-ink">
            <Trophy size={38} aria-hidden="true" />
          </span>
          <p className="num mt-4 text-[32px] font-extrabold leading-none text-ink">
            {formatMoney(targetMinor, currency)}
          </p>
          <p className="mt-1.5 text-[13px] text-muted">set aside across {tiles.length} saved tiles</p>
          <div className="mt-4 flex flex-wrap justify-center gap-1.5" aria-hidden="true">
            {tiles.slice(0, 10).map((tile) => (
              <span
                key={tile.id}
                className="h-6 w-6 rounded-lg"
                style={{ background: theme.tileBg, boxShadow: theme.tileShadow, border: `1px solid ${theme.tileBorder}` }}
              />
            ))}
            {tiles.length > 10 && (
              <span className="flex h-6 items-center px-1.5 text-[11px] font-bold text-muted">
                +{tiles.length - 10}
              </span>
            )}
          </div>
          <p className="mt-4 text-[12px] leading-relaxed text-muted">
            This challenge stays in your Completed list so you can revisit it anytime. Challenge
            savings are tracked separately from income and expenses.
          </p>
        </div>
      </Modal>
    </div>
  );
}

function SpanDot({ color }: { color: string }) {
  return <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} aria-hidden="true" />;
}
