"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { cn } from "@/lib/cn";

const SCENES = [
  {
    src: "/cold-start/wake-1.svg",
    title: "Waking up the piggy bank…",
    note: "It takes its beauty sleep very seriously.",
  },
  {
    src: "/cold-start/wake-2.svg",
    title: "Bribing the server with coffee…",
    note: "Small cup, very big nap.",
  },
  {
    src: "/cold-start/wake-3.svg",
    title: "Urging the hamster to run faster…",
    note: "No overtime pay, just vibes.",
  },
];

const LATE_NOTES = [
  "Still here? Render is defrosting its hobby plan.",
  "Almost there — your coins are stretching.",
  "Deep cold start. Sending warm thoughts through the tubes.",
];

export function WakeUpAnimation({
  variant = "overlay",
  delayMs = 0,
}: {
  variant?: "overlay" | "inline";
  delayMs?: number;
}) {
  const [ready, setReady] = useState(delayMs === 0);
  const [scene, setScene] = useState(0);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (delayMs === 0) return;
    const timer = setTimeout(() => setReady(true), delayMs);
    return () => clearTimeout(timer);
  }, [delayMs]);

  useEffect(() => {
    const interval = setInterval(() => setScene((prev) => (prev + 1) % SCENES.length), 3200);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const started = Date.now();
    const interval = setInterval(() => {
      setSeconds(Math.floor((Date.now() - started) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const current = SCENES[scene];
  const lateNote = seconds >= 24 ? LATE_NOTES[2] : seconds >= 12 ? LATE_NOTES[1] : seconds >= 7 ? LATE_NOTES[0] : null;

  const content = (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn(
        "flex w-full flex-col items-center text-center",
        variant === "overlay" ? "max-w-sm" : "mx-auto max-w-md",
      )}
    >
      {!ready ? (
        <div className="flex flex-col items-center gap-3 py-10">
          <Logo size="sm" />
          <div className="flex gap-1.5">
            {[0, 1, 2].map((dot) => (
              <span
                key={dot}
                className="h-1.5 w-1.5 animate-bounce rounded-full bg-accent"
                style={{ animationDelay: `${dot * 140}ms` }}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className={cn("card w-full p-6 sm:p-7", variant === "overlay" && "shadow-[0_24px_70px_-30px_rgba(11,58,44,0.45)]")}>
          <div className="flex justify-center">
            <Logo size="sm" />
          </div>

          <div className="relative mx-auto mt-5 h-[176px] w-[176px] sm:h-[196px] sm:w-[196px]">
            {SCENES.map((item, index) => (
              <div
                key={item.src}
                aria-hidden={index !== scene}
                className={cn(
                  "absolute inset-0 transition-all duration-500 ease-out",
                  index === scene ? "scale-100 opacity-100" : "scale-90 opacity-0",
                )}
              >
                <Image
                  src={item.src}
                  alt={index === scene ? item.title : ""}
                  width={196}
                  height={196}
                  unoptimized
                  priority
                  className={cn("h-full w-full", index === scene && "animate-cold-float")}
                />
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-center gap-1.5" aria-hidden="true">
            {SCENES.map((item, index) => (
              <span
                key={item.src}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-300",
                  index === scene ? "w-5 bg-accent" : "w-1.5 bg-line-strong",
                )}
              />
            ))}
          </div>

          <p key={current.title} className="animate-rise-in mt-4 font-display text-[17px] font-extrabold tracking-[-0.025em] text-ink">
            {current.title}
          </p>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
            {lateNote ?? current.note}
          </p>

          <div className="cold-progress relative mt-5 h-1.5 w-full overflow-hidden rounded-full bg-surface-2" aria-hidden="true" />
          <p className="num mt-2.5 text-[10.5px] font-semibold text-muted">
            {seconds >= 3 ? `Warming up · ${seconds}s` : "Warming up…"}
          </p>
        </div>
      )}
    </div>
  );

  if (variant === "inline") return content;

  return (
    <div className="animate-fade-in fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-bg/85 px-5 backdrop-blur-md">
      {content}
    </div>
  );
}
