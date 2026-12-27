import test from "node:test";
import assert from "node:assert/strict";
import {
  formatMoney,
  minorToInput,
  parseAmount,
  parseOptionalAmount,
  progressPct,
  sanitizeAmountInput,
  splitIntoNaiveTiles,
} from "../money";
import {
  addDays,
  addMonthsToKey,
  formatRangeLabel,
  lastNMonths,
  monthRange,
  resolvePreset,
  todayStr,
} from "../dates";
import {
  CHALLENGE_TEMPLATES,
  buildCustomTiles,
  buildRandomTiles,
} from "../challenges";
import {
  buildInsights,
  niceCeiling,
  savingsRate,
  summarize,
} from "../analytics";
import type { AnalyticsCategoryRow } from "../types";

test("parseAmount handles Indian grouping, currency symbols and decimals exactly", () => {
  assert.deepEqual(parseAmount("1,00,000"), { ok: true, minor: 10000000 });
  assert.deepEqual(parseAmount("₹1,250.50"), { ok: true, minor: 125050 });
  assert.deepEqual(parseAmount("0.1"), { ok: true, minor: 10 });
  assert.deepEqual(parseAmount("0.05"), { ok: true, minor: 5 });
  assert.deepEqual(parseAmount("100."), { ok: true, minor: 10000 });
  assert.deepEqual(parseAmount("19.99"), { ok: true, minor: 1999 });
  assert.equal(parseAmount("0").ok, false);
  assert.equal(parseAmount("").ok, false);
  assert.equal(parseAmount("-50").ok, false);
  assert.equal(parseAmount("12.345").ok, false);
  assert.equal(parseAmount("abc").ok, false);
  assert.equal(parseAmount("1e5").ok, false);
});

test("parseOptionalAmount treats blank and zero as 0", () => {
  assert.deepEqual(parseOptionalAmount(""), { ok: true, minor: 0 });
  assert.deepEqual(parseOptionalAmount(undefined), { ok: true, minor: 0 });
  assert.deepEqual(parseOptionalAmount("0.00"), { ok: true, minor: 0 });
  assert.deepEqual(parseOptionalAmount("500"), { ok: true, minor: 50000 });
  assert.equal(parseOptionalAmount("abc").ok, false);
});

test("formatMoney uses Indian grouping for INR", () => {
  assert.equal(formatMoney(10000000, "INR"), "₹1,00,000");
  assert.equal(formatMoney(1234567, "INR"), "₹12,345.67");
  assert.equal(formatMoney(500000, "INR"), "₹5,000");
  assert.equal(formatMoney(125050, "USD"), "$1,250.50");
  assert.equal(formatMoney(125050, "USD", { compact: false }), "$1,250.50");
  assert.equal(minorToInput(125050), "1250.50");
  assert.equal(minorToInput(50000), "500");
});

test("amount input sanitising keeps a valid decimal shape", () => {
  assert.equal(sanitizeAmountInput("12a.345.6"), "12.34");
  assert.equal(sanitizeAmountInput("1,00,000"), "100000");
  assert.equal(sanitizeAmountInput(".5"), ".5");
});

test("date presets resolve in local calendar time", () => {
  const now = new Date(2026, 11, 24, 15, 30); // Thu, 24 Dec 2026
  assert.equal(todayStr(now), "2026-12-24");
  assert.deepEqual(resolvePreset("today", now), { from: "2026-12-24", to: "2026-12-24" });
  assert.deepEqual(resolvePreset("week", now), { from: "2026-12-21", to: "2026-12-27" });
  assert.deepEqual(resolvePreset("month", now), { from: "2026-12-01", to: "2026-12-31" });
  assert.deepEqual(resolvePreset("year", now), { from: "2026-01-01", to: "2026-12-31" });
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.deepEqual(monthRange("2024-02"), { from: "2024-02-01", to: "2024-02-29" });
  assert.equal(addMonthsToKey("2026-01", -1), "2025-12");
  assert.deepEqual(lastNMonths(3, "2026-01"), ["2025-11", "2025-12", "2026-01"]);
  assert.equal(formatRangeLabel("2026-12-01", "2026-12-31"), "1 – 31 December 2026");
});

test("every default challenge template has 20 tiles that sum exactly to its target", () => {
  assert.equal(CHALLENGE_TEMPLATES.length, 5);
  const expected: Record<string, number> = {
    "5000": 500000,
    "10000": 1000000,
    "20000": 2000000,
    "50000": 5000000,
    "100000": 10000000,
  };
  for (const tpl of CHALLENGE_TEMPLATES) {
    assert.equal(tpl.tileAmountsMinor.length, 20, tpl.key);
    assert.equal(tpl.targetMinor, expected[tpl.key], tpl.key);
    assert.equal(
      tpl.tileAmountsMinor.reduce((a, b) => a + b, 0),
      expected[tpl.key],
      tpl.key,
    );
    assert.ok(tpl.tileAmountsMinor.every((n) => Number.isInteger(n) && n > 0));
  }
});

test("random tiles vary, stay positive and add up exactly to the target", () => {
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (const [target, count] of [
    [2_000_000, 20],
    [10_000_000, 20],
    [500_000, 20],
    [100_001, 7],
    [97, 5],
    [250_000, 100],
  ] as const) {
    const tiles = buildRandomTiles(target, count, rng);
    assert.equal(tiles.length, count, `${target}/${count}`);
    assert.equal(tiles.reduce((sum, value) => sum + value, 0), target, `${target}/${count}`);
    assert.ok(tiles.every((value) => Number.isInteger(value) && value > 0), `${target}/${count}`);
    if (count > 1) assert.ok(new Set(tiles).size > 1, `expected varied tiles for ${target}/${count}`);
  }
});

