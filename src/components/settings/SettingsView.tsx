"use client";

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Check,
  CircleAlert,
  Coins,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  KeyRound,
  LoaderCircle,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Pencil,
  Plus,
  Save,
  ShieldAlert,
  Sparkles,
  Sun,
  Tag,
  Trash2,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Modal } from "@/components/ui/Modal";
import { Panel } from "@/components/ui/Panel";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/providers/ToastProvider";
import { PwaInstallSettings } from "@/components/pwa/PwaInstallProvider";
import { apiFetch, errorMessage } from "@/lib/client";
import { CATEGORY_ICON_OPTIONS } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { CURRENCY_CODES, CURRENCIES, formatMoney } from "@/lib/money";
import { applyThemePreference } from "@/lib/theme";
import type { Category, ThemePreference, User } from "@/lib/types";
import type { TxType } from "@/lib/catalog";

/* ---------------------------------- switch --------------------------------- */

function Switch({
  checked,
  onChange,
  disabled,
  label,
  description,
  id,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label: string;
  description: string;
  id: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <label htmlFor={id} className="block cursor-pointer text-[13.5px] font-bold text-ink">
          {label}
        </label>
        <p className="mt-0.5 text-[12px] leading-relaxed text-muted">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50",
          checked ? "border-transparent bg-accent" : "border-line-strong bg-surface-3",
        )}
      >
        <span
          className={cn(
            "inline-block h-[18px] w-[18px] rounded-full bg-white shadow-[0_1px_3px_rgba(8,20,15,0.3)] transition-transform duration-200",
            checked ? "translate-x-[22px]" : "translate-x-[3px]",
          )}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}

/* --------------------------------- profile --------------------------------- */

function ProfileSection({ user }: { user: User }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = name.trim() !== user.name || email.trim().toLowerCase() !== user.email;
  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !dirty) return;
    setError(null);
    if (name.trim().length < 2) {
      setError("Name should be at least 2 characters.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    setSaving(true);
    try {
      const nextName = name.trim();
      const nextEmail = email.trim().toLowerCase();
      await apiFetch("/api/settings", {
        method: "PATCH",
        body: { name: nextName, email: nextEmail },
      });
      setName(nextName);
      setEmail(nextEmail);
      toast.success("Profile updated.");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Still send the person to sign-in even if the request fails.
    }
    router.replace("/login");
    router.refresh();
  }

  return (
    <Panel
      title="Profile"
      subtitle="The name and email tied to your Fundora account"
      action={
        <span className="icon-badge h-9 w-9 bg-surface-2 text-ink-2">
          <UserRound size={17} aria-hidden="true" />
        </span>
      }
    >
      <div className="mb-4 flex items-center gap-3 rounded-2xl bg-surface-2/70 px-3.5 py-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-soft font-display text-[15px] font-extrabold text-accent-ink">
          {initials || "P"}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-bold text-ink">{user.name}</p>
          <p className="truncate text-[12px] text-muted">
            {user.isDemo ? "Demo explorer" : "Member since"}{" "}
            {user.isDemo ? "· sample data included" : new Date(user.createdAt).toLocaleDateString(undefined, { month: "long", year: "numeric" })}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[13px] font-medium leading-snug text-danger"
          >
            <CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="settings-name" className="label">
              Full name
            </label>
            <input
              id="settings-name"
              type="text"
              autoComplete="name"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={saving}
              className="input"
            />
          </div>
          <div>
            <label htmlFor="settings-email" className="label">
              Email address
            </label>
            <input
              id="settings-email"
              type="email"
              autoComplete="email"
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={saving}
              className="input"
            />
          </div>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12px] text-muted">Your email is used only to sign in.</p>
          <Button type="submit" size="sm" disabled={saving || !dirty} className="sm:shrink-0">
            {saving ? (
              <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <Save size={14} aria-hidden="true" />
            )}
            {saving ? "Saving…" : "Save profile"}
          </Button>
        </div>
      </form>

      <div className="mt-4 flex flex-col gap-3 border-t border-line/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[13px] font-bold text-ink">Sign out</p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
            Sign out of this device. Your data stays safe.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={handleSignOut}
          disabled={signingOut}
          className="sm:shrink-0"
        >
          {signingOut ? (
            <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
          ) : (
            <LogOut size={14} aria-hidden="true" />
          )}
          {signingOut ? "Signing out…" : "Sign out"}
        </Button>
      </div>
    </Panel>
  );
}

