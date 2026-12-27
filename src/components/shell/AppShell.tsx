"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  ChartColumn,
  House,
  LoaderCircle,
  LogOut,
  PiggyBank,
  Plus,
  Settings,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { ThemeToggle } from "./ThemeToggle";
import { TransactionModalProvider, useTransactionModal } from "@/components/transactions/TransactionModalProvider";
import { apiFetch } from "@/lib/client";
import { cn } from "@/lib/cn";
import { applyThemePreference } from "@/lib/theme";
import type { Category, ThemePreference } from "@/lib/types";

export interface ShellUser {
  name: string;
  email: string;
  currency: string;
  theme: ThemePreference;
  isDemo: boolean;
}

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Workspace",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: House },
      { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
      { href: "/income", label: "Income", icon: TrendingUp },
      { href: "/expenses", label: "Expenses", icon: TrendingDown },
      { href: "/budgets", label: "Budgets", icon: Wallet },
    ],
  },
  {
    label: "Grow & plan",
    items: [
      { href: "/savings", label: "Savings", icon: PiggyBank },
      { href: "/goals", label: "Savings Goals", icon: Target },
      { href: "/reports", label: "Reports", icon: ChartColumn },
    ],
  },
];

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function SidebarContent({ user }: { user: ShellUser }) {
  const pathname = usePathname();
  const router = useRouter();
  const { openAdd } = useTransactionModal();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Even if the request fails, send the person back to sign-in.
    }
    router.replace("/login");
    router.refresh();
  }

  const settingsActive = isActive(pathname, "/settings");

  return (
    <div className="relative flex h-full flex-col">
      <div className="pointer-events-none absolute -right-20 top-40 h-56 w-56 rounded-full border border-white/[0.05]" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-28 top-56 h-56 w-56 rounded-full border border-white/[0.04]" aria-hidden="true" />

      <div className="relative flex items-center justify-between px-1">
        <Logo variant="light" href="/dashboard" />
        <ThemeToggle
          initialTheme={user.theme}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/70 transition hover:bg-white/10 hover:text-white"
        />
      </div>

      <button
        type="button"
        onClick={() => openAdd("expense")}
        className="group relative mt-6 flex h-11 w-full items-center justify-center gap-2.5 rounded-full bg-[#e4fbf1] px-4 text-[13.5px] font-bold text-[#073b2c] shadow-[0_16px_30px_-18px_rgba(4,32,23,0.9)] transition hover:bg-white active:scale-[0.98]"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#3cdc9c] to-[#0b7453] text-white shadow-sm transition group-hover:scale-105">
          <Plus size={14} strokeWidth={2.6} aria-hidden="true" />
        </span>
        Add transaction
      </button>

      <nav aria-label="Main navigation" className="relative mt-6 min-h-0 flex-1 space-y-5 overflow-y-auto pr-1">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.17em] text-white/40">
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const active = isActive(pathname, item.href);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group flex h-10 items-center gap-3 rounded-2xl px-3 text-[13.5px] font-semibold transition-all",
                        active
                          ? "bg-white/[0.12] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                          : "text-white/62 hover:bg-white/[0.06] hover:text-white",
                      )}
                    >
                      <Icon
                        size={18}
                        strokeWidth={active ? 2.2 : 1.9}
                        className={active ? "text-[#7cf0c1]" : "text-white/45 transition-colors group-hover:text-white/85"}
                        aria-hidden="true"
                      />
                      {item.label}
                      {active && (
                        <span
                          className="ml-auto h-1.5 w-1.5 rounded-full bg-[#7cf0c1] shadow-[0_0_0_3px_rgba(124,240,193,0.16)]"
                          aria-hidden="true"
                        />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="relative mt-4 space-y-2 border-t border-white/10 pt-4">
        <Link
          href="/settings"
          aria-current={settingsActive ? "page" : undefined}
          className={cn(
            "group flex h-10 items-center gap-3 rounded-2xl px-3 text-[13.5px] font-semibold transition-all",
            settingsActive
              ? "bg-white/[0.12] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
              : "text-white/62 hover:bg-white/[0.06] hover:text-white",
          )}
        >
          <Settings
            size={18}
            strokeWidth={settingsActive ? 2.2 : 1.9}
            className={settingsActive ? "text-[#7cf0c1]" : "text-white/45 transition-colors group-hover:text-white/85"}
            aria-hidden="true"
          />
          Settings
          {settingsActive && (
            <span
              className="ml-auto h-1.5 w-1.5 rounded-full bg-[#7cf0c1] shadow-[0_0_0_3px_rgba(124,240,193,0.16)]"
              aria-hidden="true"
            />
          )}
        </Link>

        <div className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.06] p-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#ffd15c] to-[#f0a93a] font-display text-[12px] font-extrabold text-[#3a2a04] shadow-[0_6px_14px_-8px_rgba(0,0,0,0.6)]">
            {initials(user.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-white">
              <span className="truncate">{user.name}</span>
              {user.isDemo && (
                <span className="badge shrink-0 bg-[#ffd15c]/15 text-[#ffd15c]">Demo</span>
              )}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-white/45">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            aria-label="Sign out"
            title="Sign out"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/50 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
          >
            {signingOut ? (
              <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
            ) : (
              <LogOut size={16} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function MobileTopBar({ user }: { user: ShellUser }) {
  return (
    <header className="sticky top-0 z-30 flex h-[60px] items-center justify-between border-b border-line/70 bg-bg/80 px-4 backdrop-blur-xl lg:hidden">
      <Logo size="sm" href="/dashboard" />
      <div className="flex items-center gap-1.5">
        <ThemeToggle
          initialTheme={user.theme}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-ink-2 shadow-sm transition hover:border-line-strong hover:text-ink"
        />
        <Link
          href="/settings"
          aria-label="Open profile and settings"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#3cdc9c] to-[#0b7453] font-display text-[11.5px] font-extrabold text-white shadow-[0_8px_16px_-9px_rgba(11,116,83,0.85)] ring-2 ring-surface"
        >
          {initials(user.name)}
        </Link>
      </div>
    </header>
  );
}

const MOBILE_NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/dashboard", label: "Home", icon: House },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
];

const MOBILE_NAV_RIGHT: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/savings", label: "Savings", icon: PiggyBank },
  { href: "/settings", label: "Profile", icon: Settings },
];

function MobileNav() {
  const pathname = usePathname();
  const { openAdd } = useTransactionModal();

  const item = (entry: { href: string; label: string; icon: LucideIcon }) => {
    const active = isActive(pathname, entry.href);
    const Icon = entry.icon;
    return (
      <Link
        key={entry.href}
        href={entry.href}
        aria-current={active ? "page" : undefined}
        className="group flex flex-col items-center justify-center gap-0.5 py-1.5"
      >
        <span
          className={cn(
            "flex h-7 w-11 items-center justify-center rounded-full transition-colors",
            active ? "bg-accent-soft text-accent-ink" : "text-muted group-hover:text-ink",
          )}
        >
          <Icon size={19} strokeWidth={active ? 2.3 : 1.9} aria-hidden="true" />
        </span>
        <span
          className={cn(
            "text-[10px] font-bold leading-none tracking-[0.01em] transition-colors",
            active ? "text-accent-ink" : "text-muted",
          )}
        >
          {entry.label}
        </span>
      </Link>
    );
  };

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 lg:hidden"
    >
      <div className="relative mx-auto grid h-[66px] max-w-md grid-cols-5 items-center rounded-[24px] border border-line bg-surface/92 px-1.5 shadow-[0_22px_44px_-20px_rgba(8,32,23,0.45)] backdrop-blur-xl dark:shadow-[0_24px_48px_-20px_rgba(0,0,0,0.8)]">
        {MOBILE_NAV.map(item)}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => openAdd("expense")}
            aria-label="Add transaction"
            className="-mt-8 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#3cdc9c] via-[#12a374] to-[#0b7453] text-white shadow-[0_16px_28px_-10px_rgba(15,138,99,0.85)] ring-[5px] ring-bg transition active:scale-95"
          >
            <Plus size={26} strokeWidth={2.5} aria-hidden="true" />
          </button>
          <span className="sr-only">Add</span>
        </div>
        {MOBILE_NAV_RIGHT.map(item)}
      </div>
    </nav>
  );
}

function ShellFrame({ user, children }: { user: ShellUser; children: ReactNode }) {
  useEffect(() => {
    applyThemePreference(user.theme, true);
  }, [user.theme]);

  return (
    <div className="min-h-dvh">
      <aside className="rail fixed inset-y-0 left-0 z-40 hidden w-[272px] p-5 lg:block">
        <SidebarContent user={user} />
      </aside>

      <div className="lg:pl-[272px]">
        <MobileTopBar user={user} />
        <main className="mx-auto w-full max-w-[1280px] px-4 pb-32 pt-5 sm:px-6 sm:pt-6 lg:px-8 lg:pb-14 lg:pt-8">
          {children}
        </main>
      </div>

      <MobileNav />
    </div>
  );
}

export function AppShell({
  user,
  categories,
  children,
}: {
  user: ShellUser;
  categories: Category[];
  children: ReactNode;
}) {
  return (
    <TransactionModalProvider categories={categories} currency={user.currency}>
      <ShellFrame user={user}>{children}</ShellFrame>
    </TransactionModalProvider>
  );
}
