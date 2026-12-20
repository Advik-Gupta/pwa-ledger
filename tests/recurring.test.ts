import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { addDays, addMonths, todayISO } from "@/lib/dates";
import { db } from "@/lib/db";
import { makeRecurring, runRecurring } from "@/lib/recurring";
import { ME, type Expense } from "@/lib/types";

describe("recurring", () => {
  it("creates every missed occurrence once and advances the due date", async () => {
    const start = addMonths(todayISO(), -3);
    const rent: Expense = {
      id: "rent",
      amountPaise: 1500000,
      title: "Rent",
      categoryId: "rent",
      date: start,
      note: "",
      paidBy: ME,
      splitType: "none",
      splits: [{ personId: ME, sharePaise: 1500000 }],
      createdAt: 1,
      updatedAt: 1,
    };
    await db.expenses.add(rent);
    const rule = await makeRecurring(rent, "monthly");
    expect(await runRecurring()).toBe(3);
    expect(await runRecurring()).toBe(0);
    const copies = await db.expenses.where("recurringId").equals(rule.id).toArray();
    expect(copies).toHaveLength(4);
    const updated = await db.recurring.get(rule.id);
    expect(updated && updated.nextDueDate > todayISO()).toBe(true);
    expect(updated && updated.nextDueDate <= addDays(addMonths(todayISO(), 1), 3)).toBe(true);
  });
});
