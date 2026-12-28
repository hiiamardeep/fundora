import type { Metadata } from "next";
import {
  Activity,
  BadgeCheck,
  CalendarDays,
  CircleCheck,
  Database,
  Globe,
  KeyRound,
  PiggyBank,
  Receipt,
  Search,
  Shield,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Panel } from "@/components/ui/Panel";
import { StatTile } from "@/components/ui/StatTile";
import { EmptyState } from "@/components/ui/EmptyState";
import { getAdminEmails, requireAdmin } from "@/lib/auth";
import { formatDate, formatTimestamp } from "@/lib/dates";
import { firstParam } from "@/lib/params";
import {
  getAdminDailyActivity,
  getAdminOverview,
  listAdminUsers,
} from "@/lib/queries";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

function Tag({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "good" | "warn";
}) {
  return (
    <span
      className={cn(
        "badge",
        tone === "good"
          ? "bg-accent-soft text-accent-ink"
          : tone === "warn"
            ? "bg-warning-soft text-warning"
            : "bg-surface-2 text-ink-2 ring-1 ring-line",
      )}
    >
      {children}
    </span>
  );
}

function StatusRow({
  icon,
  label,
  value,
  ok,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  ok: boolean;
  hint?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line/70 py-2.5 last:border-0">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="icon-badge h-8 w-8 shrink-0 bg-surface-2 text-ink-2">{icon}</span>
        <div className="min-w-0">
          <p className="text-[12.5px] font-semibold text-ink">{label}</p>
          {hint && <p className="mt-0.5 truncate text-[11px] text-muted">{hint}</p>}
        </div>
      </div>
      <span
        className={cn(
          "badge shrink-0",
          ok ? "bg-accent-soft text-accent-ink" : "bg-warning-soft text-warning",
        )}
      >
        {value}
      </span>
    </div>
  );
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireAdmin();
  const sp = await searchParams;
  const query = firstParam(sp.q).slice(0, 80).trim();

  const [overview, activity, users] = await Promise.all([
    getAdminOverview(),
    getAdminDailyActivity(7),
    listAdminUsers(80, query),
  ]);
  const adminEmails = getAdminEmails();
  const peakTx = Math.max(1, ...activity.map((day) => day.transactions));
  const googleConfigured = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  const publicOrigin = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "Auto-detected";

  return (
    <div className="animate-rise-in">
      <PageHeader
        eyebrow="Admin console"
        title="Admin"
        subtitle="A calm, read-only view of Fundora accounts and activity. Access is controlled by the ADMIN_EMAILS environment variable on Render."
        actions={
          <Tag tone="good">
            <Shield size={12} aria-hidden="true" />
            Protected
          </Tag>
        }
      />

      <div className="mb-4 rounded-2xl border border-accent/20 bg-accent-soft/35 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <span className="icon-badge h-10 w-10 bg-surface text-accent-ink">
            <Shield size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[13.5px] font-bold text-ink">
              Who can open this page
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
              Add your email to <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11.5px] text-ink">ADMIN_EMAILS</code> in Render Environment (comma-separated for multiple admins).
              {adminEmails.length > 0 ? (
                <>
                  {" "}Currently enabled for:{" "}
                  <span className="font-semibold text-ink">{adminEmails.join(", ")}</span>.
                </>
              ) : (
                <> No admin emails are configured yet.</>
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Total users"
          value={overview.totalUsers}
          sub={`${overview.realUsers} real · ${overview.demoUsers} demo`}
          icon={<Users size={16} aria-hidden="true" />}
          tone="accent"
        />
        <StatTile
          label="New this week"
          value={overview.usersLast7Days}
          sub="Accounts created in 7 days"
          icon={<Sparkles size={16} aria-hidden="true" />}
          tone="accent"
        />
        <StatTile
          label="Active sessions"
          value={overview.activeSessions}
          sub="Signed-in sessions"
          icon={<Activity size={16} aria-hidden="true" />}
          tone="info"
        />
        <StatTile
          label="Transactions"
          value={overview.totalTransactions}
          sub={`${overview.transactionsLast7Days} added in 7 days`}
          icon={<Receipt size={16} aria-hidden="true" />}
        />
        <StatTile
          label="Savings challenges"
          value={overview.totalChallenges}
          sub={`${overview.completedChallenges} completed`}
          icon={<PiggyBank size={16} aria-hidden="true" />}
          tone="accent"
        />
        <StatTile
          label="Savings goals"
          value={overview.totalGoals}
          sub="Classic goals created"
          icon={<Target size={16} aria-hidden="true" />}
        />
        <StatTile
          label="Google accounts"
          value={overview.googleUsers}
          sub="Linked with Google sign-in"
          icon={<BadgeCheck size={16} aria-hidden="true" />}
          tone="accent"
        />
        <StatTile
          label="Admin emails"
          value={adminEmails.length}
          sub={adminEmails.length > 0 ? "Set via ADMIN_EMAILS" : "Add ADMIN_EMAILS on Render"}
          icon={<KeyRound size={16} aria-hidden="true" />}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel
          title="Last 7 days"
          subtitle="Transactions recorded each day, with new sign-ups shown in the lighter bar."
          action={<Tag>{overview.transactionsLast7Days} txns</Tag>}
          className="lg:col-span-2"
        >
          <div className="grid grid-cols-7 items-end gap-2 pt-2 sm:gap-3">
            {activity.map((day, index) => {
              const txHeight = Math.max(4, Math.round((day.transactions / peakTx) * 100));
              const userHeight = Math.max(2, Math.round((day.newUsers / peakTx) * 100));
              const date = new Date(`${day.date}T00:00:00Z`);
              const weekday = date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
              return (
                <div key={day.date} className="flex min-w-0 flex-col items-center gap-2">
                  <div className="flex h-[104px] w-full items-end justify-center gap-1">
                    <div
                      className="animate-bar-rise w-1/3 max-w-[22px] rounded-t-md bg-accent/20"
                      style={{ height: `${userHeight}%`, animationDelay: `${index * 65}ms` }}
                      title={`${day.newUsers} new users`}
                    />
                    <div
                      className="animate-bar-rise w-1/3 max-w-[22px] rounded-t-md bg-accent"
                      style={{ height: `${txHeight}%`, animationDelay: `${index * 65 + 80}ms` }}
                      title={`${day.transactions} transactions`}
                    />
                  </div>
                  <p className="num text-[11px] font-bold text-ink">{day.transactions}</p>
                  <p className="text-[10.5px] font-medium text-muted">{weekday}</p>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-line/70 pt-3 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-accent" aria-hidden="true" />
              Transactions
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-accent/20" aria-hidden="true" />
              New users
            </span>
          </div>
        </Panel>

        <Panel title="Runtime status" subtitle="Configuration detected by this deployment">
          <StatusRow
            icon={<Database size={14} aria-hidden="true" />}
            label="Database"
            value="Connected"
            ok
            hint="Postgres connection is active"
          />
          <StatusRow
            icon={<Shield size={14} aria-hidden="true" />}
            label="Admin access"
            value={adminEmails.length > 0 ? `${adminEmails.length} configured` : "Not set"}
            ok={adminEmails.length > 0}
            hint="ADMIN_EMAILS environment variable"
          />
          <StatusRow
            icon={<BadgeCheck size={14} aria-hidden="true" />}
            label="Google sign-in"
            value={googleConfigured ? "Configured" : "Not set"}
            ok={googleConfigured}
            hint="GOOGLE_CLIENT_ID / SECRET"
          />
          <StatusRow
            icon={<Globe size={14} aria-hidden="true" />}
            label="Public URL"
            value={publicOrigin === "Auto-detected" ? "Auto" : "Set"}
            ok
            hint={publicOrigin}
          />
        </Panel>
      </div>

      <div className="mt-4">
        <Panel
          title="Accounts"
          subtitle="Latest accounts, with activity counts. Passwords are never shown."
          action={<Tag>{users.length} shown</Tag>}
        >
          <form action="/admin" method="get" className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <label htmlFor="admin-search" className="sr-only">
                Search accounts by name or email
              </label>
              <input
                id="admin-search"
                name="q"
                type="search"
                defaultValue={query}
                placeholder="Search by name or email"
                className="input input-sm pl-9"
              />
            </div>
            <button type="submit" className="btn btn-secondary btn-sm">
              Search
            </button>
            {query && (
              <a href="/admin" className="btn btn-ghost btn-sm">
                Clear
              </a>
            )}
          </form>

          {users.length === 0 ? (
            <EmptyState
              icon={<Users size={20} aria-hidden="true" />}
              title={query ? "No matching accounts" : "No accounts yet"}
              description={
                query
                  ? "Try a different name or email address."
                  : "Accounts will appear here as people sign in."
              }
            />
          ) : (
            <div className="space-y-2.5">
              {users.map((row) => {
                const isYou = row.id === user.id;
                const isAdmin = adminEmails.includes(row.email.toLowerCase());
                return (
                  <article
                    key={row.id}
                    className="rounded-2xl border border-line bg-surface-2/35 p-3.5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-[14px] font-bold text-ink">
                            {row.name || "Unnamed user"}
                          </p>
                          <Tag tone={row.isDemo ? "warn" : "good"}>
                            {row.isDemo ? "Demo" : "Real"}
                          </Tag>
                          {row.hasGoogle && <Tag>Google</Tag>}
                          {row.hasPassword && <Tag>Password</Tag>}
                          {isAdmin && <Tag tone="good">Admin</Tag>}
                          {isYou && <Tag>You</Tag>}
                        </div>
                        <p className="mt-1 break-all text-[12px] text-muted">{row.email}</p>
                        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-muted">
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays size={12} aria-hidden="true" />
                            Joined {formatDate(row.createdAt.slice(0, 10), "medium")}
                          </span>
                          <span>Currency: {row.currency}</span>
                          {row.lastActivity && (
                            <span className="inline-flex items-center gap-1">
                              <CircleCheck size={12} aria-hidden="true" />
                              Active {formatTimestamp(row.lastActivity)}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="grid shrink-0 grid-cols-3 gap-2 sm:w-[228px]">
                        <div className="rounded-xl bg-surface px-2.5 py-2 text-center ring-1 ring-line">
                          <p className="text-[9.5px] font-bold uppercase tracking-[0.06em] text-muted">
                            Txns
                          </p>
                          <p className="num mt-1 text-[15px] font-extrabold text-ink">
                            {row.txCount}
                          </p>
                        </div>
                        <div className="rounded-xl bg-surface px-2.5 py-2 text-center ring-1 ring-line">
                          <p className="text-[9.5px] font-bold uppercase tracking-[0.06em] text-muted">
                            Savings
                          </p>
                          <p className="num mt-1 text-[15px] font-extrabold text-ink">
                            {row.challengeCount}
                          </p>
                        </div>
                        <div className="rounded-xl bg-surface px-2.5 py-2 text-center ring-1 ring-line">
                          <p className="text-[9.5px] font-bold uppercase tracking-[0.06em] text-muted">
                            Goals
                          </p>
                          <p className="num mt-1 text-[15px] font-extrabold text-ink">
                            {row.goalCount}
                          </p>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
