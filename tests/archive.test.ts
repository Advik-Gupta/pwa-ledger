import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { autoClose } from "@/lib/archive";
import { addMonths, periodKeyFor, periodRange, shiftPeriod, todayISO } from "@/lib/dates";
import { db, defaultSettings, SEED_CATEGORIES } from "@/lib/db";
import { exportBackup, importBackup, readBackup, wipeEverything } from "@/lib/backup";
import { personBalances } from "@/lib/ledger";
import { inPeriod, spent } from "@/lib/stats";
import { ME, type Expense } from "@/lib/types";

const lastMonth = shiftPeriod(periodKeyFor(todayISO(), 1), -1);
const lastStart = periodRange(lastMonth, 1).start;

function expense(id: string, amount: number, date: string, withRahul = false): Expense {
  return {
    id,
    amountPaise: amount,
    title: id,
    categoryId: "food",
    date,
    note: "",
    paidBy: ME,
    splitType: withRahul ? "equal" : "none",
    splits: withRahul ? [{ personId: ME, sharePaise: amount / 2 }, { personId: "rahul", sharePaise: amount / 2 }] : [{ personId: ME, sharePaise: amount }],
    createdAt: 1,
    updatedAt: 1,
  };
}

beforeEach(async () => {
  await db.delete();
  await db.open();
  await db.settings.put(defaultSettings());
  await db.categories.bulkPut(SEED_CATEGORIES);
  await db.people.put({ id: "rahul", name: "Rahul", color: "#ccc", createdAt: 1, archived: false });
  await db.expenses.bulkAdd([expense("a", 10000, lastStart), expense("b", 60000, lastStart, true), expense("c", 5000, todayISO())]);
  await db.settlements.add({ id: "s", fromId: "rahul", toId: ME, amountPaise: 10000, date: lastStart, note: "", kind: "settle", createdAt: 2 });
});

describe("month close", () => {
  it("archives past months silently and never touches balances", async () => {
    const before = personBalances(await db.expenses.toArray(), await db.settlements.toArray());
    await autoClose();
    const archive = await db.monthArchives.get(lastMonth);
    expect(archive?.seen).toBe(false);
    expect(archive?.snapshot.spentPaise).toBe(40000);
    expect(archive?.snapshot.paidForOthersPaise).toBe(30000);
    expect(archive?.snapshot.netOwedStartPaise).toBe(0);
    expect(archive?.snapshot.netOwedEndPaise).toBe(20000);
    expect(archive?.snapshot.count).toBe(2);
    const after = personBalances(await db.expenses.toArray(), await db.settlements.toArray());
    expect(after).toEqual(before);
    expect(await db.expenses.count()).toBe(3);
    const categories = new Map(SEED_CATEGORIES.map((c) => [c.id, c]));
    const current = inPeriod(await db.expenses.toArray(), periodKeyFor(todayISO(), 1), 1);
    expect(spent(current, categories)).toBe(5000);
    expect(await db.monthArchives.get(periodKeyFor(todayISO(), 1))).toBeUndefined();
    expect(addMonths(lastStart, 1) > lastStart).toBe(true);
  });
});

describe("backup", () => {
  it("restores everything including images after a wipe", async () => {
    await db.images.add({ id: "img", blob: new Blob([new Uint8Array([1, 2, 3, 250])], { type: "image/jpeg" }), createdAt: 1 });
    await db.paymentIds.add({ id: "p", label: "GPay", upiId: "me@okaxis", bankLabel: "", qrImageBlob: new Blob([new Uint8Array([9, 8, 7])], { type: "image/png" }), isDefault: true, sortOrder: 0 });
    const { blob } = await exportBackup();
    const counts = { expenses: await db.expenses.count(), settlements: await db.settlements.count(), people: await db.people.count() };
    await wipeEverything().catch(() => db.delete());
    await db.open();
    await importBackup(await readBackup(blob), "replace");
    expect({ expenses: await db.expenses.count(), settlements: await db.settlements.count(), people: await db.people.count() }).toEqual(counts);
    const img = await db.images.get("img");
    expect(new Uint8Array(await img!.blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3, 250]));
    const qr = await db.paymentIds.get("p");
    expect(new Uint8Array(await qr!.qrImageBlob!.arrayBuffer())).toEqual(new Uint8Array([9, 8, 7]));
    expect((await db.settings.get("app"))?.lastBackupAt).toBeGreaterThan(0);
  });
});
