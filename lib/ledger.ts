import { ME, type Expense, type Settlement } from "./types";

export type Transfer = { fromId: string; toId: string; amountPaise: number };

export function myShare(expense: Expense): number {
  return expense.splits.find((s) => s.personId === ME)?.sharePaise ?? 0;
}

export function paidForOthers(expense: Expense): number {
  if (expense.paidBy !== ME) return 0;
  return expense.splits.reduce((sum, s) => (s.personId === ME ? sum : sum + s.sharePaise), 0);
}

function add(map: Map<string, number>, key: string, value: number) {
  map.set(key, (map.get(key) ?? 0) + value);
}

export function personBalances(expenses: Expense[], settlements: Settlement[]): Map<string, number> {
  const balances = new Map<string, number>();
  for (const e of expenses) {
    for (const s of e.splits) {
      if (s.personId === e.paidBy) continue;
      if (e.paidBy === ME) add(balances, s.personId, s.sharePaise);
      else if (s.personId === ME) add(balances, e.paidBy, -s.sharePaise);
    }
  }
  for (const s of settlements) {
    if (s.fromId === ME) add(balances, s.toId, s.amountPaise);
    else if (s.toId === ME) add(balances, s.fromId, -s.amountPaise);
  }
  return balances;
}

export function groupNets(expenses: Expense[], settlements: Settlement[]): Map<string, number> {
  const nets = new Map<string, number>();
  for (const e of expenses) {
    for (const s of e.splits) {
      if (s.personId === e.paidBy) continue;
      add(nets, e.paidBy, s.sharePaise);
      add(nets, s.personId, -s.sharePaise);
    }
  }
  for (const s of settlements) {
    add(nets, s.fromId, s.amountPaise);
    add(nets, s.toId, -s.amountPaise);
  }
  return nets;
}

export function simplifyDebts(nets: Map<string, number>): Transfer[] {
  const creditors = [...nets].filter(([, v]) => v > 0).map(([id, v]) => ({ id, v }));
  const debtors = [...nets].filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v }));
  const transfers: Transfer[] = [];
  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort((a, b) => b.v - a.v || a.id.localeCompare(b.id));
    debtors.sort((a, b) => b.v - a.v || a.id.localeCompare(b.id));
    const c = creditors[0];
    const d = debtors[0];
    const amount = Math.min(c.v, d.v);
    transfers.push({ fromId: d.id, toId: c.id, amountPaise: amount });
    c.v -= amount;
    d.v -= amount;
    if (c.v === 0) creditors.shift();
    if (d.v === 0) debtors.shift();
  }
  return transfers;
}

export function totals(balances: Map<string, number>): { owedToMe: number; iOwe: number } {
  let owedToMe = 0;
  let iOwe = 0;
  for (const v of balances.values()) {
    if (v > 0) owedToMe += v;
    else iOwe -= v;
  }
  return { owedToMe, iOwe };
}
