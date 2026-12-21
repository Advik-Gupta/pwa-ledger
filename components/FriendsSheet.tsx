"use client";

import { BookUser, Check, Search, Share2, UserPlus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { account } from "@/lib/account";
import { api } from "@/lib/api";
import { useData } from "@/lib/data";
import { shareText } from "@/lib/share";
import { refreshFriends, storeFriends } from "@/lib/sync";
import type { FriendInfo, FriendStatus, SearchResult } from "@/lib/sync-types";
import { toast } from "@/lib/toast";
import { openOverlay } from "@/lib/ui";
import { Sheet } from "./Sheet";
import { Avatar, Button, cx, inputClass } from "./ui";

function UserRow({ user, right, onClick }: { user: { name: string; username: string; color: string }; right?: React.ReactNode; onClick?: () => void }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <button type="button" onClick={onClick} disabled={!onClick} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <Avatar name={user.name} color={user.color} size={42} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[16px] font-medium">{user.name}</div>
          <div className="truncate text-[13px] text-muted">@{user.username}</div>
        </div>
      </button>
      {right}
    </div>
  );
}

export function FriendsSheet({ z, onClose, query: initialQuery }: { z: number; onClose: () => void; query?: string }) {
  const { friends, people } = useData();
  const user = account.use((s) => s.user);
  const [query, setQuery] = useState(initialQuery ?? "");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    refreshFriends().catch(() => undefined);
  }, []);

  useEffect(() => {
    const q = query.trim().replace(/^@/, "");
    if (q.length < 2) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const found = await api<SearchResult[]>(`/api/users/search?q=${encodeURIComponent(q)}`);
        if (!cancelled) setResults(found);
      } catch (e) {
        if (!cancelled) toast(e instanceof Error ? e.message : "Search failed");
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 280);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query]);

  const shown = query.trim().replace(/^@/, "").length >= 2 ? results : [];

  const act = async (userId: string, action?: "accept" | "decline" | "remove") => {
    setBusy(userId);
    try {
      const list =
        action === "remove"
          ? await api<FriendInfo[]>(`/api/friends?userId=${encodeURIComponent(userId)}`, { method: "DELETE" })
          : await api<FriendInfo[]>("/api/friends", { body: { userId, action } });
      await storeFriends(list);
      const status = list.find((f) => f.userId === userId)?.status;
      setResults((r) => r.map((x) => (x.userId === userId ? { ...x, status } : x)));
      if (status === "accepted" && action !== "remove") {
        const friend = list.find((f) => f.userId === userId);
        toast(`You and ${friend?.name ?? "them"} are friends now`);
        if (!people.some((p) => p.userId === userId)) openOverlay({ kind: "linkFriend", userId });
      } else if (status === "outgoing") toast("Request sent");
    } catch (e) {
      toast(e instanceof Error ? e.message : "That did not work");
    } finally {
      setBusy(null);
    }
  };

  const openFriend = (f: FriendInfo) => {
    const person = people.find((p) => p.userId === f.userId);
    if (person) openOverlay({ kind: "person", id: person.id });
    else openOverlay({ kind: "linkFriend", userId: f.userId });
  };

  const actionFor = (userId: string, status?: FriendStatus) => {
    if (status === "accepted") return <span className="flex items-center gap-1 text-[13px] text-pos"><Check size={16} /> Friends</span>;
    if (status === "outgoing") return <span className="text-[13px] text-muted">Requested</span>;
    if (status === "incoming")
      return (
        <Button size="sm" variant="primary" disabled={busy === userId} onClick={() => act(userId, "accept")}>
          Accept
        </Button>
      );
    return (
      <Button size="sm" variant="primary" disabled={busy === userId} onClick={() => act(userId)}>
        <UserPlus size={16} /> Add
      </Button>
    );
  };

  const incoming = friends.filter((f) => f.status === "incoming");
  const outgoing = friends.filter((f) => f.status === "outgoing");
  const accepted = friends.filter((f) => f.status === "accepted").sort((a, b) => a.name.localeCompare(b.name));

  if (!user) {
    return (
      <Sheet z={z} onClose={onClose} title="Friends">
        <div className="px-4 pb-6">
          <p className="text-[15px] text-muted">Create a free account to find friends, share expenses with them and get notified when they add something.</p>
          <Button variant="primary" block className="mt-4" onClick={() => openOverlay({ kind: "account", mode: "signup" })}>
            Create account
          </Button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet z={z} onClose={onClose} full title="Friends">
      <div className="px-4 pb-10">
        <div className="flex items-center gap-3 rounded-[20px] bg-surface-2 p-3 pl-4">
          <div className="min-w-0 flex-1">
            <div className="text-[13px] text-muted">Your username</div>
            <div className="truncate text-[17px] font-semibold">@{user.username}</div>
          </div>
          <Button
            size="sm"
            onClick={() => shareText(`Add me on Pocket Ledger so we can split expenses: @${user.username}\n${window.location.origin}/?add=${user.username}`, "Pocket Ledger")}
          >
            <Share2 size={16} /> Invite
          </Button>
        </div>

        <button type="button" onClick={() => openOverlay({ kind: "contacts" })} className="mt-3 flex w-full items-center gap-3 rounded-[20px] bg-accent-soft p-3 pl-4 text-left">
          <BookUser size={20} className="text-accent" />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium">Find friends from contacts</span>
            <span className="block text-[12px] text-muted">See who already uses Pocket Ledger</span>
          </span>
        </button>

        <div className="relative mt-4">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input
            autoFocus={Boolean(initialQuery)}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            placeholder="Name, @username or mobile number"
            className={cx(inputClass, "pl-11")}
          />
          {query && (
            <button type="button" aria-label="Clear" onClick={() => setQuery("")} className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-muted">
              <X size={18} />
            </button>
          )}
        </div>

        {query.trim().replace(/^@/, "").length >= 2 && (
          <div className="mt-3 overflow-hidden rounded-[20px] bg-surface-2">
            {shown.length === 0 ? (
              <p className="px-4 py-5 text-center text-[14px] text-muted">{searching ? "Searching…" : "No one found. Check the spelling, or share your invite link."}</p>
            ) : (
              shown.map((r) => {
                const known = friends.find((f) => f.userId === r.userId && f.status === "accepted");
                return <UserRow key={r.userId} user={r} right={actionFor(r.userId, known ? "accepted" : r.status)} onClick={known ? () => openFriend(known) : undefined} />;
              })
            )}
          </div>
        )}

        {incoming.length > 0 && (
          <>
            <h3 className="px-1 pb-2 pt-6 text-[13px] font-medium uppercase tracking-wide text-muted">Requests</h3>
            <div className="overflow-hidden rounded-[20px] bg-surface-2">
              {incoming.map((f) => (
                <UserRow
                  key={f.userId}
                  user={f}
                  right={
                    <div className="flex gap-2">
                      <Button size="sm" disabled={busy === f.userId} onClick={() => act(f.userId, "decline")}>
                        Decline
                      </Button>
                      <Button size="sm" variant="primary" disabled={busy === f.userId} onClick={() => act(f.userId, "accept")}>
                        Accept
                      </Button>
                    </div>
                  }
                />
              ))}
            </div>
          </>
        )}

        <h3 className="px-1 pb-2 pt-6 text-[13px] font-medium uppercase tracking-wide text-muted">Your friends</h3>
        {accepted.length === 0 ? (
          <p className="rounded-[20px] bg-surface-2 px-4 py-5 text-center text-[14px] text-muted">Search above or send your invite link to get started.</p>
        ) : (
          <div className="overflow-hidden rounded-[20px] bg-surface-2">
            {accepted.map((f) => (
              <UserRow
                key={f.userId}
                user={f}
                onClick={() => openFriend(f)}
                right={!people.some((p) => p.userId === f.userId) ? <span className="text-[13px] text-accent">Link</span> : undefined}
              />
            ))}
          </div>
        )}

        {outgoing.length > 0 && (
          <>
            <h3 className="px-1 pb-2 pt-6 text-[13px] font-medium uppercase tracking-wide text-muted">Waiting on them</h3>
            <div className="overflow-hidden rounded-[20px] bg-surface-2">
              {outgoing.map((f) => (
                <UserRow
                  key={f.userId}
                  user={f}
                  right={
                    <Button size="sm" variant="ghost" disabled={busy === f.userId} onClick={() => act(f.userId, "remove")}>
                      Cancel
                    </Button>
                  }
                />
              ))}
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}
