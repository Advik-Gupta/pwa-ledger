import { describe, expect, it } from "vitest";
import { groupNets, personBalances, simplifyDebts, type Transfer } from "@/lib/ledger";
import { allocatePayment, balanceParts, breakdown, EXACT_LIMIT, pairwiseDebts, settleKey, settlePlan, simplifiedGroups, totalsOf } from "@/lib/settle";
import { buildSplits } from "@/lib/splits";
import { ME, type Expense, type Person, type Settlement, type SplitType } from "@/lib/types";

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

let n = 0;

function expense(paidBy: string, amountPaise: number, people: string[], groupId = "trip", type: SplitType = "equal", input?: Record<string, number>): Expense {
  n += 1;
  const { splits } = buildSplits(type, amountPaise, people, input, paidBy);
  return { id: `e${n}`, amountPaise, title: "x", categoryId: "food", date: "2026-12-01", note: "", paidBy, splitType: type, splits, groupId, createdAt: n, updatedAt: n };
}

function settlement(fromId: string, toId: string, amountPaise: number, groupId?: string): Settlement {
  n += 1;
  return { id: `s${n}`, fromId, toId, amountPaise, date: "2026-12-02", note: "", kind: "settle", groupId, createdAt: n };
}

function apply(nets: Map<string, number>, plan: Transfer[]): Map<string, number> {
  const out = new Map(nets);
  for (const t of plan) {
    out.set(t.fromId, (out.get(t.fromId) ?? 0) + t.amountPaise);
    out.set(t.toId, (out.get(t.toId) ?? 0) - t.amountPaise);
  }
  return out;
}

function allZero(m: Map<string, number>): boolean {
  return [...m.values()].every((v) => v === 0);
}

function maxZeroParts(values: number[]): number {
  if (values.length === 0) return 0;
  const [first, ...rest] = values;
  let best = 0;
  const m = rest.length;
  for (let mask = 0; mask < 1 << m; mask++) {
    let sum = first;
    const left: number[] = [];
    for (let i = 0; i < m; i++) {
      if (mask & (1 << i)) sum += rest[i];
      else left.push(rest[i]);
    }
    if (sum === 0) best = Math.max(best, 1 + maxZeroParts(left));
  }
  return best;
}

function bruteMin(nets: Map<string, number>): number {
  const values = [...nets.values()].filter((v) => v !== 0);
  return values.length - maxZeroParts(values);
}

function randomNets(r: () => number, size: number, scale: number): Map<string, number> {
  const values = Array.from({ length: size - 1 }, () => Math.round((r() * 2 - 1) * scale));
  values.push(-values.reduce((a, b) => a + b, 0));
  return new Map(values.map((v, i) => [`p${i}`, v]));
}

