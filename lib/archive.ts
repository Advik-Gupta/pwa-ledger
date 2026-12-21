import { addDays, parseISO, periodDays, periodKeyFor, periodRange, shiftPeriod, todayISO } from "./dates";
import { db, getSettings } from "./db";
import { myShare, paidForOthers, personBalances } from "./ledger";
import { byCategory, dailySeries, inPeriod, isIncome, spent, income, topItems, topTitles } from "./stats";
import type { Budget, Category, Expense, MonthArchive, MonthSnapshot, Settlement } from "./types";

function netOwed(expenses: Expense[], settlements: Settlement[]): number {
  let sum = 0;
  for (const v of personBalances(expenses, settlements).values()) sum += v;
  return sum;
}

export function buildSnapshot(
  key: string,
  startDay: number,
  expenses: Expense[],
  settlements: Settlement[],
  categories: Category[],
  budgets: Budget[],
  separateGroups: Set<string> = new Set(),
): MonthSnapshot {
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const { start, end } = periodRange(key, startDay);
  const spending = separateGroups.size ? expenses.filter((e) => !e.groupId || !separateGroups.has(e.groupId)) : expenses;
  const list = inPeriod(spending, key, startDay);
  const days = periodDays(key, startDay);
  const daily = dailySeries(list, days, categoryById);
  const categoryTotals = byCategory(list, categoryById);
  const spentPaise = spent(list, categoryById);
  const outgoing = list.filter((e) => !isIncome(e, categoryById) && myShare(e) > 0);
  const biggest = [...outgoing].sort((a, b) => myShare(b) - myShare(a))[0];
  const busiestIndex = daily.indexOf(Math.max(...daily));
  const spentBy = new Map(categoryTotals.map((c) => [c.categoryId, c.paise]));
  const before = (d: string) => d < start;
  const upTo = (d: string) => d <= end;
  return {
    periodStart: start,
    periodEnd: end,
    spentPaise,
    incomePaise: income(list, categoryById),
    previousSpentPaise: spent(inPeriod(spending, shiftPeriod(key, -1), startDay), categoryById),
    count: list.length,
    categories: categoryTotals,
    topTitles: topTitles(list, categoryById, 5),
    topItems: topItems(list, 5),
    daily,
    biggest: biggest ? { title: biggest.title || categoryById.get(biggest.categoryId)?.name || "Expense", paise: myShare(biggest), date: biggest.date } : null,
    busiestDay: daily[busiestIndex] > 0 ? { date: days[busiestIndex], paise: daily[busiestIndex] } : null,
    budgets: budgets.map((b) => ({ categoryId: b.categoryId, limitPaise: b.monthlyLimitPaise, spentPaise: b.categoryId === "overall" ? spentPaise : (spentBy.get(b.categoryId) ?? 0) })),
    paidForOthersPaise: list.reduce((s, e) => s + paidForOthers(e), 0),
    netOwedStartPaise: netOwed(
      expenses.filter((e) => before(e.date)),
      settlements.filter((s) => before(s.date)),
    ),
    netOwedEndPaise: netOwed(
      expenses.filter((e) => upTo(e.date)),
      settlements.filter((s) => upTo(s.date)),
    ),
    settledPaise: settlements.filter((s) => s.date >= start && s.date <= end && s.kind === "settle").reduce((a, s) => a + s.amountPaise, 0),
  };
}

function endOfPeriodMs(end: string): number {
  return parseISO(addDays(end, 1)).getTime();
}

export async function closeMonth(key: string, seen: boolean): Promise<MonthArchive> {
  const [settings, expenses, settlements, categories, budgets, existing, groups] = await Promise.all([
    getSettings(),
    db.expenses.toArray(),
    db.settlements.toArray(),
    db.categories.toArray(),
    db.budgets.toArray(),
    db.monthArchives.get(key),
    db.groups.toArray(),
  ]);
  const archive: MonthArchive = {
    id: key,
    closedAt: Date.now(),
    seen: existing?.seen || seen,
    snapshot: buildSnapshot(key, settings.monthStartDay, expenses, settlements, categories, budgets, new Set(groups.filter((g) => g.separate).map((g) => g.id))),
  };
  await db.monthArchives.put(archive);
  return archive;
}

export async function autoClose(): Promise<void> {
  const settings = await getSettings();
  const current = periodKeyFor(todayISO(), settings.monthStartDay);
  const first = await db.expenses.orderBy("date").first();
  if (!first) return;
  const earliest = periodKeyFor(first.date, settings.monthStartDay);
  for (let key = earliest; key < current; key = shiftPeriod(key, 1)) {
    const existing = await db.monthArchives.get(key);
    const { end } = periodRange(key, settings.monthStartDay);
    if (!existing || existing.closedAt < endOfPeriodMs(end)) await closeMonth(key, false);
  }
}

export function isLastDayOfPeriod(startDay: number): boolean {
  const today = todayISO();
  return periodKeyFor(addDays(today, 1), startDay) !== periodKeyFor(today, startDay);
}
