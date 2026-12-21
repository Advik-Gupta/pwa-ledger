"use client";

import { ArrowRight, ChevronDown, Download, Pencil, Plane, Plus, Share2, Sparkles } from "lucide-react";
import { db } from "@/lib/db";
import { breakdown, pairwiseDebts, settlePlan, type MemberRow } from "@/lib/settle";
import { updateSettings } from "@/lib/db";
import { daysBetween, shortDate as short } from "@/lib/dates";
import { useMemo, useState } from "react";
import { renderCard } from "@/lib/card";
import { csvBlob } from "@/lib/csv";
import { useData } from "@/lib/data";
import { shortDate, todayISO } from "@/lib/dates";
import { myShare } from "@/lib/ledger";
import { formatINR, rupeesString } from "@/lib/money";
import { defaultPaymentId, groupBalances } from "@/lib/people";
import { shareFile } from "@/lib/share";
import { ME } from "@/lib/types";
import { openOverlay } from "@/lib/ui";
import { ExpenseRow } from "./ExpenseRow";
import { PersonAvatar, usePersonName } from "./PeoplePicker";
import { Sheet } from "./Sheet";
import { Button, cx, IconButton, Money, Segmented, Toggle } from "./ui";

export function GroupSheet({ id, z, onClose }: { entryKey: string; id: string; z: number; onClose: () => void }) {
  const { groupById, expenses, settlements, paymentIds, settings, categoryById, keyOf, personById, friendByUser } = useData();
  const nameOf = usePersonName();
  const group = groupById.get(id);
  const [view, setView] = useState<"expenses" | "balances" | "summary">("expenses");
  const [explain, setExplain] = useState(false);
  const data = useMemo(() => groupBalances(id, expenses, settlements), [id, expenses, settlements]);
  const simplifyOn = groupById.get(id)?.simplify !== false;
  const direct = useMemo(() => pairwiseDebts(data.expenses, data.settlements), [data.expenses, data.settlements]);
  const transfers = useMemo(() => (simplifyOn ? settlePlan(data.nets, keyOf) : direct), [simplifyOn, data.nets, keyOf, direct]);

  if (!group) {
    return (
      <Sheet z={z} onClose={onClose} title="Group">
        <p className="px-5 pb-8 text-muted">This group was removed.</p>
      </Sheet>
    );
  }

  const members = [ME, ...group.memberIds];
  const total = data.expenses.reduce((s, e) => s + e.amountPaise, 0);
  const mine = data.expenses.reduce((s, e) => s + myShare(e), 0);
  const myNet = data.nets.get(ME) ?? 0;
  const sorted = [...data.expenses].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const upi = defaultPaymentId(paymentIds)?.upiId;
  const isTrip = group.kind === "trip";
  const tripOn = settings.activeTripId === group.id;
  const dates = sorted.map((e) => e.date);
  const firstDay = group.startDate ?? dates[dates.length - 1];
  const lastDay = group.endDate ?? dates[0];
  const days = firstDay && lastDay ? Math.max(1, daysBetween(firstDay, lastDay) + 1) : 0;
  const byCategory = [...data.expenses.reduce((m, e) => m.set(e.categoryId, (m.get(e.categoryId) ?? 0) + e.amountPaise), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
  const paidBy = new Map<string, number>();
  const shareOf = new Map<string, number>();
  for (const e of data.expenses) {
    paidBy.set(e.paidBy, (paidBy.get(e.paidBy) ?? 0) + e.amountPaise);
    for (const sp of e.splits) shareOf.set(sp.personId, (shareOf.get(sp.personId) ?? 0) + sp.sharePaise);
  }

  const summaryText = () =>
    [
      `${group.emoji} ${group.name}: ${formatINR(total)} spent`,
      "",
      ...(transfers.length ? transfers.map((t) => `${nameOf(t.fromId)} → ${nameOf(t.toId)}: ${formatINR(t.amountPaise)}`) : ["All settled up"]),
      ...(upi ? ["", `Pay me on UPI: ${upi}`] : []),
    ].join("\n");

  const share = async () => {
    const blob = await renderCard({
      title: `${group.emoji} ${group.name}`,
      subtitle: `${data.expenses.length} expenses · ${formatINR(total)} · ${shortDate(todayISO())}`,
      rows: transfers.length ? transfers.map((t) => ({ label: `${nameOf(t.fromId)} → ${nameOf(t.toId)}`, value: formatINR(t.amountPaise) })) : [{ label: "Everyone is settled up", value: "✓", tone: "muted" }],
      footer: upi ? [`Pay me on UPI: ${upi}`] : [],
    });
    await shareFile(blob, `${group.name.toLowerCase().replace(/\s+/g, "-")}.png`, summaryText());
  };

  const exportCSV = async () => {
    const rows: (string | number)[][] = [["Date", "Title", "Total", "Paid by", ...members.map(nameOf)]];
    for (const e of [...sorted].reverse()) {
      rows.push([e.date, e.title, rupeesString(e.amountPaise), nameOf(e.paidBy), ...members.map((m) => rupeesString(e.splits.find((s) => s.personId === m)?.sharePaise ?? 0))]);
    }
    await shareFile(csvBlob(rows), `${group.name.toLowerCase().replace(/\s+/g, "-")}.csv`);
  };

  return (
    <Sheet
      z={z}
      onClose={onClose}
      full
      title={
        <span>
          {group.emoji} {group.name}
        </span>
      }
      action={
        <IconButton label="Edit group" onClick={() => openOverlay({ kind: "newGroup", editId: group.id })}>
          <Pencil size={18} />
        </IconButton>
      }
    >
      <div className="px-4 pb-8">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-3">
          {members.map((m) => (
            <div key={m} className="flex w-14 shrink-0 flex-col items-center gap-1">
              <PersonAvatar id={m} size={40} />
              <span className="w-full truncate text-center text-[12px] text-muted">{nameOf(m)}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Stat label="Group total" paise={total} />
          <Stat label="Your share" paise={mine} />
          <Stat label={myNet >= 0 ? "You get back" : "You owe"} paise={Math.abs(myNet)} tone={myNet > 0 ? "pos" : myNet < 0 ? "neg" : undefined} />
        </div>

        <div className="mt-3 grid grid-cols-[1fr_auto_auto] gap-2">
          <Button variant="primary" onClick={() => openOverlay({ kind: "add", preset: { groupId: group.id } })}>
            <Plus size={18} /> Add expense
          </Button>
          <IconButton label="Share summary" onClick={share} className="h-12 w-12">
            <Share2 size={18} />
          </IconButton>
          <IconButton label="Export CSV" onClick={exportCSV} className="h-12 w-12">
            <Download size={18} />
          </IconButton>
        </div>

        <div className="mt-4">
          <Segmented
            id={`group-${id}`}
            value={view}
            onChange={setView}
            options={[
              { value: "expenses", label: "Expenses" },
              { value: "balances", label: "Settle up" },
              { value: "summary", label: "Summary" },
            ]}
          />
        </div>

        {isTrip && (
          <button
            type="button"
            onClick={() => updateSettings({ activeTripId: tripOn ? undefined : group.id })}
            className={cx("mt-3 flex w-full items-center gap-3 rounded-[20px] px-4 py-3 text-left", tripOn ? "bg-accent-soft" : "bg-surface-2")}
          >
            <Plane size={18} className={tripOn ? "text-accent" : "text-muted"} />
            <span className="flex-1 text-[14px]">{tripOn ? "Trip mode is on. New expenses land here." : "Turn on trip mode while you travel"}</span>
            <span className="text-[14px] font-medium text-accent">{tripOn ? "Turn off" : "Turn on"}</span>
          </button>
        )}

        {view === "summary" ? (
          <div className="mt-4 space-y-5">
            <div className="grid grid-cols-3 gap-2">
              <Stat label="Per day" paise={days ? Math.round(total / days) : 0} />
              <Stat label="Per person" paise={Math.round(total / members.length)} />
              <Stat label="Biggest" paise={data.expenses.reduce((m, e) => Math.max(m, e.amountPaise), 0)} />
            </div>
            {firstDay && (
              <p className="-mt-3 px-1 text-[13px] text-muted">
                {short(firstDay)}
                {lastDay && lastDay !== firstDay ? ` to ${short(lastDay)}` : ""} · {days} {days === 1 ? "day" : "days"} · {data.expenses.length} {data.expenses.length === 1 ? "expense" : "expenses"}
                {group.separate ? " · kept out of your monthly spending" : ""}
              </p>
            )}
            <div>
              <h3 className="px-1 pb-2 text-[13px] font-medium uppercase tracking-wide text-muted">Where it went</h3>
              <div className="space-y-2.5 rounded-[20px] bg-surface-2 p-4">
                {byCategory.length === 0 && <p className="text-center text-[14px] text-muted">Nothing yet</p>}
                {byCategory.map(([cid, paise]) => {
                  const c = categoryById.get(cid);
                  return (
                    <div key={cid}>
                      <div className="flex justify-between text-[14px]">
                        <span>
                          {c?.emoji} {c?.name ?? "Other"}
                        </span>
                        <Money paise={paise} className="font-medium" />
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
                        <div className="h-full rounded-full" style={{ width: `${total ? (paise / total) * 100 : 0}%`, background: c?.color ?? "var(--accent)" }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div>
              <h3 className="px-1 pb-2 text-[13px] font-medium uppercase tracking-wide text-muted">Who paid</h3>
              <div className="rounded-[20px] bg-surface-2">
                {members.map((m) => (
                  <div key={m} className="flex items-center gap-3 px-4 py-3">
                    <PersonAvatar id={m} size={34} />
                    <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{nameOf(m)}</span>
                    <div className="text-right text-[13px] tabular">
                      <div>paid {formatINR(paidBy.get(m) ?? 0)}</div>
                      <div className="text-muted">share {formatINR(shareOf.get(m) ?? 0)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : view === "expenses" ? (
          sorted.length === 0 ? (
            <p className="mt-6 text-center text-[15px] text-muted">No group expenses yet.</p>
          ) : (
            <div className="-mx-1 mt-3">
              {sorted.map((e) => (
                <ExpenseRow key={e.id} expense={e} />
              ))}
            </div>
          )
        ) : (
          <SettleView
            members={members}
            rows={breakdown(data.expenses, data.settlements, members)}
            transfers={transfers}
            direct={direct.length}
            simplifyOn={simplifyOn}
            explain={explain}
            onExplain={() => setExplain((x) => !x)}
            onSimplify={(on) => db.groups.update(group.id, { simplify: on })}
            canPay={(personId) => {
              const p = personById.get(personId);
              return Boolean(p?.upiId || (p?.userId && friendByUser.get(p.userId)?.payIds.length));
            }}
            onRecord={(t) =>
              openOverlay({
                kind: "settle",
                groupId: group.id,
                direction: t.toId === ME ? "in" : "out",
                amountPaise: t.amountPaise,
                fromId: t.fromId,
                toId: t.toId,
              })
            }
          />
        )}
      </div>
    </Sheet>
  );
}

type Plan = { fromId: string; toId: string; amountPaise: number };

function SettleView({
  members,
  rows,
  transfers,
  direct,
  simplifyOn,
  explain,
  onExplain,
  onSimplify,
  onRecord,
  canPay,
}: {
  members: string[];
  rows: MemberRow[];
  transfers: Plan[];
  direct: number;
  simplifyOn: boolean;
  explain: boolean;
  onExplain: () => void;
  onSimplify: (on: boolean) => void;
  onRecord: (t: Plan) => void;
  canPay: (personId: string) => boolean;
}) {
  const nameOf = usePersonName();
  const first = (id: string) => nameOf(id).split(" ")[0];
  const byId = new Map(rows.map((r) => [r.id, r]));
  const ordered = [...members, ...rows.map((r) => r.id).filter((id) => !members.includes(id))];
  const spent = rows.reduce((s, r) => s + r.paid, 0);
  const shares = rows.filter((r) => r.share > 0).map((r) => r.share);
  const even = shares.length === members.length && shares.length > 0 && Math.max(...shares) - Math.min(...shares) <= members.length;
  const saved = simplifyOn ? direct - transfers.length : 0;

  return (
    <div className="mt-4 space-y-5">
      <div className="rounded-[20px] bg-accent-soft p-4">
        {transfers.length === 0 ? (
          <>
            <div className="text-[18px] font-semibold">Everyone is square</div>
            <p className="mt-1 text-[14px] text-muted">{spent > 0 ? "Nobody owes anybody in this group." : "Add expenses and the plan shows up here."}</p>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 text-[18px] font-semibold">
              <Sparkles size={18} className="text-accent" />
              {transfers.length} {transfers.length === 1 ? "payment settles" : "payments settle"} everything
            </div>
            <p className="mt-1 text-[14px] text-muted">
              {saved > 0
                ? `Instead of ${direct} if everyone paid back each person separately. Nobody pays twice.`
                : simplifyOn
                  ? "This is already the fewest payments possible."
                  : "Everyone pays back each person they owe."}
            </p>
          </>
        )}
        <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
          <div>
            <div className="text-[14px] font-medium">Simplify debts</div>
            <div className="text-[12px] text-muted">Fewest payments, even between people who never split directly</div>
          </div>
          <Toggle checked={simplifyOn} onChange={onSimplify} label="Simplify debts" />
        </div>
      </div>

      {transfers.length > 0 && (
        <div>
          <h3 className="px-1 pb-2 text-[13px] font-medium uppercase tracking-wide text-muted">Who pays whom</h3>
          <div className="space-y-2">
            {transfers.map((t, i) => (
              <div key={`${t.fromId}-${t.toId}`} className="flex items-center gap-2 rounded-[20px] bg-surface-2 py-3 pl-3 pr-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface text-[12px] font-semibold text-muted">{i + 1}</span>
                <PersonAvatar id={t.fromId} size={30} />
                <ArrowRight size={14} className="shrink-0 text-muted" />
                <PersonAvatar id={t.toId} size={30} />
                <div className="min-w-0 flex-1 pl-1">
                  <div className="truncate text-[14px] font-medium">
                    {t.fromId === ME ? "You pay" : `${first(t.fromId)} pays`} {t.toId === ME ? "you" : first(t.toId)}
                  </div>
                  <Money paise={t.amountPaise} className="text-[15px] font-semibold" />
                </div>
                {t.fromId === ME && canPay(t.toId) && (
                  <button type="button" onClick={() => openOverlay({ kind: "person", id: t.toId })} className="h-9 shrink-0 rounded-full bg-surface px-3 text-[13px] font-medium text-accent">
                    Pay
                  </button>
                )}
                <button type="button" onClick={() => onRecord(t)} className="h-9 shrink-0 rounded-full bg-accent px-3 text-[13px] font-medium text-accent-fg">
                  {t.toId === ME ? "Got it" : t.fromId === ME ? "Paid" : "Record"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <h3 className="px-1 pb-2 text-[13px] font-medium uppercase tracking-wide text-muted">How it is worked out</h3>
        <div className="divide-y divide-line rounded-[20px] bg-surface-2">
          {ordered.map((m) => {
            const r = byId.get(m) ?? { id: m, paid: 0, share: 0, sent: 0, received: 0, net: 0 };
            const settled = r.sent - r.received;
            return (
              <div key={m} className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <PersonAvatar id={m} size={32} />
                  <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{nameOf(m)}</span>
                  <span className={cx("text-[14px] font-medium tabular", r.net > 0 ? "text-pos" : r.net < 0 ? "text-neg" : "text-muted")}>
                    {r.net > 0 ? `gets back ${formatINR(r.net)}` : r.net < 0 ? `owes ${formatINR(-r.net)}` : "square"}
                  </span>
                </div>
                <div className="mt-1.5 grid grid-cols-3 gap-2 pl-11 text-[12px] tabular text-muted">
                  <span>
                    Paid <span className="text-fg">{formatINR(r.paid)}</span>
                  </span>
                  <span>
                    Share <span className="text-fg">{formatINR(r.share)}</span>
                  </span>
                  {settled !== 0 && (
                    <span>
                      {settled > 0 ? "Paid back" : "Received"} <span className="text-fg">{formatINR(Math.abs(settled))}</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
          <div className="flex justify-between px-4 py-3 text-[13px] text-muted">
            <span>Total spent {formatINR(spent)}</span>
            <span>{even ? `About ${formatINR(Math.round(spent / members.length))} each` : "Shares follow each split"}</span>
          </div>
        </div>
      </div>

      <div className="rounded-[20px] bg-surface-2">
        <button type="button" onClick={onExplain} className="flex w-full items-center justify-between px-4 py-3 text-left text-[14px] font-medium">
          How the plan works
          <ChevronDown size={16} className={cx("text-muted transition-transform", explain && "rotate-180")} />
        </button>
        {explain && (
          <ol className="list-decimal space-y-2 px-4 pb-4 pl-8 text-[13px] text-muted">
            <li>Each person&apos;s number is what they paid, minus their share, plus what they have already paid back, minus what they received.</li>
            <li>People who owe pay people who are owed directly. If C owes B and B owes A, C pays A and B pays A less, so the money moves once.</li>
            <li>The plan looks for people whose balances cancel out and settles them among themselves, which gives the fewest payments possible.</li>
            <li>Odd paise from uneven splits stay with whoever paid, so nobody ends up owing ₹0.01.</li>
            <li>Every phone in the group works out the same plan, and it updates as soon as someone records a payment.</li>
          </ol>
        )}
      </div>
    </div>
  );
}

function Stat({ label, paise, tone }: { label: string; paise: number; tone?: "pos" | "neg" }) {
  return (
    <div className="rounded-[20px] bg-surface-2 px-3 py-3">
      <div className="truncate text-[12px] text-muted">{label}</div>
      <Money paise={paise} tone={tone ?? "plain"} className="text-[16px] font-semibold" />
    </div>
  );
}