describe("settle plan", () => {
  it("handles the trip example: A paid 900, B 300, C 100, split three ways", () => {
    const trip = [expense("A", 90000, ["A", "B", "C"]), expense("B", 30000, ["A", "B", "C"]), expense("C", 10000, ["A", "B", "C"])];
    const nets = groupNets(trip, []);
    expect(nets.get("A")! + nets.get("B")! + nets.get("C")!).toBe(0);
    expect(nets.get("A")).toBeGreaterThanOrEqual(46666);
    expect(nets.get("A")).toBeLessThanOrEqual(46667);
    const plan = settlePlan(nets);
    expect(plan).toHaveLength(2);
    expect(plan.every((t) => t.toId === "A")).toBe(true);
    const fromC = plan.find((t) => t.fromId === "C")!.amountPaise;
    const fromB = plan.find((t) => t.fromId === "B")!.amountPaise;
    expect(Math.abs(fromC - 33333)).toBeLessThanOrEqual(1);
    expect(Math.abs(fromB - 13333)).toBeLessThanOrEqual(1);
    expect(allZero(apply(nets, plan))).toBe(true);
    expect(pairwiseDebts(trip, [])).toHaveLength(3);
  });

  it("asks for nothing when everyone paid the same", () => {
    const trip = [expense("A", 50000, ["A", "B", "C"]), expense("B", 50000, ["A", "B", "C"]), expense("C", 50000, ["A", "B", "C"])];
    expect(settlePlan(groupNets(trip, []))).toEqual([]);
  });

  it("lets the payer keep the odd paise so nobody owes a paisa", () => {
    expect(buildSplits("equal", 50000, ["A", "B", "C"], {}, "C").splits).toEqual([
      { personId: "A", sharePaise: 16666 },
      { personId: "B", sharePaise: 16666 },
      { personId: "C", sharePaise: 16668 },
    ]);
    expect(buildSplits("shares", 1000, ["A", "B", "C"], { A: 1, B: 1, C: 1 }, "B").splits.map((s) => s.sharePaise)).toEqual([333, 334, 333]);
    expect(buildSplits("equal", 1000, ["A", "B"], {}, "Z").splits.map((s) => s.sharePaise)).toEqual([500, 500]);
    const r = rng(17);
    for (let k = 0; k < 500; k++) {
      const people = ["A", "B", "C", "D", "E", "F", "G"].slice(0, 2 + Math.floor(r() * 6));
      const amount = 1 + Math.floor(r() * 1000000);
      const payer = people[Math.floor(r() * people.length)];
      const { splits } = buildSplits("equal", amount, people, {}, payer);
      expect(splits.reduce((s, x) => s + x.sharePaise, 0)).toBe(amount);
      const others = splits.filter((s) => s.personId !== payer).map((s) => s.sharePaise);
      expect(Math.max(...others) - Math.min(...others)).toBeLessThanOrEqual(1);
      expect(splits.find((s) => s.personId === payer)!.sharePaise).toBeGreaterThanOrEqual(Math.max(...others));
    }
  });

  it("has everyone pay the one person who paid for it all", () => {
    const people = ["A", "B", "C", "D", "E"];
    const plan = settlePlan(groupNets([expense("A", 100000, people)], []));
    expect(plan).toHaveLength(4);
    expect(plan.every((t) => t.toId === "A" && t.amountPaise === 20000)).toBe(true);
  });

  it("keeps independent pairs apart", () => {
    const nets = new Map([["A", 10000], ["B", -10000], ["C", 5000], ["D", -5000]]);
    const plan = settlePlan(nets);
    expect(plan).toEqual(expect.arrayContaining([{ fromId: "B", toId: "A", amountPaise: 10000 }, { fromId: "D", toId: "C", amountPaise: 5000 }]));
    expect(plan).toHaveLength(2);
  });

  it("finds fewer payments than the largest-first method when debts cancel in pairs", () => {
    const nets = new Map([["A", 900], ["B", -900], ["C", 1000], ["D", -600], ["E", -600], ["F", 1000], ["G", -800]]);
    expect(simplifyDebts(nets)).toHaveLength(6);
    const plan = settlePlan(nets);
    expect(plan).toHaveLength(5);
    expect(plan).toContainEqual({ fromId: "B", toId: "A", amountPaise: 900 });
    expect(allZero(apply(nets, plan))).toBe(true);
  });

  it("uses the fewest possible payments in thousands of random groups", () => {
    const r = rng(7);
    let beatGreedy = 0;
    for (let k = 0; k < 3000; k++) {
      const size = 2 + Math.floor(r() * 7);
      const nets = randomNets(r, size, k % 3 === 0 ? 20 : 500000);
      const plan = settlePlan(nets);
      expect(allZero(apply(nets, plan))).toBe(true);
      expect(plan.length).toBe(bruteMin(nets));
      const greedy = simplifyDebts(nets).length;
      expect(plan.length).toBeLessThanOrEqual(greedy);
      if (plan.length < greedy) beatGreedy += 1;
      const senders = new Set(plan.map((t) => t.fromId));
      for (const t of plan) {
        expect(t.amountPaise).toBeGreaterThan(0);
        expect(Number.isInteger(t.amountPaise)).toBe(true);
        expect(t.fromId).not.toBe(t.toId);
        expect(nets.get(t.fromId)).toBeLessThan(0);
        expect(nets.get(t.toId)).toBeGreaterThan(0);
        expect(senders.has(t.toId)).toBe(false);
      }
    }
    expect(beatGreedy).toBeGreaterThan(0);
  });

  it("gives the same plan whatever order the balances arrive in", () => {
    const r = rng(11);
    for (let k = 0; k < 300; k++) {
      const nets = randomNets(r, 2 + Math.floor(r() * 9), 100000);
      const shuffled = new Map([...nets].sort(() => r() - 0.5));
      expect(settlePlan(shuffled)).toEqual(settlePlan(nets));
    }
  });

  it("gives every phone the same plan even though their local ids differ", () => {
    const r = rng(3);
    for (let k = 0; k < 200; k++) {
      const nets = randomNets(r, 3 + Math.floor(r() * 6), 300000);
      const users = [...nets.keys()];
      const onA = new Map([...nets].map(([u, v]) => [u === users[0] ? ME : `local-${u}`, v]));
      const onB = new Map([...nets].map(([u, v]) => [u === users[1] ? ME : `other-${u}`, v]));
      const keyA = (id: string) => (id === ME ? users[0] : id.replace("local-", ""));
      const keyB = (id: string) => (id === ME ? users[1] : id.replace("other-", ""));
      const planA = settlePlan(onA, keyA).map((t) => ({ ...t, fromId: keyA(t.fromId), toId: keyA(t.toId) }));
      const planB = settlePlan(onB, keyB).map((t) => ({ ...t, fromId: keyB(t.fromId), toId: keyB(t.toId) }));
      expect(planA).toEqual(planB);
    }
  });

  it("still settles big groups past the exact limit", () => {
    const r = rng(5);
    const nets = randomNets(r, EXACT_LIMIT + 6, 400000);
    const plan = settlePlan(nets);
    expect(allZero(apply(nets, plan))).toBe(true);
    expect(plan.length).toBeLessThan(nets.size);
  });

  it("runs the exact search at the limit quickly", () => {
    const r = rng(9);
    const nets = randomNets(r, EXACT_LIMIT, 400000);
    const start = performance.now();
    const plan = settlePlan(nets);
    expect(performance.now() - start).toBeLessThan(1500);
    expect(allZero(apply(nets, plan))).toBe(true);
  });
});

