export type ChallengeThemeKey =
  | "golden_classic"
  | "emerald"
  | "ocean"
  | "rose"
  | "minimal_white"
  | "dark_premium";

export interface ChallengeTheme {
  key: ChallengeThemeKey;
  name: string;
  tagline: string;
  board: string;
  panel: string;
  panelBorder: string;
  text: string;
  muted: string;
  tileBg: string;
  tileText: string;
  tileBorder: string;
  tileShadow: string;
  savedBg: string;
  savedText: string;
  savedBorder: string;
  accent: string;
  accentText: string;
  ringTrack: string;
  swatch: [string, string, string];
}

export const CHALLENGE_THEMES: Record<ChallengeThemeKey, ChallengeTheme> = {
  golden_classic: {
    key: "golden_classic",
    name: "Golden Classic",
    tagline: "Bold gold tiles on deep navy",
    board:
      "radial-gradient(1100px 480px at 12% -10%, #1D3F80 0%, transparent 62%), linear-gradient(160deg, #0A1838 0%, #0C1E44 55%, #081430 100%)",
    panel: "rgba(255,255,255,0.05)",
    panelBorder: "rgba(147,174,230,0.2)",
    text: "#F7FAFF",
    muted: "#A3B6DC",
    tileBg: "linear-gradient(160deg, #FFE07A 0%, #F8C63C 46%, #E7A80B 100%)",
    tileText: "#1B2440",
    tileBorder: "rgba(255,255,255,0.38)",
    tileShadow:
      "0 12px 24px -12px rgba(247,197,56,0.6), inset 0 1px 0 rgba(255,255,255,0.55)",
    savedBg: "rgba(255,255,255,0.07)",
    savedText: "#FFD65C",
    savedBorder: "rgba(255,214,92,0.42)",
    accent: "#FFD15C",
    accentText: "#1B2440",
    ringTrack: "rgba(255,255,255,0.13)",
    swatch: ["#0C1E44", "#F8C63C", "#FFE07A"],
  },
  emerald: {
    key: "emerald",
    name: "Emerald Green",
    tagline: "Fresh mint on forest green",
    board:
      "radial-gradient(1000px 460px at 86% -12%, #127A5E 0%, transparent 62%), linear-gradient(160deg, #04281F 0%, #06402F 55%, #032019 100%)",
    panel: "rgba(255,255,255,0.055)",
    panelBorder: "rgba(167,243,208,0.18)",
    text: "#F0FDF7",
    muted: "#9BD4C0",
    tileBg: "linear-gradient(160deg, #8DF0C8 0%, #34D399 50%, #10B981 100%)",
    tileText: "#042A1E",
    tileBorder: "rgba(255,255,255,0.32)",
    tileShadow:
      "0 12px 24px -12px rgba(52,211,153,0.55), inset 0 1px 0 rgba(255,255,255,0.5)",
    savedBg: "rgba(255,255,255,0.07)",
    savedText: "#6EE7B7",
    savedBorder: "rgba(110,231,183,0.42)",
    accent: "#6EE7B7",
    accentText: "#042A1E",
    ringTrack: "rgba(255,255,255,0.13)",
    swatch: ["#06402F", "#34D399", "#A7F3D0"],
  },
  ocean: {
    key: "ocean",
    name: "Ocean Blue",
    tagline: "Calm sky blue on midnight blue",
    board:
      "radial-gradient(1000px 460px at 18% -14%, #1D62AE 0%, transparent 62%), linear-gradient(160deg, #071C36 0%, #0C2C55 55%, #06172D 100%)",
    panel: "rgba(255,255,255,0.055)",
    panelBorder: "rgba(147,197,253,0.2)",
    text: "#F0F7FF",
    muted: "#9DBDE0",
    tileBg: "linear-gradient(160deg, #B8E9FF 0%, #5EC2F5 50%, #2F9FE0 100%)",
    tileText: "#06233D",
    tileBorder: "rgba(255,255,255,0.34)",
    tileShadow:
      "0 12px 24px -12px rgba(94,194,245,0.55), inset 0 1px 0 rgba(255,255,255,0.5)",
    savedBg: "rgba(255,255,255,0.07)",
    savedText: "#8BD3FF",
    savedBorder: "rgba(125,211,252,0.42)",
    accent: "#7DD3FC",
    accentText: "#06233D",
    ringTrack: "rgba(255,255,255,0.14)",
    swatch: ["#0C2C55", "#5EC2F5", "#BAE6FD"],
  },
  rose: {
    key: "rose",
    name: "Rose Pink",
    tagline: "Soft blush on deep plum",
    board:
      "radial-gradient(1000px 460px at 82% -12%, #84224F 0%, transparent 62%), linear-gradient(160deg, #2C0A1C 0%, #45112C 55%, #240815 100%)",
    panel: "rgba(255,255,255,0.06)",
    panelBorder: "rgba(253,164,175,0.2)",
    text: "#FFF1F5",
    muted: "#E0A9BC",
    tileBg: "linear-gradient(160deg, #FFD9DF 0%, #FDA4AF 50%, #F4728C 100%)",
    tileText: "#4A0A22",
    tileBorder: "rgba(255,255,255,0.36)",
    tileShadow:
      "0 12px 24px -12px rgba(244,114,140,0.55), inset 0 1px 0 rgba(255,255,255,0.5)",
    savedBg: "rgba(255,255,255,0.07)",
    savedText: "#FFB3C0",
    savedBorder: "rgba(253,164,175,0.44)",
    accent: "#FDA4AF",
    accentText: "#4A0A22",
    ringTrack: "rgba(255,255,255,0.14)",
    swatch: ["#45112C", "#FDA4AF", "#FFE4E8"],
  },
  minimal_white: {
    key: "minimal_white",
    name: "Minimal White",
    tagline: "Clean paper white with emerald marks",
    board: "linear-gradient(180deg, #FFFFFF 0%, #F3F7F3 100%)",
    panel: "#FFFFFF",
    panelBorder: "#E1E8E2",
    text: "#0F1B16",
    muted: "#68776F",
    tileBg: "#FFFFFF",
    tileText: "#0F1B16",
    tileBorder: "#DCE4DD",
    tileShadow: "0 1px 2px rgba(15,27,22,0.05), 0 10px 20px -14px rgba(15,27,22,0.25)",
    savedBg: "linear-gradient(160deg, #17A577 0%, #0B8A5F 100%)",
    savedText: "#FFFFFF",
    savedBorder: "transparent",
    accent: "#0B8A5F",
    accentText: "#FFFFFF",
    ringTrack: "#E2EAE4",
    swatch: ["#FFFFFF", "#0B8A5F", "#DDEFE7"],
  },
  dark_premium: {
    key: "dark_premium",
    name: "Dark Premium",
    tagline: "Graphite tiles with pearl white finishes",
    board:
      "radial-gradient(900px 420px at 50% -20%, #2D2D36 0%, transparent 65%), linear-gradient(165deg, #0B0B0D 0%, #131316 55%, #0A0A0C 100%)",
    panel: "rgba(255,255,255,0.04)",
    panelBorder: "rgba(255,255,255,0.11)",
    text: "#F6F6F8",
    muted: "#9B9BA6",
    tileBg: "linear-gradient(160deg, #2E2E36 0%, #1D1D22 100%)",
    tileText: "#F4F4F6",
    tileBorder: "rgba(255,255,255,0.12)",
    tileShadow: "inset 0 1px 0 rgba(255,255,255,0.08), 0 12px 22px -14px rgba(0,0,0,0.9)",
    savedBg: "linear-gradient(160deg, #FCFCFD 0%, #D7D7DF 100%)",
    savedText: "#111114",
    savedBorder: "transparent",
    accent: "#F4F4F6",
    accentText: "#111114",
    ringTrack: "rgba(255,255,255,0.11)",
    swatch: ["#131316", "#2E2E36", "#E8E8EE"],
  },
};

