"use client";

import { BookUser, ChevronRight, LayoutDashboard, LogOut, RefreshCw, Trash2, UserRound, Users } from "lucide-react";
import { formatPhone } from "@/lib/phone";
import { useEffect, useState, type ReactNode } from "react";
import { account, setUser } from "@/lib/account";
import { api } from "@/lib/api";
import { disablePush, enablePush, pushState, type PushState } from "@/lib/push";
import { signOut, syncNow } from "@/lib/sync";
import { DEFAULT_PREFS, type Me, type NotifyPrefs } from "@/lib/sync-types";
import { toast } from "@/lib/toast";
import { openOverlay } from "@/lib/ui";
import { Avatar, Button, cx, SwitchRow } from "./ui";

function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="px-1 pb-2 pt-6 text-[13px] font-medium uppercase tracking-wide text-muted">{title}</h3>
      <div className="divide-y divide-line overflow-hidden rounded-[20px] bg-surface-2">{children}</div>
    </section>
  );
}

function syncLabel(syncing: boolean, lastSyncAt: number | undefined, error: string | undefined, now: number): string {
  if (syncing) return "Syncing…";
  if (error) return error;
  if (!lastSyncAt) return "Not synced yet";
  const m = Math.round((now - lastSyncAt) / 60000);
  return m < 1 ? "Synced just now" : `Synced ${m} min ago`;
}

export function AccountSection() {
  const { user, syncing, lastSyncAt, error, expired } = account.use((s) => s);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  if (!user) {
    return (
      <Box title="Account">
        <div className="p-4">
          <p className="text-[15px] font-medium">Sync and split with friends</p>
          <p className="mt-1 text-[13px] text-muted">Free and optional. Back up to the cloud, find friends from your contacts and get notified when they add an expense with you.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button variant="primary" onClick={() => openOverlay({ kind: "account", mode: "signup" })}>
              Create account
            </Button>
            <Button onClick={() => openOverlay({ kind: "account", mode: "login" })}>Sign in</Button>
          </div>
        </div>
      </Box>
    );
  }

  return (
    <Box title="Account">
      <div className="flex items-center gap-3 p-4">
        <Avatar name={user.name} color={user.color} size={44} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[16px] font-medium">{user.name}</div>
          <div className="truncate text-[13px] text-muted">
            @{user.username}
            {user.phone ? ` · ${formatPhone(user.phone)}` : ""}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-3 px-4 py-3">
        <span className={cx("min-w-0 flex-1 truncate text-[14px]", error ? "text-neg" : "text-muted")}>{syncLabel(syncing, lastSyncAt, error, now)}</span>
        {expired ? (
          <Button size="sm" variant="primary" onClick={() => openOverlay({ kind: "account", mode: "login" })}>
            Sign in again
          </Button>
        ) : (
          <Button size="sm" disabled={syncing} onClick={() => syncNow()}>
            <RefreshCw size={16} className={syncing ? "animate-spin" : undefined} /> Sync now
          </Button>
        )}
      </div>
      <button type="button" onClick={() => openOverlay({ kind: "friends" })} className="flex min-h-14 w-full items-center gap-3 px-4 text-left text-[15px]">
        <Users size={18} className="text-muted" /> Friends
      </button>
      <button type="button" onClick={() => openOverlay({ kind: "contacts" })} className="flex min-h-14 w-full items-center gap-3 px-4 text-left text-[15px]">
        <BookUser size={18} className="text-muted" /> Find friends from contacts
      </button>
      <button type="button" onClick={() => openOverlay({ kind: "profile" })} className="flex min-h-14 w-full items-center gap-3 px-4 text-left text-[15px]">
        <UserRound size={18} className="text-muted" /> <span className="flex-1">Profile and password</span>
        {!user.phone && <span className="text-[12px] text-warn">Add mobile</span>}
      </button>
      {user.admin && (
        <a href="/admin" className="flex min-h-14 w-full items-center gap-3 px-4 text-left text-[15px]">
          <LayoutDashboard size={18} className="text-accent" /> <span className="flex-1">Admin dashboard</span>
          <ChevronRight size={18} className="text-faint" />
        </a>
      )}
      <button
        type="button"
        onClick={async () => {
          await signOut();
          toast("Signed out. Everything stays on this phone.");
        }}
        className="flex min-h-14 w-full items-center gap-3 px-4 text-left text-[15px]"
      >
        <LogOut size={18} className="text-muted" /> Sign out
      </button>
      {confirmDelete ? (
        <div className="space-y-2 p-4">
          <p className="text-[14px]">This deletes your account and everything synced to it. Friends keep their own copies of shared expenses. Data on this phone stays.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={() => setConfirmDelete(false)}>Keep it</Button>
            <Button
              variant="danger"
              onClick={async () => {
                try {
                  await api("/api/me", { method: "DELETE" });
                  await signOut();
                  toast("Account deleted");
                } catch (e) {
                  toast(e instanceof Error ? e.message : "Could not delete the account");
                }
              }}
            >
              Delete
            </Button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirmDelete(true)} className="flex min-h-14 w-full items-center gap-3 px-4 text-left text-[15px] text-neg">
          <Trash2 size={18} /> Delete account
        </button>
      )}
    </Box>
  );
}

