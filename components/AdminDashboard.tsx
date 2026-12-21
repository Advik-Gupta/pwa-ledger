"use client";

import { ArrowLeft, Bell, Database, HardDrive, Loader2, RefreshCw, Search, Server, Users } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ApiError, api } from "@/lib/api";
import type { AdminDay, AdminReport } from "@/lib/admin-types";
import { formatINR } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { Avatar, cx } from "./ui";

function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

function ago(at: number | undefined, now: number): string {
  if (!at) return "never";
  const m = Math.round((now - at) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d < 60 ? `${d} d ago` : new Date(at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function shortDay(day: string): string {
  return new Date(`${day}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function Card({ title, icon, children, className, action }: { title: string; icon?: ReactNode; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={cx("rounded-[24px] border border-line bg-surface p-5", className)}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          {icon && <span className="text-muted">{icon}</span>}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-[24px] border border-line bg-surface p-5">
      <div className="text-[13px] text-muted">{label}</div>
      <div className="mt-1 text-[30px] font-semibold tracking-tight tabular">{value}</div>
      {sub && <div className="mt-0.5 text-[13px] text-muted">{sub}</div>}
    </div>
  );
}

function Bars({ data, field, label }: { data: AdminDay[]; field: "signups" | "active" | "syncs" | "pushes"; label: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const values = data.map((d) => d[field]);
  const max = Math.max(1, ...values);
  const total = values.reduce((a, b) => a + b, 0);
  const W = 360;
  const H = 140;
  const top = 8;
  const slot = W / data.length;
  const bar = Math.max(2, slot - 2);
  const h = (v: number) => (v / max) * (H - top);
  const tip = hover !== null ? data[hover] : null;

  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between">
        <div>
          <span className="text-[24px] font-semibold tabular">{total.toLocaleString("en-IN")}</span>
          <span className="ml-1.5 text-[13px] text-muted">in 30 days</span>
        </div>
        <button type="button" onClick={() => setTable((t) => !t)} className="text-[12px] font-medium text-accent">
          {table ? "Show chart" : "Show numbers"}
        </button>
      </div>
      {table ? (
        <div className="max-h-[190px] overflow-y-auto rounded-xl border border-line text-[13px]">
          <table className="w-full tabular">
            <tbody>
              {[...data].reverse().map((d) => (
                <tr key={d.day} className="border-b border-line last:border-0">
                  <td className="px-3 py-1.5 text-muted">{shortDay(d.day)}</td>
                  <td className="px-3 py-1.5 text-right">{d[field]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          <div className="mb-1 text-[11px] text-muted tabular">{max}</div>
          <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`${label} per day for 30 days, ${total} in total`} onMouseLeave={() => setHover(null)}>
            <line x1={0} x2={W} y1={top} y2={top} stroke="var(--line)" strokeDasharray="3 4" />
            <line x1={0} x2={W} y1={H} y2={H} stroke="var(--line)" />
            {data.map((d, i) => {
              const v = d[field];
              const bh = h(v);
              const x = i * slot + (slot - bar) / 2;
              const r = Math.min(4, bar / 2, bh);
              return (
                <g key={d.day}>
                  {v > 0 && (
                    <path
                      d={`M${x},${H} V${H - bh + r} Q${x},${H - bh} ${x + r},${H - bh} H${x + bar - r} Q${x + bar},${H - bh} ${x + bar},${H - bh + r} V${H} Z`}
                      fill="var(--accent)"
                      opacity={hover === null || hover === i ? 1 : 0.45}
                    />
                  )}
                  <rect x={i * slot} y={0} width={slot} height={H} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
                </g>
              );
            })}
          </svg>
          <div className="mt-1 flex justify-between text-[11px] text-muted">
            <span>{shortDay(data[0].day)}</span>
            <span>Today</span>
          </div>
          {tip && hover !== null && (
            <div
              className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-xl border border-line bg-surface px-3 py-2 text-[12px] shadow-soft"
              style={{ left: `${Math.min(90, Math.max(10, ((hover + 0.5) / data.length) * 100))}%` }}
            >
              <div className="text-muted">{shortDay(tip.day)}</div>
              <div className="font-semibold tabular">
                {tip[field]} {label.toLowerCase()}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
      <span className="text-muted">{label}</span>
      <span className="font-medium tabular">{value}</span>
    </div>
  );
}

export function AdminDashboard() {
  const [report, setReport] = useState<AdminReport | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "denied" | "error">("loading");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(0);

  const load = useCallback(async (q: string) => {
    setBusy(true);
    try {
      const r = await api<AdminReport>(`/api/admin${q ? `?q=${encodeURIComponent(q)}` : ""}`);
      setReport(r);
      setNow(r.generatedAt);
      setState("ready");
    } catch (e) {
      setState(e instanceof ApiError && (e.status === 404 || e.status === 401) ? "denied" : "error");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void load(query.trim()), query ? 300 : 0);
    return () => clearTimeout(t);
  }, [query, load]);

  if (state === "loading") {
    return (
      <div className="flex h-full items-center justify-center text-muted">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  if (state === "denied" || state === "error" || !report) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-[18px] font-semibold">{state === "denied" ? "Nothing to see here" : "Could not load the dashboard"}</p>
        <p className="text-[14px] text-muted">{state === "denied" ? "This page is only for the admin account. Sign in with it in the app first." : "Check your connection and try again."}</p>
        <Link href="/" className="mt-2 rounded-full bg-accent px-5 py-2.5 text-[14px] font-medium text-accent-fg">
          Open the app
        </Link>
      </div>
    );
  }

  const { users, usage, content, storage, server } = report;
  const used = storage.dataSize + storage.indexSize;
  const pct = Math.min(100, (used / storage.limitBytes) * 100);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6" style={{ paddingTop: "max(env(safe-area-inset-top), 24px)" }}>
      <header className="flex flex-wrap items-center gap-3">
        <Link href="/" aria-label="Back to the app" className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface">
          <ArrowLeft size={18} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-[22px] font-semibold tracking-tight">Admin</h1>
          <p className="text-[13px] text-muted">Pocket Ledger · updated {ago(report.generatedAt, now)}</p>
        </div>
        <button type="button" onClick={() => void load(query.trim())} disabled={busy} className="flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 text-[14px] font-medium">
          <RefreshCw size={16} className={busy ? "animate-spin" : undefined} /> Refresh
        </button>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Total users" value={users.total.toLocaleString("en-IN")} sub={`+${users.new7} this week · +${users.new1} today`} />
        <Kpi label="Active today" value={users.active1.toLocaleString("en-IN")} sub={`${users.active7} this week · ${users.active30} this month`} />
        <Kpi label="Expenses tracked" value={content.expenses.toLocaleString("en-IN")} sub={`${formatINR(content.trackedPaise)} · ${content.sharedExpenses} shared`} />
        <Kpi label="Storage used" value={`${pct < 0.1 ? "<0.1" : pct.toFixed(1)}%`} sub={`${bytes(used)} of ${bytes(storage.limitBytes)}`} />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <Card title="Signups" icon={<Users size={16} />}>
          <Bars data={report.series} field="signups" label="Signups" />
        </Card>
        <Card title="Daily active users" icon={<Users size={16} />}>
          <Bars data={report.series} field="active" label="Active users" />
        </Card>
        <Card title="Syncs" icon={<RefreshCw size={16} />}>
          <Bars data={report.series} field="syncs" label="Syncs" />
        </Card>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <Card title="Database storage" icon={<HardDrive size={16} />} className="lg:col-span-2">
          <div className="flex items-baseline justify-between text-[13px] text-muted">
            <span>Data and indexes</span>
            <span className="tabular">
              {bytes(used)} / {bytes(storage.limitBytes)}
            </span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface-2">
            <div className={cx("h-full rounded-full", pct > 85 ? "bg-neg" : pct > 60 ? "bg-warn" : "bg-accent")} style={{ width: `${Math.max(pct, 0.6)}%` }} />
          </div>
          <div className="mt-2 text-[12px] text-muted">
            {pct > 85 ? "Almost full. Upgrade the cluster or clear old data soon." : "Plenty of room."} {storage.objects.toLocaleString("en-IN")} documents · {bytes(storage.storageSize)} on disk
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] text-[13px] tabular">
              <thead>
                <tr className="border-b border-line text-left text-muted">
                  <th className="py-2 pr-3 font-medium">Collection</th>
                  <th className="py-2 pr-3 text-right font-medium">Documents</th>
                  <th className="py-2 pr-3 text-right font-medium">Data</th>
                  <th className="py-2 pr-3 text-right font-medium">Indexes</th>
                  <th className="py-2 pr-3 text-right font-medium">On disk</th>
                  <th className="py-2 text-right font-medium">Avg doc</th>
                </tr>
              </thead>
              <tbody>
                {storage.collections.map((c) => (
                  <tr key={c.name} className="border-b border-line last:border-0">
                    <td className="py-2 pr-3 font-medium">{c.name}</td>
                    <td className="py-2 pr-3 text-right">{c.count.toLocaleString("en-IN")}</td>
                    <td className="py-2 pr-3 text-right">{bytes(c.size)}</td>
                    <td className="py-2 pr-3 text-right">{bytes(c.indexes)}</td>
                    <td className="py-2 pr-3 text-right">{bytes(c.storage)}</td>
                    <td className="py-2 text-right">{bytes(Math.round(c.avg))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="Engagement" icon={<Bell size={16} />}>
          <div className="divide-y divide-line">
            <Metric label="Friendships" value={content.friendships} />
            <Metric label="Pending requests" value={content.pendingRequests} />
            <Metric label="Trips" value={content.trips} />
            <Metric label="Push enabled" value={`${usage.pushUsers} users · ${usage.pushSubs} devices`} />
            <Metric label="Notifications sent, 7 days" value={usage.pushes7} />
            <Metric label="Reminders, 7 days" value={usage.reminders7} />
            <Metric label="Activity items, 7 days" value={usage.activity7} />
            <Metric label="Logins, 7 days" value={usage.logins7} />
            <Metric label="Syncs, 7 days" value={usage.syncs7} />
            <Metric label="Contact imports, 30 days" value={usage.contactImports30} />
            <Metric label="Signed in sessions" value={users.liveSessions} />
          </div>
        </Card>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <Card title="Synced data" icon={<Database size={16} />}>
          {content.kinds.length === 0 ? (
            <p className="text-[14px] text-muted">Nothing synced yet.</p>
          ) : (
            <table className="w-full text-[13px] tabular">
              <thead>
                <tr className="border-b border-line text-left text-muted">
                  <th className="py-2 font-medium">Type</th>
                  <th className="py-2 text-right font-medium">Live</th>
                  <th className="py-2 text-right font-medium">Deleted</th>
                </tr>
              </thead>
              <tbody>
                {content.kinds.map((k) => (
                  <tr key={k.kind} className="border-b border-line last:border-0">
                    <td className="py-2 capitalize">{k.kind}</td>
                    <td className="py-2 text-right">{k.live.toLocaleString("en-IN")}</td>
                    <td className="py-2 text-right text-muted">{k.deleted.toLocaleString("en-IN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card title="Profiles" icon={<Users size={16} />}>
          <div className="divide-y divide-line">
            <Metric label="New in 30 days" value={users.new30} />
            <Metric label="Added an email" value={`${users.withEmail} of ${users.total}`} />
            <Metric label="Added their age" value={`${users.withAge} of ${users.total}`} />
            {report.ages.map((a) => (
              <Metric key={a.bucket} label={`Age ${a.bucket === "13" ? "13 to 17" : a.bucket === "18" ? "18 to 24" : a.bucket === "25" ? "25 to 34" : a.bucket === "35" ? "35 to 44" : a.bucket === "45" ? "45 to 59" : a.bucket === "60" ? "60+" : a.bucket}`} value={a.n} />
            ))}
          </div>
        </Card>
        <Card title="Server" icon={<Server size={16} />}>
          <div className="divide-y divide-line">
            <Metric label="Database" value={server.database} />
            <Metric label="Region" value={server.region} />
            <Metric label="Node" value={server.node} />
            <Metric label="Push keys" value={server.pushReady ? "Set" : "Missing"} />
            <Metric label="Weekly summary job" value={server.cronReady ? "Set" : "Missing"} />
          </div>
        </Card>
      </div>

      <Card
        title={`Users${query ? "" : " · latest 100"}`}
        icon={<Users size={16} />}
        className="mt-3"
        action={
          <div className="relative w-56 max-w-[55vw]">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, username, phone" className="h-9 w-full rounded-full border border-line bg-surface-2 pl-9 pr-3 text-[14px]" />
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-[13px] tabular">
            <thead>
              <tr className="border-b border-line text-left text-muted">
                <th className="py-2 pr-3 font-medium">User</th>
                <th className="py-2 pr-3 font-medium">Mobile</th>
                <th className="py-2 pr-3 font-medium">Email</th>
                <th className="py-2 pr-3 text-right font-medium">Age</th>
                <th className="py-2 pr-3 font-medium">Joined</th>
                <th className="py-2 pr-3 font-medium">Last seen</th>
                <th className="py-2 pr-3 text-right font-medium">Items</th>
                <th className="py-2 pr-3 text-right font-medium">Friends</th>
                <th className="py-2 text-right font-medium">Push</th>
              </tr>
            </thead>
            <tbody>
              {report.list.map((u) => (
                <tr key={u.userId} className="border-b border-line last:border-0">
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={u.name} color={u.color} size={30} />
                      <div className="min-w-0">
                        <div className="truncate font-medium">
                          {u.name}
                          {u.admin && <span className="ml-1.5 rounded-full bg-accent-soft px-1.5 py-0.5 text-[11px] text-accent">admin</span>}
                        </div>
                        <div className="truncate text-muted">@{u.username}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 whitespace-nowrap">{u.phone ? formatPhone(u.phone) : <span className="text-faint">none</span>}</td>
                  <td className="py-2.5 pr-3">{u.email ?? <span className="text-faint">none</span>}</td>
                  <td className="py-2.5 pr-3 text-right">{u.age ?? <span className="text-faint">-</span>}</td>
                  <td className="py-2.5 pr-3 whitespace-nowrap">{new Date(u.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</td>
                  <td className="py-2.5 pr-3 whitespace-nowrap text-muted">{ago(u.lastSeenAt, now)}</td>
                  <td className="py-2.5 pr-3 text-right">{u.docs}</td>
                  <td className="py-2.5 pr-3 text-right">{u.friends}</td>
                  <td className="py-2.5 text-right">{u.push ? "On" : <span className="text-faint">Off</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {report.list.length === 0 && <p className="py-6 text-center text-[14px] text-muted">No users match.</p>}
        </div>
      </Card>
    </div>
  );
}
