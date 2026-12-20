"use client";

import { useMemo } from "react";
import { useData } from "@/lib/data";
import { formatINR } from "@/lib/money";
import { byCategory } from "@/lib/stats";
import type { Expense } from "@/lib/types";
import { openOverlay } from "@/lib/ui";
import { BudgetBar } from "./BudgetBar";
import { Card } from "./ui";

export function HomeExtras({ monthExpenses, total }: { month: string; monthExpenses: Expense[]; total: number }) {
  const { budgets, categoryById } = useData();
  const overall = budgets.find((b) => b.categoryId === "overall");
  const perCategory = useMemo(() => {
    const spentBy = new Map(byCategory(monthExpenses, categoryById).map((c) => [c.categoryId, c.paise]));
    return budgets
      .filter((b) => b.categoryId !== "overall")
      .map((b) => ({ budget: b, spent: spentBy.get(b.categoryId) ?? 0 }))
      .filter((x) => x.spent >= x.budget.monthlyLimitPaise * 0.8)
      .sort((a, b) => b.spent / b.budget.monthlyLimitPaise - a.spent / a.budget.monthlyLimitPaise);
  }, [budgets, monthExpenses, categoryById]);

  if (!overall && perCategory.length === 0) return null;

  return (
    <Card className="mt-3 space-y-3" onClick={() => openOverlay({ kind: "budgets" })}>
      {overall && <BudgetBar label="Monthly budget" spent={total} limit={overall.monthlyLimitPaise} />}
      {perCategory.slice(0, 2).map(({ budget, spent }) => {
        const c = categoryById.get(budget.categoryId);
        return <BudgetBar key={budget.id} label={`${c?.emoji ?? ""} ${c?.name ?? "Category"}`} spent={spent} limit={budget.monthlyLimitPaise} compact />;
      })}
      {overall && total < overall.monthlyLimitPaise && (
        <div className="text-[13px] text-muted tabular">{formatINR(overall.monthlyLimitPaise - total)} left this month</div>
      )}
    </Card>
  );
}