export const CHALLENGE_THEME_KEYS = Object.keys(CHALLENGE_THEMES) as ChallengeThemeKey[];

export function getChallengeTheme(key: string | null | undefined): ChallengeTheme {
  if (key && key in CHALLENGE_THEMES) return CHALLENGE_THEMES[key as ChallengeThemeKey];
  return CHALLENGE_THEMES.golden_classic;
}

export function isChallengeTheme(value: unknown): value is ChallengeThemeKey {
  return typeof value === "string" && value in CHALLENGE_THEMES;
}

interface TileGroup {
  amountMinor: number;
  count: number;
}

/** Interleave tile groups so big and small amounts are spread across the grid. */
function interleaveGroups(groups: TileGroup[]): number[] {
  const remaining = groups.map((g) => ({ ...g }));
  const out: number[] = [];
  const big = remaining[0];
  const mid = remaining[1];
  const small = remaining[2];
  while (big.count > 0 || mid.count > 0 || small.count > 0) {
    if (big.count > 0) {
      out.push(big.amountMinor);
      big.count--;
    }
    if (mid.count > 0) {
      out.push(mid.amountMinor);
      mid.count--;
    }
    // two small tiles per round keeps the groups evenly spread
    let smallPushed = 0;
    while (small.count > 0 && smallPushed < 2) {
      out.push(small.amountMinor);
      small.count--;
      smallPushed++;
    }
  }
  return out;
}

export interface ChallengeTemplate {
  key: string;
  targetMinor: number;
  tileAmountsMinor: number[];
  blurb: string;
  defaultTheme: ChallengeThemeKey;
}

function template(
  key: string,
  groups: TileGroup[],
  blurb: string,
  defaultTheme: ChallengeThemeKey,
): ChallengeTemplate {
  const tileAmountsMinor = interleaveGroups(groups);
  const targetMinor = tileAmountsMinor.reduce((sum, n) => sum + n, 0);
  return { key, targetMinor, tileAmountsMinor, blurb, defaultTheme };
}

