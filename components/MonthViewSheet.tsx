"use client";

import { Download, Image as ImageIcon, Play } from "lucide-react";
import { useMemo } from "react";
import { renderCard } from "@/lib/card";
import { csvBlob } from "@/lib/csv";
import { useData } from "@/lib/data";
import { periodLabel } from "@/lib/dates";
import { myShare } from "@/lib/ledger";
import { formatINR, rupeesString } from "@/lib/money";
import { groupByDay, inPeriod } from "@/lib/stats";
import { shareFile } from "@/lib/share";
import { openOverlay } from "@/lib/ui";
import { Bars } from "./Charts";
import { ExpenseRow } from "./ExpenseRow";
import { usePersonName } from "./PeoplePicker";
import { Sheet } from "./Sheet";
import { Button, CategoryDot, Money, SectionTitle } from "./ui";

export function MonthViewSheet({ month, z, onClose }: { month: string; z: number; onClose: () => void }) {
  const { archives, everyday: expenses, settings, categoryById } = useData();
  const nameOf = usePersonName();
  const archive = archives.find((a) => a.id === month);
  const list = useMemo(() => inPeriod(expenses, month, settings.monthStartDay), [expenses, month, settings.monthStartDay]);
  const grouped = useMemo(() => groupByDay(list), [list]);
  const s = archive?.snapshot;

  const exportCSV = async () => {
    const rows: (string | number)[][] = [["Date", "Title", "Category", "Total", "Your share", "Paid by", "Split", "Note"]];
    for (const e of [...list].sort((a, b) => a.date.localeCompare(b.date))) {
      rows.push([e.date, e.title, categoryById.get(e.categoryId)?.name ?? "", rupeesString(e.amountPaise), rupeesString(myShare(e)), nameOf(e.paidBy), e.splitType, e.note]);
    }
    await shareFile(csvBlob(rows), `pocket-ledger-${month}.csv`);
  };

  const exportImage = async () => {
    if (!s) return;
    const blob = await renderCard({
      title: periodLabel(month),
      subtitle: `${s.count} entries${s.incomePaise ? ` · income ${formatINR(s.incomePaise)}` : ""}`,
      hero: { label: "Spent", value: formatINR(s.spentPaise) },
      rows: [
        ...s.categories.slice(0, 6).map((c) => ({ label: `${categoryById.get(c.categoryId)?.emoji ?? ""} ${categoryById.get(c.categoryId)?.name ?? "Other"}`, value: formatINR(c.paise) })),
        ...(s.paidForOthersPaise ? [{ label: "Paid for others", value: formatINR(s.paidForOthersPaise), tone: "muted" as const }] : []),
      ],
      footer: s.previousSpentPaise ? [`Previous month: ${formatINR(s.previousSpentPaise)}`] : [],
    });
    await shareFile(blob, `pocket-ledger-${month}.png`);
  };

  return (
    <Sheet z={z} onClose={onClose} full title={periodLabel(month)}>
      <div className="px-4 pb-8">
        {s ? (
          <>
            <div className="flex items-end justify-between px-1">
              <div>
                <div className="text-[14px] text-muted">Spent</div>
                <Money paise={s.spentPaise} className="text-[36px] font-semibold tracking-tight" />
              </div>
              <Button size="sm" variant="primary" onClick={() => openOverlay({ kind: "summary", month })}>
                <Play size={16} /> Story
              </Button>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <Mini label="vs before" text={s.previousSpentPaise ? `${s.spentPaise >= s.previousSpentPaise ? "+" : "−"}${formatINR(Math.abs(s.spentPaise - s.previousSpentPaise))}` : "—"} />
              <Mini label="Entries" text={String(s.count)} />
              <Mini label="For others" text={formatINR(s.paidForOthersPaise)} />
            </div>
            <div className="mt-4 rounded-[20px] bg-surface-2 p-4">
              <Bars values={s.daily} height={70} />
            </div>
            <SectionTitle>Categories</SectionTitle>
            <div className="rounded-[20px] bg-surface-2 px-3 py-1">
              {s.categories.map((c) => {
                const cat = categoryById.get(c.categoryId);
                return (
                  <div key={c.categoryId} className="flex min-h-12 items-center gap-3">
                    <CategoryDot color={cat?.color ?? "#ccc"} emoji={cat?.emoji ?? "•"} size={30} />
                    <span className="flex-1 text-[15px]">{cat?.name ?? "Other"}</span>
                    <Money paise={c.paise} className="text-[15px]" />
                  </div>
                );
              })}
            </div>
            {s.topItems.length > 0 && (
              <>
                <SectionTitle>Top items from bills</SectionTitle>
                <div className="rounded-[20px] bg-surface-2 px-4 py-1">
                  {s.topItems.map((i) => (
                    <div key={i.name} className="flex min-h-11 items-center justify-between text-[15px]">
                      <span className="truncate">{i.name}</span>
                      <Money paise={i.paise} />
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        ) : (
          <p className="px-1 text-[15px] text-muted">This month has not been closed yet.</p>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button onClick={exportImage} disabled={!s}>
            <ImageIcon size={18} /> Image
          </Button>
          <Button onClick={exportCSV}>
            <Download size={18} /> CSV
          </Button>
        </div>
        <SectionTitle>Transactions</SectionTitle>
        {grouped.map(([day, items]) => (
          <div key={day}>
            {items.map((e) => (
              <ExpenseRow key={e.id} expense={e} />
            ))}
          </div>
        ))}
      </div>
    </Sheet>
  );
}

function Mini({ label, text }: { label: string; text: string }) {
  return (
    <div className="rounded-[18px] bg-surface-2 px-3 py-2.5">
      <div className="text-[12px] text-muted">{label}</div>
      <div className="truncate text-[15px] font-semibold tabular">{text}</div>
    </div>
  );
}
