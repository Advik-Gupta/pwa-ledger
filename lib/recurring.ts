import { addDays, addMonths, todayISO } from "./dates";
import { db, uid } from "./db";
import type { Expense, ExpenseTemplate, Recurring, RecurringInterval } from "./types";

export function nextDate(date: string, interval: RecurringInterval, anchorDay: number): string {
  return interval === "weekly" ? addDays(date, 7) : addMonths(date, 1, anchorDay);
}

function templateOf(e: Expense): ExpenseTemplate {
  return {
    amountPaise: e.amountPaise,
    title: e.title,
    categoryId: e.categoryId,
    note: e.note,
    paidBy: e.paidBy,
    splitType: e.splitType,
    splits: e.splits,
    splitInput: e.splitInput,
    groupId: e.groupId,
    items: e.items,
    chargesEqual: e.chargesEqual,
  };
}

export async function makeRecurring(expense: Expense, interval: RecurringInterval): Promise<Recurring> {
  const anchorDay = Number(expense.date.slice(8, 10));
  const rule: Recurring = { id: uid(), template: templateOf(expense), interval, anchorDay, nextDueDate: nextDate(expense.date, interval, anchorDay) };
  await db.transaction("rw", db.recurring, db.expenses, async () => {
    await db.recurring.add(rule);
    await db.expenses.update(expense.id, { recurringId: rule.id });
  });
  return rule;
}

export async function runRecurring(): Promise<number> {
  const today = todayISO();
  const due = await db.recurring.where("nextDueDate").belowOrEqual(today).toArray();
  let created = 0;
  await db.transaction("rw", db.recurring, db.expenses, async () => {
    for (const rule of due) {
      let next = rule.nextDueDate;
      while (next <= today) {
        const now = Date.now();
        await db.expenses.add({ ...rule.template, id: uid(), date: next, recurringId: rule.id, createdAt: now, updatedAt: now });
        created += 1;
        next = nextDate(next, rule.interval, rule.anchorDay);
      }
      await db.recurring.update(rule.id, { nextDueDate: next });
    }
  });
  return created;
}
