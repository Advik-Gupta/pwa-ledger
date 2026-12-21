"use client";

import { useMemo, useState } from "react";
import { useData } from "@/lib/data";
import { periodKeyFor, periodLabel, todayISO } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { buildSnapshot } from "@/lib/archive";
import type { MonthSnapshot } from "@/lib/types";
import { Sheet } from "./Sheet";
import { Chip, CategoryDot, cx } from "./ui";

export function CompareSheet({ z, onClose }: { z: number; onClose: () => void }) {
  const { archives, expenses, settlements, categories, budgets, settings, categoryById, groups } = useData();
  const current = periodKeyFor(todayISO(), settings.monthStartDay);
  const months = useMemo(() => [current, ...archives.map((a) => a.id).filter((id) => id !== current)], [archives, current]);
  const [a, setA] = useState(months[1] ?? months[0]);
  const [b, setB] = useState(months[0]);

  const snap = (key: string): MonthSnapshot =>
    archives.find((x) => x.id === key)?.snapshot ?? buildSnapshot(key, settings.monthStartDay, expenses, settlements, categories, budgets, new Set(groups.filter((g) => g.separate).map((g) => g.id)));
  const sa = snap(a);
  const sb = snap(b);
  const ids = [...new Set([...sa.categories.map((c) => c.categoryId), ...sb.categories.map((c) => c.categoryId)])];
  const valueOf = (s: MonthSnapshot, id: string) => s.categories.find((c) => c.categoryId === id)?.paise ?? 0;
  const max = Math.max(1, ...ids.flatMap((id) => [valueOf(sa, id), valueOf(sb, id)]));

  const picker = (value: string, set: (v: string) => void) => (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
      {months.map((m) => (
        <Chip key={m} active={value === m} onClick={() => set(m)}>
          {periodLabel(m, true)}
        </Chip>
      ))}
    </div>
  );

  return (
    <Sheet z={z} onClose={onClose} full title="Compare months">
      <div className="space-y-4 px-4 pb-8">
        <div>
          <div className="mb-2 px-1 text-[13px] text-muted">First month</div>
          {picker(a, setA)}
        </div>
        <div>
          <div className="mb-2 px-1 text-[13px] text-muted">Second month</div>
          {picker(b, setB)}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[
            [a, sa, "bg-faint"],
            [b, sb, "bg-accent"],
          ].map(([key, s, dot]) => (
            <div key={key as string} className="rounded-[20px] bg-surface-2 p-4">
              <div className="flex items-center gap-2 text-[13px] text-muted">
                <span className={cx("h-2.5 w-2.5 rounded-full", dot as string)} /> {periodLabel(key as string)}
              </div>
              <div className="mt-1 text-[22px] font-semibold tabular">{formatINR((s as MonthSnapshot).spentPaise)}</div>
              <div className="text-[13px] text-muted">{(s as MonthSnapshot).count} entries</div>
            </div>
          ))}
        </div>
        <div className="space-y-3 rounded-[20px] bg-surface-2 p-4">
          {ids.map((id) => {
            const c = categoryById.get(id);
            const va = valueOf(sa, id);
            const vb = valueOf(sb, id);
            return (
              <div key={id}>
                <div className="mb-1 flex items-center gap-2">
                  <CategoryDot color={c?.color ?? "#ccc"} emoji={c?.emoji ?? "•"} size={24} />
                  <span className="flex-1 text-[14px]">{c?.name ?? "Other"}</span>
                  <span className={cx("text-[13px] tabular", vb > va ? "text-neg" : vb < va ? "text-pos" : "text-muted")}>
                    {vb === va ? "same" : `${vb > va ? "+" : "−"}${formatINR(Math.abs(vb - va))}`}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="h-2 rounded-full bg-faint" style={{ width: `${(va / max) * 100}%`, minWidth: va ? 4 : 0 }} />
                  <div className="h-2 rounded-full bg-accent" style={{ width: `${(vb / max) * 100}%`, minWidth: vb ? 4 : 0 }} />
                </div>
              </div>
            );
          })}
          {ids.length === 0 && <p className="text-center text-[15px] text-muted">Nothing spent in either month.</p>}
        </div>
      </div>
    </Sheet>
  );
}
