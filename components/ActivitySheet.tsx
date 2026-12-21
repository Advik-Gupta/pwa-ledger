"use client";

import { Bell, BellRing, CalendarClock, HandCoins, Pencil, Plus, Trash2, UserCheck, UserPlus, Users } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { account } from "@/lib/account";
import { useData } from "@/lib/data";
import { handleOpen } from "@/lib/open";
import { markActivitySeen, syncNow } from "@/lib/sync";
import type { Activity, ActivityType } from "@/lib/sync-types";
import { openOverlay } from "@/lib/ui";
import { Sheet } from "./Sheet";
import { Button, cx, Empty } from "./ui";

const ICONS: Record<ActivityType, ReactNode> = {
  expense_added: <Plus size={18} />,
  expense_edited: <Pencil size={16} />,
  expense_deleted: <Trash2 size={16} />,
  payment: <HandCoins size={18} />,
  group_added: <Users size={18} />,
  friend_request: <UserPlus size={18} />,
  friend_accepted: <UserCheck size={18} />,
  reminder: <BellRing size={18} />,
  weekly: <CalendarClock size={18} />,
};

function ago(ts: number, now: number): string {
  const m = Math.round((now - ts) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d`;
  return new Date(ts).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function ActivitySheet({ z, onClose }: { z: number; onClose: () => void }) {
  const { activity } = useData();
  const user = account.use((s) => s.user);
  const [seenBefore] = useState(() => Number(localStorage.getItem("activity-seen") ?? 0));
  const [now] = useState(() => Date.now());

  useEffect(() => {
    syncNow().catch(() => undefined);
    markActivitySeen().catch(() => undefined);
  }, []);

  const open = (a: Activity) => {
    onClose();
    if (a.ref) void handleOpen(`${a.ref.kind}:${a.ref.id}`);
  };

  return (
    <Sheet z={z} onClose={onClose} full title="Activity">
      <div className="px-4 pb-10">
        {!user ? (
          <Empty
            icon={<Bell size={24} />}
            title="Nothing here yet"
            text="Sign in to see when friends add expenses, pay you back or send a reminder."
            action={
              <Button variant="primary" onClick={() => openOverlay({ kind: "account", mode: "signup" })}>
                Create account
              </Button>
            }
          />
        ) : activity.length === 0 ? (
          <Empty icon={<Bell size={24} />} title="All quiet" text="When friends add expenses with you, pay you or send a reminder, it shows up here." />
        ) : (
          <div className="overflow-hidden rounded-[20px] bg-surface-2">
            {activity.map((a) => (
              <button key={a.id} type="button" onClick={() => open(a)} className="flex w-full items-start gap-3 border-b border-line px-4 py-3 text-left last:border-0">
                <span
                  className={cx(
                    "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                    a.type === "reminder" ? "bg-warn-soft text-warn" : a.type === "payment" ? "bg-pos-soft text-pos" : "bg-accent-soft text-accent",
                  )}
                >
                  {ICONS[a.type]}
                </span>
                <div className="min-w-0 flex-1">
                  <div className={cx("text-[15px] leading-snug", a.createdAt > seenBefore && "font-semibold")}>{a.title}</div>
                  <div className="text-[13px] text-muted">{a.body}</div>
                </div>
                <span className="shrink-0 pt-0.5 text-[12px] text-faint">{ago(a.createdAt, now)}</span>
              </button>
            ))}
          </div>
        )}
        {user && (
          <button type="button" onClick={() => openOverlay({ kind: "settings" })} className="mt-4 w-full text-center text-[14px] text-accent">
            Choose what you get notified about
          </button>
        )}
      </div>
    </Sheet>
  );
}