const PREF_ROWS: { key: keyof NotifyPrefs; title: string; sub: string }[] = [
  { key: "expenses", title: "New expenses with you", sub: "When a friend adds, changes or deletes one" },
  { key: "payments", title: "Payments", sub: "When someone pays you or records a payment" },
  { key: "reminders", title: "Reminders from friends", sub: "At most one a day from each friend" },
  { key: "friends", title: "Friend requests", sub: "New requests and accepted ones" },
  { key: "weekly", title: "Weekly summary", sub: "Sunday morning, only if something is pending" },
  { key: "quiet", title: "Quiet hours", sub: "Nothing between 10 PM and 8 AM, except reminders" },
];

export function NotificationSection() {
  const user = account.use((s) => s.user);
  const [state, setState] = useState<PushState | "loading">("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    pushState()
      .then(setState)
      .catch(() => setState("unsupported"));
  }, []);

  if (!user) return null;
  const prefs = { ...DEFAULT_PREFS, ...user.prefs };

  const setPref = async (key: keyof NotifyPrefs, value: boolean) => {
    const before = user;
    setUser({ ...user, prefs: { ...prefs, [key]: value } });
    try {
      setUser(await api<Me>("/api/me", { method: "PATCH", body: { prefs: { [key]: value } } }));
    } catch (e) {
      setUser(before);
      toast(e instanceof Error ? e.message : "Could not save");
    }
  };

  const togglePush = async (on: boolean) => {
    setBusy(true);
    try {
      setState(on ? await enablePush() : await disablePush());
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not change notifications");
    } finally {
      setBusy(false);
    }
  };

  const note =
    state === "needs-install"
      ? "On iPhone, notifications work once Pocket Ledger is on your Home Screen. In Safari tap Share, then Add to Home Screen, open it from there and come back here."
      : state === "unsupported"
        ? "This browser cannot show notifications. Your activity feed still shows everything."
        : state === "denied"
          ? "Notifications are blocked. Turn them on for Pocket Ledger in your phone's Settings, then come back."
          : null;

  return (
    <Box title="Notifications">
      {note ? (
        <p className="p-4 text-[14px] text-muted">{note}</p>
      ) : (
        <SwitchRow title="Push notifications" sub="On this phone" checked={state === "on"} disabled={busy || state === "loading"} onChange={togglePush} />
      )}
      {PREF_ROWS.map((row) => (
        <SwitchRow key={row.key} title={row.title} sub={row.sub} checked={prefs[row.key]} onChange={(v) => setPref(row.key, v)} />
      ))}
      <p className="px-4 py-3 text-[13px] text-muted">Several updates from the same friend in a short time arrive as one notification. Everything also shows in Activity.</p>
    </Box>
  );
}
