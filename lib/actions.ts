import { db, pickColor, uid, updateSettings } from "./db";
import { todayISO } from "./dates";
import { formatINR } from "./money";
import { toast } from "./toast";
import type { Expense, Person, Settlement } from "./types";

export async function saveExpense(expense: Expense, previous?: Expense): Promise<void> {
  await db.expenses.put(expense);
  await updateSettings({ lastCategoryId: expense.categoryId, lastSplitType: expense.splitType });
  const label = `${previous ? "Updated" : "Saved"} ${formatINR(expense.amountPaise)}${expense.title ? ` · ${expense.title}` : ""}`;
  toast(label, async () => {
    if (previous) await db.expenses.put(previous);
    else await db.expenses.delete(expense.id);
  });
}

export async function deleteExpense(expense: Expense): Promise<void> {
  const image = expense.receiptImageId ? await db.images.get(expense.receiptImageId) : undefined;
  await db.transaction("rw", db.expenses, db.images, async () => {
    await db.expenses.delete(expense.id);
    if (expense.receiptImageId) await db.images.delete(expense.receiptImageId);
  });
  toast(`Deleted ${expense.title || formatINR(expense.amountPaise)}`, async () => {
    await db.transaction("rw", db.expenses, db.images, async () => {
      await db.expenses.put(expense);
      if (image) await db.images.put(image);
    });
  });
}

export async function duplicateExpense(expense: Expense): Promise<Expense> {
  const now = Date.now();
  const copy: Expense = { ...expense, id: uid(), date: todayISO(), createdAt: now, updatedAt: now, receiptImageId: undefined, recurringId: undefined };
  await db.expenses.add(copy);
  toast(`Added again: ${expense.title || formatINR(expense.amountPaise)}`, () => db.expenses.delete(copy.id));
  return copy;
}

export async function createPerson(name: string, extra: Partial<Person> = {}): Promise<Person> {
  const count = await db.people.count();
  const person: Person = { id: uid(), name: name.trim(), color: pickColor(count), createdAt: Date.now(), archived: false, ...extra };
  await db.people.add(person);
  return person;
}

export async function recordSettlements(inputs: Omit<Settlement, "id" | "date" | "createdAt">[], label: string): Promise<void> {
  const now = Date.now();
  const list: Settlement[] = inputs.map((input, i) => ({ ...input, id: uid(), date: todayISO(), createdAt: now + i }));
  await db.settlements.bulkAdd(list);
  toast(label, () => db.settlements.bulkDelete(list.map((s) => s.id)));
}

export async function deleteSettlement(settlement: Settlement): Promise<void> {
  await db.settlements.delete(settlement.id);
  toast("Payment removed", () => db.settlements.put(settlement));
}