describe("whole trips", () => {
  const members = [ME, "a", "b", "c", "d"];

  function randomTrip(r: () => number, count: number) {
    const expenses: Expense[] = [];
    const settlements: Settlement[] = [];
    for (let i = 0; i < count; i++) {
      if (r() < 0.15) {
        const from = members[Math.floor(r() * members.length)];
        const to = members[Math.floor(r() * members.length)];
        if (from !== to) settlements.push(settlement(from, to, 1 + Math.floor(r() * 300000), "trip"));
        continue;
      }
      const people = members.filter(() => r() > 0.3);
      if (people.length === 0) people.push(members[Math.floor(r() * members.length)]);
      const types: SplitType[] = ["equal", "shares", "percent", "exact"];
      const type = types[Math.floor(r() * types.length)];
      const amount = 1 + Math.floor(r() * 800000);
      const input: Record<string, number> = {};
      if (type === "shares") people.forEach((p) => (input[p] = 1 + Math.floor(r() * 4)));
      if (type === "percent") {
        const base = Math.floor(100 / people.length);
        people.forEach((p, j) => (input[p] = j === 0 ? 100 - base * (people.length - 1) : base));
      }
      if (type === "exact") buildSplits("equal", amount, people).splits.forEach((s) => (input[s.personId] = s.sharePaise));
      expenses.push(expense(members[Math.floor(r() * members.length)], amount, people, "trip", type, input));
    }
    return { expenses, settlements };
  }

  it("settles every random trip to exactly zero once the plan is paid", () => {
    const r = rng(21);
    for (let k = 0; k < 400; k++) {
      const { expenses, settlements } = randomTrip(r, 1 + Math.floor(r() * 25));
      const nets = groupNets(expenses, settlements);
      const plan = settlePlan(nets);
      const paid = [...settlements, ...plan.map((t) => settlement(t.fromId, t.toId, t.amountPaise, "trip"))];
      expect(allZero(groupNets(expenses, paid))).toBe(true);
      expect(settlePlan(groupNets(expenses, paid))).toEqual([]);
      expect(plan.length).toBeLessThanOrEqual(Math.max(0, pairwiseDebts(expenses, settlements).length));
    }
  });

  it("explains each person's number: paid minus share plus payments", () => {
    const r = rng(33);
    for (let k = 0; k < 200; k++) {
      const { expenses, settlements } = randomTrip(r, 15);
      const rows = breakdown(expenses, settlements, members);
      const nets = groupNets(expenses, settlements);
      for (const row of rows) expect(row.net).toBe(nets.get(row.id) ?? 0);
      expect(rows.reduce((s, x) => s + x.paid, 0)).toBe(expenses.reduce((s, e) => s + e.amountPaise, 0));
      expect(rows.reduce((s, x) => s + x.share, 0)).toBe(expenses.reduce((s, e) => s + e.amountPaise, 0));
      expect(rows.reduce((s, x) => s + x.net, 0)).toBe(0);
    }
  });

  it("changes who I settle with but never what I am owed in total", () => {
    const r = rng(44);
    for (let k = 0; k < 300; k++) {
      const trip = randomTrip(r, 20);
      const outside = [expense(ME, 120000, [ME, "a"], undefined), expense("b", 9000, [ME, "b"], undefined)];
      const expenses = [...trip.expenses, ...outside];
      const pairwise = personBalances(expenses, trip.settlements);
      const parts = balanceParts(expenses, trip.settlements, new Set(["trip"]));
      const simplified = totalsOf(parts);
      const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
      expect(sum(simplified)).toBe(sum(pairwise));
      const off = totalsOf(balanceParts(expenses, trip.settlements, new Set()));
      expect(off).toEqual(new Map([...pairwise].filter(([, v]) => v !== 0)));
    }
  });

  it("shows the trip example from my side: C pays me directly and B pays me less", () => {
    const trip = [expense(ME, 90000, [ME, "b", "c"]), expense("b", 30000, [ME, "b", "c"]), expense("c", 10000, [ME, "b", "c"])];
    const pairwise = personBalances(trip, []);
    expect(pairwise.get("b")).toBe(20000);
    expect(Math.abs(pairwise.get("c")! - 26667)).toBeLessThanOrEqual(1);
    const simplified = totalsOf(balanceParts(trip, [], new Set(["trip"])));
    expect(Math.abs(simplified.get("c")! - 33333)).toBeLessThanOrEqual(1);
    expect(Math.abs(simplified.get("b")! - 13333)).toBeLessThanOrEqual(1);
    expect(simplified.get("b")! + simplified.get("c")!).toBe(pairwise.get("b")! + pairwise.get("c")!);
  });

  it("only simplifies groups that have it turned on", () => {
    expect(simplifiedGroups([{ id: "a" }, { id: "b", simplify: false }, { id: "c", simplify: true }])).toEqual(new Set(["a", "c"]));
  });

  it("uses shared ids so friends' phones agree", () => {
    const people = new Map<string, Person>([
      ["p1", { id: "p1", name: "B", color: "", userId: "ub", createdAt: 0, archived: false }],
      ["p2", { id: "p2", name: "G", color: "", ref: "g:uz:x", createdAt: 0, archived: false }],
      ["p3", { id: "p3", name: "L", color: "", createdAt: 0, archived: false }],
    ]);
    const key = settleKey("ua", people);
    expect([key(ME), key("p1"), key("p2"), key("p3")]).toEqual(["u:ua", "u:ub", "g:uz:x", "g:ua:p3"]);
    expect(settleKey(undefined, people)("p3")).toBe("p3");
  });
});