/* -------------------------------- appearance ------------------------------- */

const THEME_OPTIONS: { value: ThemePreference; label: string; hint: string; Icon: typeof Sun }[] = [
  { value: "light", label: "Light", hint: "Bright and warm", Icon: Sun },
  { value: "dark", label: "Dark", hint: "Easy on the eyes", Icon: Moon },
  { value: "system", label: "System", hint: "Matches your device", Icon: Monitor },
];

function AppearanceSection({ initialTheme }: { initialTheme: ThemePreference }) {
  const router = useRouter();
  const toast = useToast();
  const [theme, setTheme] = useState<ThemePreference>(initialTheme);
  const [saving, setSaving] = useState<ThemePreference | null>(null);

  async function choose(next: ThemePreference) {
    if (next === theme || saving) return;
    const previous = theme;
    setTheme(next);
    applyThemePreference(next);
    setSaving(next);
    try {
      await apiFetch("/api/settings", { method: "PATCH", body: { theme: next } });
      toast.success(`Appearance set to ${THEME_OPTIONS.find((o) => o.value === next)?.label}.`);
      router.refresh();
    } catch (err) {
      setTheme(previous);
      applyThemePreference(previous);
      toast.error(errorMessage(err));
    } finally {
      setSaving(null);
    }
  }

  return (
    <Panel
      title="Appearance"
      subtitle="Choose how Fundora looks on this account"
      action={
        <span className="icon-badge h-9 w-9 bg-surface-2 text-ink-2">
          <Palette size={17} aria-hidden="true" />
        </span>
      }
    >
      <div className="grid grid-cols-3 gap-2.5" role="group" aria-label="Theme preference">
        {THEME_OPTIONS.map((option) => {
          const active = theme === option.value;
          const busy = saving === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => choose(option.value)}
              disabled={saving !== null}
              className={cn(
                "relative flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-3.5 text-center transition disabled:cursor-not-allowed",
                active
                  ? "border-accent bg-accent-soft shadow-[0_0_0_1px_var(--accent)]"
                  : "border-line bg-surface hover:border-line-strong hover:bg-surface-2",
              )}
            >
              <span
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-full",
                  active ? "bg-accent text-on-accent" : "bg-surface-2 text-ink-2",
                )}
              >
                {busy ? (
                  <LoaderCircle size={17} className="animate-spin" aria-hidden="true" />
                ) : (
                  <option.Icon size={17} aria-hidden="true" />
                )}
              </span>
              <span className="text-[12.5px] font-bold text-ink">{option.label}</span>
              <span className="text-[10.5px] leading-tight text-muted">{option.hint}</span>
              {active && (
                <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-on-accent">
                  <Check size={10} strokeWidth={3.2} aria-hidden="true" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </Panel>
  );
}

/* --------------------------------- currency -------------------------------- */

function CurrencySection({ user }: { user: User }) {
  const router = useRouter();
  const toast = useToast();
  const [currency, setCurrency] = useState(user.currency);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = currency !== user.currency;
  const info = CURRENCIES[currency as keyof typeof CURRENCIES] ?? CURRENCIES.INR;

  async function save() {
    if (!dirty || saving) return;
    setSaving(true);
    setError(null);
    try {
      await apiFetch("/api/settings", { method: "PATCH", body: { currency } });
      toast.success(`Currency changed to ${info.name} (${info.code}).`);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel
      title="Currency"
      subtitle="How amounts are displayed across Fundora"
      action={
        <span className="icon-badge h-9 w-9 bg-surface-2 text-ink-2">
          <Coins size={17} aria-hidden="true" />
        </span>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="settings-currency" className="label">
            Display currency
          </label>
          <select
            id="settings-currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            disabled={saving}
            className="select input-sm h-[42px] w-full"
          >
            {CURRENCY_CODES.map((code) => (
              <option key={code} value={code}>
                {CURRENCIES[code].code} — {CURRENCIES[code].name} ({CURRENCIES[code].symbol})
              </option>
            ))}
          </select>
        </div>
        <div className="rounded-2xl bg-surface-2 px-3.5 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Preview</p>
          <p className="num mt-0.5 text-[20px] font-extrabold text-ink">
            {formatMoney(123456, currency)}
          </p>
          <p className="mt-0.5 text-[11.5px] text-muted">
            {info.symbol} 1,234.56 displayed in {info.locale} style
          </p>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-[12.5px] font-medium text-danger">
          {error}
        </p>
      )}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[12px] leading-relaxed text-muted">
          Changing currency only changes the symbol and number formatting — existing amounts are
          not converted at exchange rates.
        </p>
        <Button size="sm" onClick={save} disabled={!dirty || saving} className="shrink-0">
          {saving ? (
            <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
          ) : (
            <Save size={14} aria-hidden="true" />
          )}
          {saving ? "Saving…" : "Save currency"}
        </Button>
      </div>
    </Panel>
  );
}

/* ------------------------------- notifications ------------------------------ */

function NotificationsSection({ user }: { user: User }) {
  const router = useRouter();
  const toast = useToast();
  const [prefs, setPrefs] = useState({
    notify50: user.notify50,
    notify80: user.notify80,
    notify100: user.notify100,
  });
  const [pending, setPending] = useState<keyof typeof prefs | null>(null);

  async function update(key: keyof typeof prefs, next: boolean) {
    if (pending) return;
    const previous = prefs;
    setPrefs({ ...prefs, [key]: next });
    setPending(key);
    try {
      await apiFetch("/api/settings", { method: "PATCH", body: { [key]: next } });
      toast.success(
        next
          ? `${key === "notify50" ? "50%" : key === "notify80" ? "80%" : "100%"} budget alert turned on.`
          : `${key === "notify50" ? "50%" : key === "notify80" ? "80%" : "100%"} budget alert turned off.`,
      );
      router.refresh();
    } catch (err) {
      setPrefs(previous);
      toast.error(errorMessage(err));
    } finally {
      setPending(null);
    }
  }

  return (
    <div id="notifications" className="scroll-mt-[124px] lg:scroll-mt-24">
      <Panel
        title="Budget notifications"
        subtitle="Gentle nudges on your dashboard when spending crosses a threshold"
        action={
          <span className="icon-badge h-9 w-9 bg-surface-2 text-ink-2">
            <Bell size={17} aria-hidden="true" />
          </span>
        }
      >
        <div className="divide-y divide-line">
          <Switch
            id="notify-50"
            checked={prefs.notify50}
            onChange={(next) => update("notify50", next)}
            disabled={pending !== null}
            label="Halfway mark · 50%"
            description="A quiet heads-up when you've spent half of your monthly budget limit."
          />
          <Switch
            id="notify-80"
            checked={prefs.notify80}
            onChange={(next) => update("notify80", next)}
            disabled={pending !== null}
            label="Slow-down warning · 80%"
            description="Lets you know when only a fifth of your budget remains for the month."
          />
          <Switch
            id="notify-100"
            checked={prefs.notify100}
            onChange={(next) => update("notify100", next)}
            disabled={pending !== null}
            label="Limit reached · 100%"
            description="Tells you when spending reaches or passes your monthly budget limit."
          />
        </div>
        <p className="mt-4 rounded-2xl bg-surface-2 px-3.5 py-3 text-[12px] leading-relaxed text-muted">
          Alerts appear as a dismissible banner on your dashboard, at most once per threshold per
          month. They never block you or interrupt what you&apos;re doing. Thresholds only apply
          when you&apos;ve set an overall monthly spending limit in{" "}
          <Link href="/budgets" className="link">
            Budgets
          </Link>
          .
        </p>
      </Panel>
    </div>
  );
}

/* -------------------------------- categories ------------------------------- */

function CategoryModal({
  onClose,
  type,
  category,
}: {
  onClose: () => void;
  type: TxType;
  category: Category | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(category?.name ?? "");
  const [icon, setIcon] = useState(category?.icon ?? (type === "income" ? "coins" : "shopping-bag"));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);
    if (name.trim().length < 2) {
      setError("Category name should be at least 2 characters.");
      return;
    }
    setSaving(true);
    try {
      if (category) {
        await apiFetch(`/api/categories/${category.id}`, {
          method: "PATCH",
          body: { name: name.trim(), icon },
        });
        toast.success(`Category "${name.trim()}" updated.`);
      } else {
        await apiFetch("/api/categories", {
          method: "POST",
          body: { type, name: name.trim(), icon },
        });
        toast.success(`Category "${name.trim()}" added.`);
      }
      router.refresh();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={() => {
        if (!saving) onClose();
      }}
      title={category ? "Edit category" : `New ${type === "income" ? "income" : "expense"} category`}
      description={
        category
          ? "Rename it or pick a different icon. Existing transactions keep using this category."
          : "Give it a short, recognisable name and an icon that's easy to spot."
      }
      size="md"
      closeDisabled={saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="category-form" disabled={saving}>
            {saving ? (
              <>
                <LoaderCircle size={15} className="animate-spin" aria-hidden="true" /> Saving…
              </>
            ) : category ? (
              "Save changes"
            ) : (
              "Add category"
            )}
          </Button>
        </>
      }
    >
      <form id="category-form" onSubmit={handleSubmit} className="space-y-4 pb-1" noValidate>
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[13px] font-medium leading-snug text-danger"
          >
            <CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
        <div>
          <label htmlFor="category-name" className="label">
            Category name
          </label>
          <input
            id="category-name"
            data-autofocus
            type="text"
            maxLength={32}
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={saving}
            placeholder={type === "income" ? "e.g. Dividends" : "e.g. Subscriptions"}
            className="input"
          />
        </div>
        <fieldset>
          <legend className="label">Icon</legend>
          <div className="grid max-h-[236px] grid-cols-6 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-8">
            {CATEGORY_ICON_OPTIONS.map((option) => {
              const active = icon === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  aria-pressed={active}
                  aria-label={option.label}
                  title={option.label}
                  onClick={() => setIcon(option.key)}
                  disabled={saving}
                  className={cn(
                    "flex aspect-square items-center justify-center rounded-xl border transition",
                    active
                      ? "border-accent bg-accent-soft text-accent-ink shadow-[0_0_0_1px_var(--accent)]"
                      : "border-line bg-surface text-ink-2 hover:border-line-strong hover:bg-surface-2",
                  )}
                >
                  <CategoryIcon icon={option.key} size={17} />
                </button>
              );
            })}
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}

function CategoriesSection({
  categories,
  usage,
}: {
  categories: Category[];
  usage: Record<string, number>;
}) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<TxType>("expense");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);

  const list = useMemo(() => categories.filter((c) => c.type === tab), [categories, tab]);
  const countFor = (t: TxType) => categories.filter((c) => c.type === t).length;

  return (
    <>
      <Panel
        title="Categories"
        subtitle="Your own labels for income and spending. Changes apply everywhere instantly."
        action={
          <span className="icon-badge h-9 w-9 bg-surface-2 text-ink-2">
            <Tag size={17} aria-hidden="true" />
          </span>
        }
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="seg" role="group" aria-label="Category type">
            {(["expense", "income"] as const).map((t) => (
              <button
                key={t}
                type="button"
                data-active={tab === t}
                aria-pressed={tab === t}
                onClick={() => setTab(t)}
                className="seg-item"
              >
                {t === "expense" ? "Expense" : "Income"}
                <span className="ml-1 text-[11px] opacity-70">{countFor(t)}</span>
              </button>
            ))}
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <Plus size={14} aria-hidden="true" />
            Add {tab === "income" ? "income" : "expense"}
          </Button>
        </div>

        {list.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line-strong/70 px-4 py-6 text-center text-[13px] text-muted">
            No {tab} categories yet. Add one above so you can start logging transactions.
          </p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {list.map((category) => {
              const used = usage[category.id] ?? 0;
              return (
                <li
                  key={category.id}
                  className="flex min-w-0 items-center gap-2.5 rounded-2xl border border-line bg-surface-2/50 px-3 py-2.5"
                >
                  <span className="icon-badge h-9 w-9 shrink-0 bg-surface text-ink-2 ring-1 ring-line">
                    <CategoryIcon icon={category.icon} size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold text-ink">{category.name}</p>
                    <p className="text-[11px] text-muted">
                      {used === 0 ? "Not used yet" : `${used} transaction${used === 1 ? "" : "s"}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(category);
                      setModalOpen(true);
                    }}
                    aria-label={`Edit ${category.name}`}
                    title="Edit category"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-surface hover:text-ink"
                  >
                    <Pencil size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(category)}
                    disabled={used > 0}
                    aria-label={
                      used > 0
                        ? `${category.name} can't be deleted because it's used by ${used} transaction${used === 1 ? "" : "s"}`
                        : `Delete ${category.name}`
                    }
                    title={
                      used > 0
                        ? `In use by ${used} transaction${used === 1 ? "" : "s"} — move or delete those first`
                        : "Delete category"
                    }
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-danger-soft hover:text-danger disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-muted"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-3 text-[12px] leading-relaxed text-muted">
          Categories used by transactions can&apos;t be deleted — edit them instead, or move their
          transactions first.
        </p>
      </Panel>

      {modalOpen && (
        <CategoryModal
          key={`${editing?.id ?? "new"}-${editing?.type ?? tab}`}
          onClose={() => setModalOpen(false)}
          type={editing?.type ?? tab}
          category={editing}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={deleting ? `Delete "${deleting.name}"?` : "Delete category?"}
        description={
          deleting
            ? `This removes the ${deleting.type} category from your account. It isn't used by any transactions, so nothing else changes.`
            : undefined
        }
        confirmLabel="Delete category"
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await apiFetch(`/api/categories/${deleting.id}`, { method: "DELETE" });
          } catch (err) {
            throw new Error(errorMessage(err));
          }
          toast.success(`Category "${deleting.name}" deleted.`);
          router.refresh();
        }}
      />
    </>
  );
}

/* ----------------------------------- data ---------------------------------- */

function DataSection({ user }: { user: User }) {
  return (
    <Panel
      title="Export your data"
      subtitle="Take a copy of everything you've recorded — it's yours"
      action={
        <span className="icon-badge h-9 w-9 bg-surface-2 text-ink-2">
          <Database size={17} aria-hidden="true" />
        </span>
      }
    >
      <div className="grid gap-2.5">
        <a
          href="/api/export?format=json"
          className="group flex items-start gap-3 rounded-2xl border border-line bg-surface-2/50 p-3.5 text-left transition hover:border-line-strong hover:bg-surface-2"
        >
          <span className="icon-badge h-10 w-10 shrink-0 bg-surface text-ink-2 ring-1 ring-line">
            <FileJson size={18} aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-[13.5px] font-bold text-ink">Full backup · JSON</span>
            <span className="mt-0.5 block text-[12px] leading-relaxed text-muted">
              Transactions, budgets, categories, goals and challenges in one structured file.
            </span>
            <span className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-semibold text-accent-ink">
              <Download size={13} aria-hidden="true" /> Download JSON
            </span>
          </span>
        </a>
        <a
          href="/api/export?format=csv"
          className="group flex items-start gap-3 rounded-2xl border border-line bg-surface-2/50 p-3.5 text-left transition hover:border-line-strong hover:bg-surface-2"
        >
          <span className="icon-badge h-10 w-10 shrink-0 bg-surface text-ink-2 ring-1 ring-line">
            <FileSpreadsheet size={18} aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-[13.5px] font-bold text-ink">Transactions · CSV</span>
            <span className="mt-0.5 block text-[12px] leading-relaxed text-muted">
              A spreadsheet-friendly list of every income and expense in {user.currency}.
            </span>
            <span className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-semibold text-accent-ink">
              <Download size={13} aria-hidden="true" /> Download CSV
            </span>
          </span>
        </a>
      </div>
      <p className="mt-3 text-[12px] leading-relaxed text-muted">
        Exports include all-time history. Challenge and goal amounts are included as separate
        sections in the JSON backup and never mixed into your transaction totals.
      </p>
    </Panel>
  );
}

/* --------------------------------- security -------------------------------- */

function PasswordSection({ isDemo, hasPassword }: { isDemo: boolean; hasPassword: boolean }) {
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);

    if (hasPassword && !current) {
      setError("Enter your current password.");
      return;
    }
    if (next.length < 8) {
      setError("New password should be at least 8 characters.");
      return;
    }
    if (next !== confirm) {
      setError("The new passwords don't match.");
      return;
    }
    if (hasPassword && next === current) {
      setError("Choose a new password that's different from your current one.");
      return;
    }

    setSaving(true);
    try {
      await apiFetch("/api/settings/password", {
        method: "POST",
        body: hasPassword
          ? { currentPassword: current, newPassword: next }
          : { newPassword: next },
      });
      toast.success(
        hasPassword
          ? "Password updated. Any other devices have been signed out."
          : "Password set. You can now sign in with Google or email.",
      );
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel
      title={hasPassword ? "Password" : "Set a password"}
      subtitle={
        hasPassword
          ? "Change the password you use to sign in"
          : "Add a password so you can also sign in with email"
      }
      action={
        <span className="icon-badge h-9 w-9 bg-surface-2 text-ink-2">
          <KeyRound size={17} aria-hidden="true" />
        </span>
      }
    >
      {isDemo && (
        <p className="mb-4 flex items-start gap-2 rounded-2xl border border-line bg-surface-2 px-3.5 py-2.5 text-[12px] leading-relaxed text-muted">
          <TriangleAlert size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            This is a shared demo account. Feel free to try a password change — the demo password
            stays <code className="font-semibold text-ink-2">demo1234</code> for future demo
            visitors.
          </span>
        </p>
      )}
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[13px] font-medium leading-snug text-danger"
          >
            <CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
        {hasPassword ? (
          <div>
            <label htmlFor="pw-current" className="label">
              Current password
            </label>
            <input
              id="pw-current"
              type="password"
              autoComplete="current-password"
              maxLength={100}
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              disabled={saving}
              className="input"
            />
          </div>
        ) : (
          <p className="rounded-2xl border border-line bg-surface-2 px-3.5 py-2.5 text-[12px] leading-relaxed text-muted">
            You currently sign in with Google. Set a password to also sign in with email — you can
            still use Google either way.
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pw-new" className="label">
              New password
            </label>
            <input
              id="pw-new"
              type="password"
              autoComplete="new-password"
              maxLength={100}
              value={next}
              onChange={(e) => setNext(e.target.value)}
              disabled={saving}
              placeholder="At least 8 characters"
              className="input"
            />
          </div>
          <div>
            <label htmlFor="pw-confirm" className="label">
              Confirm new password
            </label>
            <input
              id="pw-confirm"
              type="password"
              autoComplete="new-password"
              maxLength={100}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              disabled={saving}
              className="input"
            />
          </div>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12px] leading-relaxed text-muted">
            Other signed-in devices will be signed out for safety.
          </p>
          <Button type="submit" size="sm" disabled={saving || (hasPassword && !current) || !next || !confirm} className="w-full shrink-0 sm:w-auto">
            {saving ? (
              <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <KeyRound size={14} aria-hidden="true" />
            )}
            {saving ? "Updating…" : hasPassword ? "Update password" : "Set password"}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

function DeleteAccountDialog({
  onClose,
  hasPassword,
}: {
  onClose: () => void;
  hasPassword: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleDelete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (hasPassword && !password) {
      setError("Enter your password to confirm.");
      return;
    }
    setBusy(true);
    try {
      await apiFetch("/api/account", {
        method: "DELETE",
        body: hasPassword ? { password } : {},
      });
      toast.success("Your account and all its data have been deleted.");
      router.replace("/login");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
      <Modal
        open
        onClose={() => {
          if (!busy) onClose();
        }}
        title="Delete your account?"
        description="This is permanent. Everything in Fundora tied to this account will be erased immediately."
        size="md"
        closeDisabled={busy}
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              Keep my account
            </Button>
            <Button type="submit" form="delete-account-form" variant="danger" disabled={busy}>
              {busy ? (
                <>
                  <LoaderCircle size={15} className="animate-spin" aria-hidden="true" /> Deleting…
                </>
              ) : (
                <>
                  <Trash2 size={15} aria-hidden="true" /> Delete forever
                </>
              )}
            </Button>
          </>
        }
      >
        <form id="delete-account-form" onSubmit={handleDelete} className="space-y-4 pb-1" noValidate>
          <div className="flex items-start gap-2.5 rounded-2xl border border-danger/25 bg-danger-soft px-3.5 py-3 text-[12.5px] leading-relaxed text-danger">
            <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              All transactions, budgets, categories, savings goals and challenges will be deleted.
              Consider exporting a backup first.
            </span>
          </div>
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[13px] font-medium leading-snug text-danger"
            >
              <CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
          {hasPassword ? (
            <div>
              <label htmlFor="delete-password" className="label">
                Enter your password to confirm
              </label>
              <input
                id="delete-password"
                data-autofocus
                type="password"
                autoComplete="current-password"
                maxLength={100}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={busy}
                className="input"
                placeholder="Your current password"
              />
            </div>
          ) : (
            <p className="rounded-2xl border border-line bg-surface-2 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-muted">
              You sign in with Google, so no password is needed. Deleting your account is
              permanent and cannot be undone.
            </p>
          )}
        </form>
      </Modal>
  );
}

function DangerZone({ isDemo, hasPassword }: { isDemo: boolean; hasPassword: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Panel
        title="Danger zone"
        subtitle="Permanent actions — please read carefully"
        className="border-danger/25"
        action={
          <span className="icon-badge h-9 w-9 bg-danger-soft text-danger">
            <ShieldAlert size={17} aria-hidden="true" />
          </span>
        }
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-[13.5px] font-bold text-ink">Delete account</p>
            <p className="mt-0.5 max-w-md text-[12px] leading-relaxed text-muted">
              This permanently deletes your profile, transactions, budgets, categories, savings
              goals and challenges. It cannot be undone.
              {isDemo && " You can always start a fresh demo from the sign-in page later."}
            </p>
          </div>
          <Button variant="soft-danger" size="sm" onClick={() => setOpen(true)} className="shrink-0">
            <Trash2 size={14} aria-hidden="true" />
            Delete account
          </Button>
        </div>
      </Panel>
      {open && <DeleteAccountDialog hasPassword={hasPassword} onClose={() => setOpen(false)} />}
    </>
  );
}

/* -------------------------------- main view -------------------------------- */

function AnchorPill({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className="inline-flex h-7 items-center rounded-full border border-line bg-surface px-2.5 text-[11.5px] font-semibold text-ink-2 no-underline transition hover:border-line-strong hover:bg-surface-2 hover:text-ink sm:h-8 sm:px-3 sm:text-[12px]"
    >
      {children}
    </a>
  );
}

export function SettingsView({
  user,
  categories,
  usage,
}: {
  user: User;
  categories: Category[];
  usage: Record<string, number>;
}) {
  return (
    <div className="animate-rise-in space-y-4">
      {user.isDemo && (
        <div className="flex items-start gap-3 rounded-[24px] border border-accent/25 bg-accent-soft/70 px-4 py-3.5">
          <span className="icon-badge h-9 w-9 shrink-0 bg-accent text-on-accent">
            <Sparkles size={17} aria-hidden="true" />
          </span>
          <div className="min-w-0 text-[12.5px] leading-relaxed text-ink-2">
            <p className="font-bold text-ink">You&apos;re exploring a demo account</p>
            <p className="mt-0.5">
              It&apos;s a real, private workspace seeded with six months of sample data. Anything
              you add, edit or delete here is yours to play with — and nothing affects other
              visitors.
            </p>
          </div>
        </div>
      )}

      <nav
        aria-label="Settings sections"
        className="sticky top-[60px] z-20 -mx-4 flex flex-wrap gap-1.5 border-y border-line bg-bg/88 px-4 py-2 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:flex-nowrap lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none"
      >
        <AnchorPill href="#profile">Profile</AnchorPill>
        <AnchorPill href="#install">Install app</AnchorPill>
        <AnchorPill href="#appearance">Appearance</AnchorPill>
        <AnchorPill href="#currency">Currency</AnchorPill>
        <AnchorPill href="#notifications">Notifications</AnchorPill>
        <AnchorPill href="#categories">Categories</AnchorPill>
        <AnchorPill href="#data">Export</AnchorPill>
        <AnchorPill href="#security">Security</AnchorPill>
      </nav>

      <div className="grid items-start gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div id="profile" className="scroll-mt-[124px] lg:scroll-mt-24">
            <ProfileSection user={user} />
          </div>
          <div id="appearance" className="scroll-mt-[124px] lg:scroll-mt-24">
            <AppearanceSection key={user.theme} initialTheme={user.theme} />
          </div>
          <div id="currency" className="scroll-mt-[124px] lg:scroll-mt-24">
            <CurrencySection key={user.currency} user={user} />
          </div>
          <NotificationsSection
            key={`${user.notify50}-${user.notify80}-${user.notify100}`}
            user={user}
          />
          <div id="categories" className="scroll-mt-[124px] lg:scroll-mt-24">
            <CategoriesSection categories={categories} usage={usage} />
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div id="install" className="scroll-mt-[124px] lg:scroll-mt-24">
            <PwaInstallSettings />
          </div>
          <div id="data" className="scroll-mt-[124px] lg:scroll-mt-24">
            <DataSection user={user} />
          </div>
          <div id="security" className="scroll-mt-[124px] lg:scroll-mt-24">
            <PasswordSection isDemo={user.isDemo} hasPassword={user.hasPassword} />
          </div>
          <DangerZone isDemo={user.isDemo} hasPassword={user.hasPassword} />
        </div>
      </div>
    </div>
  );
}