test("custom tiles split any target exactly, even when not divisible", () => {
  const tiles = buildCustomTiles(100000, 3); // ₹1,000 across 3 tiles
  assert.deepEqual(tiles, [33333, 33333, 33334]);
  assert.equal(tiles.reduce((a, b) => a + b, 0), 100000);
  assert.ok(tiles[0] <= tiles[1] && tiles[1] <= tiles[2]);

  const many = buildCustomTiles(2000000, 100);
  assert.equal(many.length, 100);
  assert.equal(many.reduce((a, b) => a + b, 0), 2000000);
  assert.deepEqual(splitIntoNaiveTiles(100, 3), [34, 33, 33]);
});

test("summaries, savings rate and progress are derived without double counting", () => {
  const totals = summarize([
    { type: "income", amountMinor: 8500000 },
    { type: "income", amountMinor: 1600000 },
    { type: "expense", amountMinor: 1800000 },
    { type: "expense", amountMinor: 1200000 },
  ]);
  assert.equal(totals.incomeMinor, 10100000);
  assert.equal(totals.expenseMinor, 3000000);
  assert.equal(totals.netMinor, 7100000);
  assert.equal(totals.txCount, 4);
  assert.equal(savingsRate(100000, 60000), 40);
  assert.equal(savingsRate(0, 5000), null);
  assert.equal(progressPct(12500, 25000), 50);
  assert.equal(progressPct(5000, 0), 0);
});

test("niceCeiling rounds chart axes to friendly values", () => {
  assert.equal(niceCeiling(0), 0);
  assert.equal(niceCeiling(97), 100);
  assert.equal(niceCeiling(123), 150);
  assert.equal(niceCeiling(10132000), 12000000);
});

function category(
  name: string,
  current: number,
  previous: number,
  categoryId = name,
): AnalyticsCategoryRow {
  return {
    categoryId,
    name,
    icon: "shopping-bag",
    totalMinor: current,
    prevMinor: previous,
    changeMinor: current - previous,
    count: 2,
    pct: 50,
  };
}

const money = (minor: number) => formatMoney(minor, "INR");

test("insights are never fabricated without enough data", () => {
  const empty = buildInsights({
    current: { incomeMinor: 0, expenseMinor: 0, netMinor: 0, incomeCount: 0, expenseCount: 0, txCount: 0 },
    previous: { incomeMinor: 0, expenseMinor: 0, netMinor: 0, expenseCount: 0 },
    categories: [],
    highest: null,
    budget: null,
    daysLeftInMonth: 10,
    formatMoney: money,
  });
  assert.equal(empty.length, 0);

  const tooFew = buildInsights({
    current: { incomeMinor: 5000000, expenseMinor: 400000, netMinor: 4600000, incomeCount: 1, expenseCount: 2, txCount: 3 },
    previous: { incomeMinor: 0, expenseMinor: 0, netMinor: 0, expenseCount: 2 },
    categories: [category("Shopping", 400000, 100000)],
    highest: { name: "Shopping", totalMinor: 400000, pct: 100 },
    budget: null,
    daysLeftInMonth: 10,
    formatMoney: money,
  });
  assert.equal(tooFew.length, 0);
});

test("insights report real category and savings changes when data is sufficient", () => {
  const insights = buildInsights({
    current: { incomeMinor: 10132000, expenseMinor: 4456500, netMinor: 5675500, incomeCount: 3, expenseCount: 16, txCount: 19 },
    previous: { incomeMinor: 9080000, expenseMinor: 4061500, netMinor: 5018500, expenseCount: 20 },
    categories: [
      category("Shopping", 914800, 499800),
      category("Food & Groceries", 1033000, 972000),
      category("Rent", 1800000, 1800000),
    ],
    highest: { name: "Rent", totalMinor: 1800000, pct: 40 },
    budget: { limitMinor: 5000000, spentMinor: 4456500, pct: 89 },
    daysLeftInMonth: 7,
    formatMoney: money,
  });
  const texts = insights.map((i) => i.text);
  assert.ok(texts.some((t) => t === "You spent ₹4,150 more on shopping this month than last month."));
  assert.ok(texts.some((t) => t.includes("Your savings increased by 13% compared to last month.")));
  assert.ok(texts.some((t) => t.includes("89% of your monthly budget")));
  // Small grocery swing (₹610, 6%) must not be reported as a meaningful insight.
  assert.ok(!texts.some((t) => t.includes("groceries")));
});

test("savings insight avoids misleading percentages when last month had no income", () => {
  const insights = buildInsights({
    current: { incomeMinor: 5000000, expenseMinor: 1000000, netMinor: 4000000, incomeCount: 1, expenseCount: 5, txCount: 6 },
    previous: { incomeMinor: 0, expenseMinor: 0, netMinor: 0, expenseCount: 4 },
    categories: [],
    highest: null,
    budget: { limitMinor: 1000000, spentMinor: 1200000, pct: 120 },
    daysLeftInMonth: 5,
    formatMoney: money,
  });
  const texts = insights.map((i) => i.text);
  assert.ok(!texts.some((t) => t.includes("increased by")));
  assert.ok(texts.some((t) => t === "You've gone over your monthly budget by ₹2,000."));
});
