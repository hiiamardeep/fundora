import type { ThemePreference } from "./types";

export const THEME_STORAGE_KEY = "fundora-theme";

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

/** Apply a theme preference to the document and optionally remember it locally. */
export function applyThemePreference(pref: ThemePreference, persist = true): void {
  if (typeof document === "undefined") return;
  const dark =
    pref === "dark" ||
    (pref === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, pref);
    } catch {
      // Storage can be unavailable in private mode; the DB still holds the preference.
    }
  }
}
