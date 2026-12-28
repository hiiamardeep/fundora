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
  Shield,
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
import { PwaInstallProvider } from "@/components/pwa/PwaInstallProvider";

export interface ShellUser {
  id: string;
  name: string;
  email: string;
  currency: string;
  theme: ThemePreference;
  isDemo: boolean;
  isAdmin: boolean;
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
  const adminActive = isActive(pathname, "/admin");

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-1">
        <Logo href="/dashboard" />
        <ThemeToggle
          initialTheme={user.theme}
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-line bg-surface text-ink-2 transition hover:bg-surface-2 hover:text-ink"
        />
      </div>

      <button type="button" onClick={() => openAdd("expense")} className="btn btn-primary mt-5 h-11 w-full">
        <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
        Add transaction
      </button>

      <nav aria-label="Main navigation" className="mt-6 min-h-0 flex-1 space-y-5 pr-1 lg:overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 pb-2 text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted">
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
                        "group flex h-10 items-center gap-3 rounded-[10px] px-3 text-[13.5px] font-semibold transition-colors",
                        active
                          ? "bg-accent-soft text-accent-ink"
                          : "text-ink-2 hover:bg-surface-2 hover:text-ink",
                      )}
                    >
                      <Icon
                        size={17}
                        strokeWidth={active ? 2.2 : 1.9}
                        className={active ? "text-accent" : "text-muted transition-colors group-hover:text-ink-2"}
                        aria-hidden="true"
                      />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-4 space-y-2 border-t border-line pt-4">
        {user.isAdmin && (
          <Link
            href="/admin"
            aria-current={adminActive ? "page" : undefined}
            className={cn(
              "group flex h-10 items-center gap-3 rounded-[10px] px-3 text-[13.5px] font-semibold transition-colors",
              adminActive ? "bg-accent-soft text-accent-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink",
            )}
          >
            <Shield size={17} strokeWidth={adminActive ? 2.2 : 1.9} className={adminActive ? "text-accent" : "text-muted transition-colors group-hover:text-ink-2"} aria-hidden="true" />
            Admin
          </Link>
        )}
        <Link
          href="/settings"
          aria-current={settingsActive ? "page" : undefined}
          className={cn(
            "group flex h-10 items-center gap-3 rounded-[10px] px-3 text-[13.5px] font-semibold transition-colors",
            settingsActive
              ? "bg-accent-soft text-accent-ink"
              : "text-ink-2 hover:bg-surface-2 hover:text-ink",
          )}
        >
          <Settings
            size={17}
            strokeWidth={settingsActive ? 2.2 : 1.9}
            className={settingsActive ? "text-accent" : "text-muted transition-colors group-hover:text-ink-2"}
            aria-hidden="true"
          />
          Settings
        </Link>

        <div className="flex items-center gap-2.5 rounded-[12px] border border-line bg-surface-2 p-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent font-display text-[12px] font-extrabold text-on-accent">
            {initials(user.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-ink">
              <span className="truncate">{user.name}</span>
              {user.isDemo && <span className="badge shrink-0 bg-warning-soft text-warning">Demo</span>}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-muted">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            aria-label="Sign out"
            title="Sign out"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-muted transition hover:bg-surface-3 hover:text-ink disabled:opacity-50"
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
        {user.isAdmin && (
          <Link
            href="/admin"
            aria-label="Open admin panel"
            title="Admin"
            className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-line bg-surface text-ink-2 transition hover:bg-surface-2 hover:text-ink"
          >
            <Shield size={17} aria-hidden="true" />
          </Link>
        )}
        <ThemeToggle
          initialTheme={user.theme}
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-line bg-surface text-ink-2 transition hover:bg-surface-2 hover:text-ink"
        />
        <Link
          href="/settings"
          aria-label="Open profile and settings"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-accent font-display text-[11.5px] font-extrabold text-on-accent"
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
            active ? "animate-soft-pop bg-accent-soft text-accent-ink" : "text-muted group-hover:text-ink",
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
      <div className="relative mx-auto grid h-[62px] max-w-md grid-cols-5 items-center rounded-[18px] border border-line bg-surface px-1.5 shadow-[0_10px_30px_-18px_rgba(8,32,23,0.35)] dark:shadow-[0_16px_36px_-20px_rgba(0,0,0,0.8)]">
        {MOBILE_NAV.map(item)}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => openAdd("expense")}
            aria-label="Add transaction"
            className="-mt-7 flex h-14 w-14 items-center justify-center rounded-[16px] bg-accent text-on-accent shadow-[0_10px_20px_-10px_rgba(15,138,99,0.7)] ring-[4px] ring-bg transition active:scale-95"
          >
            <Plus size={24} strokeWidth={2.5} aria-hidden="true" />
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
    <div className="min-h-dvh overflow-x-clip">
      <aside className="rail fixed inset-y-0 left-0 z-40 hidden w-[248px] p-4 lg:block">
        <SidebarContent user={user} />
      </aside>

      <div className="lg:pl-[248px]">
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
      <PwaInstallProvider userId={user.id}>
        <ShellFrame user={user}>{children}</ShellFrame>
      </PwaInstallProvider>
    </TransactionModalProvider>
  );
}
