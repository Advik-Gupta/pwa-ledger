"use client";

import { useMemo, useState } from "react";
import { useData } from "@/lib/data";
import { db } from "@/lib/db";
import { byCategory, inPeriod, spent } from "@/lib/stats";
import { BudgetBar } from "./BudgetBar";
import { useMonth } from "./MonthSwitcher";
import { Sheet } from "./Sheet";
import { CategoryDot } from "./ui";

function LimitInput({ categoryId, current }: { categoryId: string; current?: number }) {
  const [text, setText] = useState(current ? String(current / 100) : "");
  const commit = async () => {
    const paise = Math.round((Number(text) || 0) * 100);
    const id = `b-${categoryId}`;
    if (paise > 0) await db.budgets.put({ id, categoryId, monthlyLimitPaise: paise });
    else await db.budgets.delete(id);
  };
  return (
    <div className="flex h-11 items-center gap-1 rounded-xl bg-surface px-3">
      <span className="text-muted">₹</span>
      <input
        inputMode="numeric"
        value={text}
        placeholder="No limit"
        onChange={(e) => setText(e.target.value.replace(/[^0-9.]/g, ""))}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        className="w-24 text-right tabular"
      />
    </div>
  );
}

export function BudgetsSheet({ z, onClose }: { z: number; onClose: () => void }) {
  const { budgets, categories, everyday: expenses, settings, categoryById } = useData();
  const { month } = useMonth();
  const monthExpenses = useMemo(() => inPeriod(expenses, month, settings.monthStartDay), [expenses, month, settings.monthStartDay]);
  const total = spent(monthExpenses, categoryById);
  const spentBy = new Map(byCategory(monthExpenses, categoryById).map((c) => [c.categoryId, c.paise]));
  const limitOf = (id: string) => budgets.find((b) => b.categoryId === id)?.monthlyLimitPaise;
  const overall = limitOf("overall");

  return (
    <Sheet z={z} onClose={onClose} full title="Budgets">
      <div className="space-y-4 px-4 pb-8">
        <p className="px-1 text-[14px] text-muted">Set a monthly limit for everything or for a category. You get a quiet heads-up at 80% and 100%.</p>
        <div className="rounded-[20px] bg-surface-2 p-4">
          <div className="flex items-center gap-3">
            <span className="flex-1 text-[16px] font-medium">Overall</span>
            <LimitInput categoryId="overall" current={overall} />
          </div>
          {overall && (
            <div className="mt-3">
              <BudgetBar label="This month" spent={total} limit={overall} compact />
            </div>
          )}
        </div>
        <div className="divide-y divide-line rounded-[20px] bg-surface-2">
          {categories
            .filter((c) => c.kind === "expense")
            .map((c) => {
              const limit = limitOf(c.id);
              return (
                <div key={c.id} className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <CategoryDot color={c.color} emoji={c.emoji} size={32} />
                    <span className="flex-1 text-[15px]">{c.name}</span>
                    <LimitInput categoryId={c.id} current={limit} />
                  </div>
                  {limit && (
                    <div className="mt-2 pl-11">
                      <BudgetBar label="" spent={spentBy.get(c.id) ?? 0} limit={limit} compact />
                    </div>
                  )}
                </div>
              );
            })}
        </div>
      </div>
    </Sheet>
  );
}
