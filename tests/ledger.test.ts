import { describe, expect, it } from "vitest";
import { groupNets, myShare, personBalances, simplifyDebts } from "@/lib/ledger";
import { buildSplits } from "@/lib/splits";
import { ME, type Expense, type Settlement, type SplitType } from "@/lib/types";

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

const ids = [ME, "a", "b", "c", "d"];

function naive(expenses: Expense[], settlements: Settlement[]) {
  const owes: Record<string, Record<string, number>> = {};
  const bump = (debtor: string, creditor: string, v: number) => {
    owes[debtor] ??= {};
    owes[debtor][creditor] = (owes[debtor][creditor] ?? 0) + v;
  };
  for (const e of expenses) for (const s of e.splits) if (s.personId !== e.paidBy) bump(s.personId, e.paidBy, s.sharePaise);
  for (const s of settlements) bump(s.toId, s.fromId, s.amountPaise);
  const result = new Map<string, number>();
  for (const p of ids.slice(1)) {
    const v = (owes[p]?.[ME] ?? 0) - (owes[ME]?.[p] ?? 0);
    if (v !== 0) result.set(p, v);
  }
  return result;
}

function clean(m: Map<string, number>) {
  return new Map([...m].filter(([, v]) => v !== 0));
}

function makeExpense(r: () => number, n: number): Expense {
  const types: SplitType[] = ["none", "equal", "shares", "percent", "exact"];
  const type = types[Math.floor(r() * types.length)];
  const amount = 1 + Math.floor(r() * 500000);
  const participants = ids.filter(() => r() > 0.4);
  if (participants.length === 0) participants.push(ME);
  const input: Record<string, number> = {};
  if (type === "shares") participants.forEach((p) => (input[p] = 1 + Math.floor(r() * 3)));
  if (type === "percent") {
    const base = Math.floor(100 / participants.length);
    participants.forEach((p, i) => (input[p] = i === 0 ? 100 - base * (participants.length - 1) : base));
  }
  if (type === "exact") {
    const parts = buildSplits("equal", amount, participants).splits;
    parts.forEach((s) => (input[s.personId] = s.sharePaise));
  }
  const { splits } = buildSplits(type, amount, participants, input);
  return {
    id: `e${n}`,
    amountPaise: amount,
    title: "x",
    categoryId: "food",
    date: "2026-10-01",
    note: "",
    paidBy: type === "none" ? ME : ids[Math.floor(r() * ids.length)],
    splitType: type,
    splits,
    createdAt: n,
    updatedAt: n,
  };
}

describe("ledger", () => {
  it("matches a from-scratch recomputation after random edits, deletes and settlements", () => {
    const r = rng(42);
    let expenses: Expense[] = [];
    let settlements: Settlement[] = [];
    for (let step = 0; step < 2000; step++) {
      const op = r();
      if (op < 0.5) expenses.push(makeExpense(r, step));
      else if (op < 0.65 && expenses.length > 0) {
        const i = Math.floor(r() * expenses.length);
        expenses[i] = { ...makeExpense(r, step), id: expenses[i].id };
      } else if (op < 0.75 && expenses.length > 0) {
        expenses = expenses.filter((_, i) => i !== Math.floor(r() * expenses.length));
      } else if (op < 0.9) {
        const other = ids[1 + Math.floor(r() * 4)];
        const [fromId, toId] = r() > 0.5 ? [ME, other] : [other, ME];
        settlements.push({ id: `s${step}`, fromId, toId, amountPaise: 1 + Math.floor(r() * 10000), date: "2026-10-02", note: "", kind: "settle", createdAt: step });
      } else if (settlements.length > 0) {
        settlements = settlements.filter((_, i) => i !== Math.floor(r() * settlements.length));
      }
      if (step % 50 === 0) {
        for (const e of expenses) expect(e.splits.reduce((s, x) => s + x.sharePaise, 0)).toBe(e.amountPaise);
        expect(clean(personBalances(expenses, settlements))).toEqual(naive(expenses, settlements));
      }
    }
  });

  it("settling up zeroes the balance", () => {
    const e = makeExpense(rng(7), 1);
    const exp: Expense = { ...e, paidBy: ME, splits: [{ personId: ME, sharePaise: 500 }, { personId: "a", sharePaise: 500 }], amountPaise: 1000 };
    const before = personBalances([exp], []);
    expect(before.get("a")).toBe(500);
    const after = personBalances([exp], [{ id: "s", fromId: "a", toId: ME, amountPaise: 500, date: "2026-10-01", note: "", kind: "settle", createdAt: 1 }]);
    expect(after.get("a")).toBe(0);
    expect(myShare(exp)).toBe(500);
  });

  it("records a loan as money owed to me", () => {
    const b = personBalances([], [{ id: "l", fromId: ME, toId: "b", amountPaise: 20000, date: "2026-10-01", note: "", kind: "loan", createdAt: 1 }]);
    expect(b.get("b")).toBe(20000);
  });
});

describe("simplify debts", () => {
  it("settles every net with at most n-1 transfers", () => {
    const r = rng(9);
    for (let t = 0; t < 200; t++) {
      const expenses = Array.from({ length: 15 }, (_, i) => makeExpense(r, i));
      const nets = groupNets(expenses, []);
      expect([...nets.values()].reduce((a, b) => a + b, 0)).toBe(0);
      const transfers = simplifyDebts(nets);
      const nonZero = [...nets.values()].filter((v) => v !== 0).length;
      expect(transfers.length).toBeLessThanOrEqual(Math.max(0, nonZero - 1));
      const check = new Map(nets);
      for (const tr of transfers) {
        check.set(tr.fromId, (check.get(tr.fromId) ?? 0) + tr.amountPaise);
        check.set(tr.toId, (check.get(tr.toId) ?? 0) - tr.amountPaise);
      }
      for (const v of check.values()) expect(v).toBe(0);
    }
  });

  it("collapses a chain into one transfer", () => {
    const nets = new Map([["a", -100], ["b", 0], ["c", 100]]);
    expect(simplifyDebts(nets)).toEqual([{ fromId: "a", toId: "c", amountPaise: 100 }]);
  });
});