export const CHALLENGE_TEMPLATES: ChallengeTemplate[] = [
  template(
    "5000",
    [
      { amountMinor: 50_000, count: 5 },
      { amountMinor: 25_000, count: 5 },
      { amountMinor: 12_500, count: 10 },
    ],
    "A gentle 20-tile starter challenge.",
    "golden_classic",
  ),
  template(
    "10000",
    [
      { amountMinor: 100_000, count: 5 },
      { amountMinor: 50_000, count: 5 },
      { amountMinor: 25_000, count: 10 },
    ],
    "The everyday favourite — 20 tiles to ten thousand.",
    "golden_classic",
  ),
  template(
    "20000",
    [
      { amountMinor: 200_000, count: 5 },
      { amountMinor: 100_000, count: 5 },
      { amountMinor: 50_000, count: 10 },
    ],
    "A steady step up for a bigger cushion.",
    "emerald",
  ),
  template(
    "50000",
    [
      { amountMinor: 500_000, count: 5 },
      { amountMinor: 250_000, count: 5 },
      { amountMinor: 125_000, count: 10 },
    ],
    "Twenty focused tiles on the way to fifty thousand.",
    "ocean",
  ),
  template(
    "100000",
    [
      { amountMinor: 1_000_000, count: 5 },
      { amountMinor: 500_000, count: 5 },
      { amountMinor: 250_000, count: 10 },
    ],
    "A lakh in twenty bold milestones.",
    "dark_premium",
  ),
];

export const CUSTOM_TEMPLATE_KEY = "custom";
export const CUSTOM_TILE_MIN = 5;
export const CUSTOM_TILE_MAX = 100;

export type RandomSource = () => number;

function allocateUnits(units: number, tileCount: number, rng: RandomSource): number[] {
  // Give every tile a random weight, then split the target into whole units.
  // Amounts stay positive and always add up exactly to the target.
  const weights = Array.from({ length: tileCount }, () => 0.5 + Math.min(Math.max(rng(), 0), 1));
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  const allocated = weights.map((weight) => Math.floor((weight / totalWeight) * units));
  let used = allocated.reduce((sum, value) => sum + value, 0);

  // Share out any rounding leftovers one unit at a time, at random.
  while (used < units) {
    allocated[Math.floor(Math.min(Math.max(rng(), 0), 0.999999) * tileCount)] += 1;
    used += 1;
  }
  // Pull back from the largest tiles if flooring overshot.
  while (used > units) {
    let largest = 0;
    for (let i = 1; i < allocated.length; i++) {
      if (allocated[i] > allocated[largest]) largest = i;
    }
    if (allocated[largest] <= 0) break;
    allocated[largest] -= 1;
    used -= 1;
  }
  // No zero-value tiles: borrow one unit from the biggest neighbour.
  for (let i = 0; i < allocated.length; i++) {
    if (allocated[i] > 0) continue;
    let largest = 0;
    for (let j = 1; j < allocated.length; j++) {
      if (allocated[j] > allocated[largest]) largest = j;
    }
    if (allocated[largest] > 1) {
      allocated[largest] -= 1;
      allocated[i] = 1;
    }
  }
  return allocated;
}

/**
 * Build a board of random amount tiles that add up exactly to the target.
 * Tile order is shuffled as part of the random allocation.
 */
export function buildRandomTiles(
  targetMinor: number,
  tileCount: number,
  rng: RandomSource = Math.random,
): number[] {
  if (!Number.isInteger(tileCount) || tileCount < 1) return [];
  if (!Number.isInteger(targetMinor) || targetMinor < tileCount) return [];
  if (tileCount === 1) return [targetMinor];

  // Keep amounts in clean whole rupees when the target is large enough;
  // fall back to minor units for tiny targets.
  const unit = targetMinor >= tileCount * 100 ? 100 : 1;
  const totalUnits = Math.floor(targetMinor / unit);
  const remainder = targetMinor - totalUnits * unit;

  const amounts = allocateUnits(totalUnits, tileCount, rng).map((value) => value * unit);
  if (remainder > 0) {
    const index = Math.floor(Math.min(Math.max(rng(), 0), 0.999999) * tileCount);
    amounts[index] += remainder;
  }
  return amounts;
}

/** Split a custom target into ascending tiles whose sum is exactly the target. */
export function buildCustomTiles(targetMinor: number, tileCount: number): number[] {
  // The leftover minor units go on the last tiles so the grid reads small → large.
  const base = Math.floor(targetMinor / tileCount);
  const remainder = targetMinor - base * tileCount;
  return Array.from(
    { length: tileCount },
    (_, index) => base + (index >= tileCount - remainder ? 1 : 0),
  );
}

export function formatTemplateName(targetMinor: number, formattedTarget: string): string {
  return `${formattedTarget} Savings Challenge`;
}
