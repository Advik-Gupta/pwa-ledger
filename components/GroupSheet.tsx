"use client";

import { ArrowRight, Download, Pencil, Plane, Plus, Share2 } from "lucide-react";
import { updateSettings } from "@/lib/db";
import { daysBetween, shortDate as short } from "@/lib/dates";
import { useMemo, useState } from "react";
import { renderCard } from "@/lib/card";
import { csvBlob } from "@/lib/csv";
import { useData } from "@/lib/data";
import { shortDate, todayISO } from "@/lib/dates";
import { myShare, simplifyDebts } from "@/lib/ledger";
import { formatINR, rupeesString } from "@/lib/money";
import { defaultPaymentId, groupBalances } from "@/lib/people";
import { shareFile } from "@/lib/share";
import { ME } from "@/lib/types";
import { openOverlay } from "@/lib/ui";
import { ExpenseRow } from "./ExpenseRow";
import { PersonAvatar, usePersonName } from "./PeoplePicker";
import { Sheet } from "./Sheet";
import { Button, cx, IconButton, Money, Segmented } from "./ui";

export function GroupSheet({ id, z, onClose }: { entryKey: string; id: string; z: number; onClose: () => void }) {
  const { groupById, expenses, settlements, paymentIds, settings, categoryById } = useData();
  const nameOf = usePersonName();
  const group = groupById.get(id);
  const [view, setView] = useState<"expenses" | "balances" | "summary">("expenses");
  const data = useMemo(() => groupBalances(id, expenses, settlements), [id, expenses, settlements]);
  const transfers = useMemo(() => simplifyDebts(data.nets), [data.nets]);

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
              { value: "balances", label: "Balances" },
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
          <div className="mt-4 space-y-5">
            <div className="rounded-[20px] bg-surface-2">
              {members.map((m) => {
                const net = data.nets.get(m) ?? 0;
                return (
                  <div key={m} className="flex items-center gap-3 px-4 py-3">
                    <PersonAvatar id={m} size={36} />
                    <span className="flex-1 text-[15px] font-medium">{nameOf(m)}</span>
                    <span className={cx("text-[14px] tabular", net > 0 ? "text-pos" : net < 0 ? "text-neg" : "text-muted")}>
                      {net > 0 ? `gets back ${formatINR(net)}` : net < 0 ? `owes ${formatINR(-net)}` : "settled"}
                    </span>
                  </div>
                );
              })}
            </div>
            <div>
              <h3 className="px-1 pb-2 text-[13px] font-medium uppercase tracking-wide text-muted">Simplest way to settle</h3>
              {transfers.length === 0 ? (
                <p className="rounded-[20px] bg-surface-2 px-4 py-5 text-center text-[15px] text-muted">Everyone is square.</p>
              ) : (
                <div className="space-y-2">
                  {transfers.map((t) => (
                    <button
                      key={`${t.fromId}-${t.toId}`}
                      type="button"
                      onClick={() =>
                        openOverlay({
                          kind: "settle",
                          groupId: group.id,
                          direction: t.toId === ME ? "in" : "out",
                          amountPaise: t.amountPaise,
                          fromId: t.fromId,
                          toId: t.toId,
                        })
                      }
                      className="flex w-full items-center gap-2 rounded-[20px] bg-surface-2 px-4 py-3 text-left"
                    >
                      <PersonAvatar id={t.fromId} size={32} />
                      <ArrowRight size={16} className="text-muted" />
                      <PersonAvatar id={t.toId} size={32} />
                      <span className="min-w-0 flex-1 truncate text-[14px] text-muted">
                        {nameOf(t.fromId)} {t.fromId === ME ? "pay" : "pays"} {nameOf(t.toId)}
                      </span>
                      <Money paise={t.amountPaise} className="text-[15px] font-semibold" />
                    </button>
                  ))}
                  <p className="px-1 text-[13px] text-muted">Tap a payment to record it.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Sheet>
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
