"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { applyThemePreference } from "@/lib/theme";
import type { ThemePreference } from "@/lib/types";

function subscribeToTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", onChange);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", onChange);
  };
}

function getThemeSnapshot(): boolean {
  return document.documentElement.classList.contains("dark");
}

function getServerThemeSnapshot(): boolean {
  return false;
}

export function ThemeToggle({
  initialTheme,
  className,
  variant = "icon",
}: {
  initialTheme: ThemePreference;
  className?: string;
  variant?: "icon" | "pill";
}) {
  const router = useRouter();
  const dark = useSyncExternalStore(subscribeToTheme, getThemeSnapshot, getServerThemeSnapshot);

  // Keep local storage and the document in sync with the saved preference.
  useEffect(() => {
    applyThemePreference(initialTheme, true);
  }, [initialTheme]);

  async function toggle() {
    // Resolve "system" against what is actually showing right now.
    const currentlyDark = document.documentElement.classList.contains("dark");
    const next: ThemePreference = currentlyDark ? "light" : "dark";
    applyThemePreference(next, true);
    try {
      await apiFetch("/api/settings", { method: "PATCH", body: { theme: next } });
      router.refresh();
    } catch {
      // Keep the local preference even if the network request failed.
    }
  }

  if (variant === "pill") {
    return (
      <button type="button" onClick={toggle} className={className} aria-label="Toggle color theme">
        {dark ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className={
        className ??
        "btn btn-secondary btn-icon btn-sm rounded-full text-ink-2"
      }
    >
      {dark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
    </button>
  );
}