describe("paying a friend", () => {
  const part = { loose: 5000, groups: new Map([["goa", 30000], ["flat", 10000], ["owe", -2000]]) };

  it("clears the biggest trip debt first, then the next, then the rest", () => {
    expect(allocatePayment(38000, "in", part)).toEqual([
      { groupId: "goa", amountPaise: 30000 },
      { groupId: "flat", amountPaise: 8000 },
    ]);
    expect(allocatePayment(50000, "in", part)).toEqual([
      { groupId: "goa", amountPaise: 30000 },
      { groupId: "flat", amountPaise: 10000 },
      { amountPaise: 10000 },
    ]);
  });

  it("matches the direction of the payment", () => {
    expect(allocatePayment(1500, "out", part)).toEqual([{ groupId: "owe", amountPaise: 1500 }]);
    expect(allocatePayment(3000, "out", part)).toEqual([{ groupId: "owe", amountPaise: 2000 }, { amountPaise: 1000 }]);
    expect(allocatePayment(700, "in", undefined)).toEqual([{ amountPaise: 700 }]);
  });

  it("brings a trip to zero when someone pays their part from their profile", () => {
    const trip = [expense(ME, 90000, [ME, "b", "c"]), expense("b", 30000, [ME, "b", "c"]), expense("c", 10000, [ME, "b", "c"])];
    const parts = balanceParts(trip, [], new Set(["trip"]));
    const owed = totalsOf(parts).get("c")!;
    const paid = allocatePayment(owed, "in", parts.get("c")).map((a) => settlement("c", ME, a.amountPaise, a.groupId));
    expect(paid).toHaveLength(1);
    expect(paid[0].groupId).toBe("trip");
    const after = totalsOf(balanceParts(trip, paid, new Set(["trip"])));
    expect(after.get("c")).toBeUndefined();
    expect(settlePlan(groupNets(trip, paid))).toHaveLength(1);
  });
});
