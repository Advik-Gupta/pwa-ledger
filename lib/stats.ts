import { periodDays, periodRange } from "./dates";
import { myShare } from "./ledger";
import type { Category, Expense } from "./types";

export function inPeriod(expenses: Expense[], key: string, startDay: number): Expense[] {
  const { start, end } = periodRange(key, startDay);
  return expenses.filter((e) => e.date >= start && e.date <= end);
}

export function isIncome(e: Expense, categoryById: Map<string, Category>): boolean {
  return categoryById.get(e.categoryId)?.kind === "income";
}

export function spent(expenses: Expense[], categoryById: Map<string, Category>): number {
  return expenses.reduce((sum, e) => (isIncome(e, categoryById) ? sum : sum + myShare(e)), 0);
}

export function income(expenses: Expense[], categoryById: Map<string, Category>): number {
  return expenses.reduce((sum, e) => (isIncome(e, categoryById) ? sum + myShare(e) : sum), 0);
}

export function dailySeries(expenses: Expense[], days: string[], categoryById: Map<string, Category>): number[] {
  const index = new Map(days.map((d, i) => [d, i]));
  const series = days.map(() => 0);
  for (const e of expenses) {
    const i = index.get(e.date);
    if (i !== undefined && !isIncome(e, categoryById)) series[i] += myShare(e);
  }
  return series;
}

export function byCategory(expenses: Expense[], categoryById: Map<string, Category>): { categoryId: string; paise: number }[] {
  const map = new Map<string, number>();
  for (const e of expenses) {
    if (isIncome(e, categoryById)) continue;
    const share = myShare(e);
    if (share !== 0) map.set(e.categoryId, (map.get(e.categoryId) ?? 0) + share);
  }
  return [...map].map(([categoryId, paise]) => ({ categoryId, paise })).sort((a, b) => b.paise - a.paise);
}

export function spentUntilDay(expenses: Expense[], key: string, startDay: number, dayIndex: number, categoryById: Map<string, Category>): number {
  const days = periodDays(key, startDay);
  const limit = days[Math.min(dayIndex, days.length - 1)];
  return spent(inPeriod(expenses, key, startDay).filter((e) => e.date <= limit), categoryById);
}

export function groupByDay(expenses: Expense[]): [string, Expense[]][] {
  const map = new Map<string, Expense[]>();
  const sorted = [...expenses].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  for (const e of sorted) {
    const list = map.get(e.date) ?? [];
    list.push(e);
    map.set(e.date, list);
  }
  return [...map];
}

export function weekdayTotals(expenses: Expense[], categoryById: Map<string, Category>): number[] {
  const totals = [0, 0, 0, 0, 0, 0, 0];
  for (const e of expenses) {
    if (isIncome(e, categoryById)) continue;
    const [y, m, d] = e.date.split("-").map(Number);
    totals[(new Date(y, m - 1, d).getDay() + 6) % 7] += myShare(e);
  }
  return totals;
}

export function topTitles(expenses: Expense[], categoryById: Map<string, Category>, limit = 5): { title: string; paise: number; count: number }[] {
  const map = new Map<string, { title: string; paise: number; count: number }>();
  for (const e of expenses) {
    if (isIncome(e, categoryById)) continue;
    const title = e.title.trim() || categoryById.get(e.categoryId)?.name || "Other";
    const k = title.toLowerCase();
    const cur = map.get(k) ?? { title, paise: 0, count: 0 };
    cur.paise += myShare(e);
    cur.count += 1;
    map.set(k, cur);
  }
  return [...map.values()].sort((a, b) => b.paise - a.paise).slice(0, limit);
}

export function topItems(expenses: Expense[], limit = 5): { name: string; paise: number }[] {
  const map = new Map<string, { name: string; paise: number }>();
  for (const e of expenses) {
    for (const item of e.items ?? []) {
      const k = item.name.trim().toLowerCase();
      if (!k) continue;
      const cur = map.get(k) ?? { name: item.name.trim(), paise: 0 };
      cur.paise += item.pricePaise;
      map.set(k, cur);
    }
  }
  return [...map.values()].sort((a, b) => b.paise - a.paise).slice(0, limit);
}
