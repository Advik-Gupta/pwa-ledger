"use client";

import { motion } from "motion/react";
import { BookUser, Check, FileUp, MessageSquare, Search, ShieldCheck, UserPlus } from "lucide-react";
import { useRef, useState } from "react";
import { account } from "@/lib/account";
import { api } from "@/lib/api";
import { useData } from "@/lib/data";
import { formatPhone, normalizePhone, parseVCard } from "@/lib/phone";
import { storeFriends } from "@/lib/sync";
import type { ContactMatch, FriendInfo } from "@/lib/sync-types";
import { toast } from "@/lib/toast";
import { openOverlay } from "@/lib/ui";
import { Sheet } from "./Sheet";
import { Avatar, Button, cx, inputClass, spring } from "./ui";

type Contact = { name: string; phones: string[] };
type PickerNavigator = Navigator & { contacts?: { select: (props: string[], options: { multiple: boolean }) => Promise<{ name?: string[]; tel?: string[] }[]> } };

function pickerSupported(): boolean {
  if (typeof navigator === "undefined") return false;
  return typeof (navigator as PickerNavigator).contacts?.select === "function";
}

function isIOS(): boolean {
  return typeof navigator !== "undefined" && /iPhone|iPad|iPod/.test(navigator.userAgent);
}

export function ContactsSheet({ z, onClose }: { z: number; onClose: () => void }) {
  const { people } = useData();
  const user = account.use((s) => s.user);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [matches, setMatches] = useState<(ContactMatch & { contactName: string })[] | null>(null);
  const [others, setOthers] = useState<{ name: string; phone: string }[]>([]);
  const [filter, setFilter] = useState("");
  const [manual, setManual] = useState("");
  const [sending, setSending] = useState<string | null>(null);
  const canPick = pickerSupported();

  const run = async (contacts: Contact[]) => {
    const byPhone = new Map<string, string>();
    for (const c of contacts) for (const raw of c.phones) {
      const p = normalizePhone(raw);
      if (p && p !== user?.phone && !byPhone.has(p)) byPhone.set(p, c.name);
    }
    if (byPhone.size === 0) {
      toast("No mobile numbers found in those contacts");
      return;
    }
    setBusy(true);
    try {
      const found = await api<ContactMatch[]>("/api/users/match", { body: { phones: [...byPhone.keys()] } });
      const onApp = new Set(found.map((f) => f.phone));
      setMatches(found.map((f) => ({ ...f, contactName: byPhone.get(f.phone) || f.name })).sort((a, b) => a.contactName.localeCompare(b.contactName)));
      setOthers([...byPhone].filter(([p]) => !onApp.has(p)).map(([phone, name]) => ({ phone, name: name || formatPhone(phone) })).sort((a, b) => a.name.localeCompare(b.name)));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not check your contacts");
    } finally {
      setBusy(false);
    }
  };

  const pick = async () => {
    const nav = navigator as PickerNavigator;
    try {
      const chosen = (await nav.contacts?.select(["name", "tel"], { multiple: true })) ?? [];
      await run(chosen.map((c) => ({ name: c.name?.[0] ?? c.tel?.[0] ?? "Contact", phones: c.tel ?? [] })));
    } catch {
      toast("Contacts were not shared");
    }
  };

  const readFile = async (file: File) => {
    const contacts = parseVCard(await file.text());
    if (contacts.length === 0) {
      toast("That file has no contacts with numbers");
      return;
    }
    await run(contacts);
  };

  const add = async (userId: string) => {
    setSending(userId);
    try {
      const list = await api<FriendInfo[]>("/api/friends", { body: { userId } });
      await storeFriends(list);
      const status = list.find((f) => f.userId === userId)?.status;
      setMatches((m) => m?.map((x) => (x.userId === userId ? { ...x, status } : x)) ?? null);
      if (status === "accepted" && !people.some((p) => p.userId === userId)) openOverlay({ kind: "linkFriend", userId });
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not send the request");
    } finally {
      setSending(null);
    }
  };

  const addAll = async () => {
    for (const m of matches ?? []) if (!m.status) await add(m.userId);
    toast("Requests sent");
  };

  const invite = (name: string) => {
    const first = name.split(" ")[0];
    return `Hey ${first}, I track our shared expenses on Pocket Ledger. Join so we can split and settle up easily: ${window.location.origin}/?add=${user?.username ?? ""}`;
  };

  const q = filter.trim().toLowerCase();
  const shownOthers = (q ? others.filter((o) => o.name.toLowerCase().includes(q) || o.phone.includes(q)) : others).slice(0, 200);
  const fresh = (matches ?? []).filter((m) => !m.status).length;

  return (
    <Sheet z={z} onClose={onClose} full title="Friends from contacts">
      <div className="px-4 pb-10">
        <input
          ref={fileRef}
          type="file"
          accept=".vcf,text/vcard,text/x-vcard"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void readFile(file);
          }}
        />
        {matches === null ? (
          <div>
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="mx-auto mt-2 flex h-20 w-20 items-center justify-center rounded-[26px] bg-accent-soft text-accent">
              <BookUser size={36} />
            </motion.div>
            <h2 className="mt-4 text-center text-[22px] font-semibold tracking-tight">See who is already here</h2>
            <p className="mx-auto mt-1.5 max-w-[300px] text-center text-[15px] text-muted">Pick contacts and we will show who uses Pocket Ledger, so you can add them in one tap.</p>
            <div className="mt-6 space-y-2">
              {canPick && (
                <Button variant="primary" size="lg" block disabled={busy} onClick={pick}>
                  <BookUser size={18} /> Choose contacts
                </Button>
              )}
              <Button variant={canPick ? "secondary" : "primary"} size="lg" block disabled={busy} onClick={() => fileRef.current?.click()}>
                <FileUp size={18} /> {busy ? "Checking" : "Import a contacts file (.vcf)"}
              </Button>
            </div>
            {!canPick && (
              <p className="mt-3 rounded-2xl bg-surface-2 p-3 text-[13px] text-muted">
                {isIOS()
                  ? "On iPhone: open Contacts, tap Lists, long press All Contacts, tap Export and save the file. Then pick it here."
                  : "Export your contacts as a .vcf file from your contacts app, then pick it here."}
              </p>
            )}
            <div className="mt-6">
              <div className="mb-1.5 px-1 text-[13px] font-medium">Or check one number</div>
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (normalizePhone(manual)) void run([{ name: "", phones: [manual] }]);
                  else toast("Enter a valid mobile number");
                }}
              >
                <input value={manual} onChange={(e) => setManual(e.target.value)} inputMode="tel" placeholder="98765 43210" className={inputClass} />
                <Button type="submit" variant="primary" disabled={busy || !manual.trim()}>
                  Check
                </Button>
              </form>
            </div>
            <p className="mt-6 flex items-start gap-2 px-1 text-[12px] text-muted">
              <ShieldCheck size={16} className="mt-px shrink-0" /> Numbers are only compared with existing accounts. They are not saved to your account or kept on the server.
            </p>
          </div>
        ) : (
          <div>
            <div className="flex items-end justify-between px-1 pb-2">
              <h3 className="text-[13px] font-medium uppercase tracking-wide text-muted">On Pocket Ledger · {matches.length}</h3>
              {fresh > 1 && (
                <button type="button" onClick={addAll} className="text-[14px] font-medium text-accent">
                  Add all
                </button>
              )}
            </div>
            {matches.length === 0 ? (
              <p className="rounded-[20px] bg-surface-2 px-4 py-5 text-center text-[14px] text-muted">None of these contacts are here yet. Invite them below.</p>
            ) : (
              <div className="divide-y divide-line overflow-hidden rounded-[20px] bg-surface-2">
                {matches.map((m, i) => (
                  <motion.div key={m.userId} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 10) * 0.03 }} className="flex items-center gap-3 px-4 py-3">
                    <Avatar name={m.name} color={m.color} size={42} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[16px] font-medium">{m.contactName}</div>
                      <div className="truncate text-[13px] text-muted">
                        @{m.username}
                        {m.contactName !== m.name ? ` · ${m.name}` : ""}
                      </div>
                    </div>
                    {m.status === "accepted" ? (
                      <span className="flex items-center gap-1 text-[13px] text-pos">
                        <Check size={16} /> Friends
                      </span>
                    ) : m.status === "outgoing" ? (
                      <span className="text-[13px] text-muted">Requested</span>
                    ) : (
                      <Button size="sm" variant="primary" disabled={sending === m.userId} onClick={() => add(m.userId)}>
                        <UserPlus size={16} /> {m.status === "incoming" ? "Accept" : "Add"}
                      </Button>
                    )}
                  </motion.div>
                ))}
              </div>
            )}

            {others.length > 0 && (
              <>
                <h3 className="px-1 pb-2 pt-6 text-[13px] font-medium uppercase tracking-wide text-muted">Invite · {others.length}</h3>
                {others.length > 8 && (
                  <div className="relative mb-2">
                    <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
                    <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search contacts" className={cx(inputClass, "pl-11")} />
                  </div>
                )}
                <div className="divide-y divide-line overflow-hidden rounded-[20px] bg-surface-2">
                  {shownOthers.map((o) => (
                    <div key={o.phone} className="flex items-center gap-3 px-4 py-2.5">
                      <Avatar name={o.name} color="#a8a7a2" size={36} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[15px] font-medium">{o.name}</div>
                        <div className="truncate text-[12px] text-muted">{formatPhone(o.phone)}</div>
                      </div>
                      <a href={`sms:${o.phone}?&body=${encodeURIComponent(invite(o.name))}`} className="flex h-9 items-center gap-1.5 rounded-full bg-surface px-3 text-[13px] font-medium text-accent">
                        <MessageSquare size={14} /> Invite
                      </a>
                    </div>
                  ))}
                </div>
              </>
            )}
            <Button block className="mt-6" onClick={() => setMatches(null)}>
              Check more contacts
            </Button>
          </div>
        )}
      </div>
    </Sheet>
  );
}
