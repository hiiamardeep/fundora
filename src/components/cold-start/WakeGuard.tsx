"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { WakeUpAnimation } from "./WakeUpAnimation";

const HEARTBEAT_MS = 4 * 60 * 1000;
const SHOW_AFTER_MS = 1200;
const MAX_OVERLAY_MS = 45 * 1000;

/**
 * Keeps a Render hobby instance awake while the tab is open, and shows a
 * playful animation whenever navigation takes longer than a normal beat.
 */
export function WakeGuard() {
  const [show, setShow] = useState(false);
  const timers = useRef<number[]>([]);

  const clearPending = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    setShow(false);
  }, []);

  /* Keep the instance warm so the first click after idle isn't a cold start. */
  useEffect(() => {
    const ping = () => {
      if (document.visibilityState !== "visible") return;
      fetch("/api/health", { cache: "no-store" }).catch(() => {});
    };
    const initial = window.setTimeout(ping, 1500);
    const interval = window.setInterval(ping, HEARTBEAT_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") ping();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", ping);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", ping);
    };
  }, []);

  /* Show the animation only when a transition is actually slow. */
  useEffect(() => {
    const startPending = () => {
      clearPending();
      const showTimer = window.setTimeout(() => setShow(true), SHOW_AFTER_MS);
      const maxTimer = window.setTimeout(() => clearPending(), MAX_OVERLAY_MS);
      timers.current = [showTimer, maxTimer];
    };

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as HTMLElement | null)?.closest?.("a");
      if (!anchor) return;
      if (anchor.hasAttribute("download") || anchor.getAttribute("target") === "_blank") return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      try {
        const url = new URL(href, window.location.href);
        if (url.origin !== window.location.origin) return;
        if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      } catch {
        return;
      }
      startPending();
    };

    const onSubmit = (event: SubmitEvent) => {
      const form = event.target as HTMLFormElement | null;
      if (!form || form.method.toLowerCase() === "dialog") return;
      startPending();
    };

    // Next.js updates history on completed client navigations.
    const originalPush = history.pushState;
    const originalReplace = history.replaceState;
    history.pushState = function (...args) {
      clearPending();
      return originalPush.apply(this, args);
    };
    history.replaceState = function (...args) {
      clearPending();
      return originalReplace.apply(this, args);
    };

    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    window.addEventListener("popstate", clearPending);
    window.addEventListener("pageshow", clearPending);

    return () => {
      clearPending();
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("popstate", clearPending);
      window.removeEventListener("pageshow", clearPending);
      history.pushState = originalPush;
      history.replaceState = originalReplace;
    };
  }, [clearPending]);

  return show ? <WakeUpAnimation variant="overlay" /> : null;
}
