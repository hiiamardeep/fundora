import type { z } from "zod";
import { isValidDateStr } from "./dates";
import { parseAmount } from "./money";
import type { GoalInput } from "./queries";
import type { goalSchema } from "./validation";

/** Turn validated goal form fields into a GoalInput or a friendly error. */
export function goalInputFromBody(
  data: z.infer<typeof goalSchema>,
): { ok: true; input: GoalInput } | { ok: false; error: string } {
  const target = parseAmount(data.target);
  if (!target.ok) return { ok: false, error: target.error };

  let targetDate: string | null = null;
  const rawDate = (data.targetDate ?? "").trim();
  if (rawDate !== "") {
    if (!isValidDateStr(rawDate) || rawDate < "2000-01-01" || rawDate > "2100-12-31") {
      return { ok: false, error: "Choose a valid target date." };
    }
    targetDate = rawDate;
  }
  return {
    ok: true,
    input: { name: data.name, targetMinor: target.minor, targetDate, icon: data.icon, color: data.color },
  };
}
