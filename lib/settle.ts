import { groupNets, personBalances, type Transfer } from "./ledger";
import { ME, type Expense, type Group, type Person, type Settlement } from "./types";

export const EXACT_LIMIT = 16;

type Entry = { id: string; v: number; key: string };

function byKey(a: Entry, b: Entry): number {
  return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
}

function greedy(entries: Entry[]): Transfer[] {
  const creditors = entries.filter((e) => e.v > 0).map((e) => ({ ...e }));
  const debtors = entries.filter((e) => e.v < 0).map((e) => ({ ...e, v: -e.v }));
  const order = (a: Entry, b: Entry) => b.v - a.v || byKey(a, b);
  const transfers: Transfer[] = [];
  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort(order);
    debtors.sort(order);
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

function zeroSumGroups(entries: Entry[]): Entry[][] {
  const n = entries.length;
  const size = 1 << n;
  const sum = new Float64Array(size);
  const best = new Uint8Array(size);
  for (let mask = 1; mask < size; mask++) {
    const low = 31 - Math.clz32(mask & -mask);
    sum[mask] = sum[mask & (mask - 1)] + entries[low].v;
    let top = 0;
    for (let i = 0; i < n; i++) {
      const bit = 1 << i;
      if (mask & bit && best[mask ^ bit] > top) top = best[mask ^ bit];
    }
    best[mask] = top + (sum[mask] === 0 ? 1 : 0);
  }
  const groups: Entry[][] = [];
  let current: Entry[] = [];
  let mask = size - 1;
  while (mask) {
    const target = best[mask] - (sum[mask] === 0 ? 1 : 0);
    let pick = 0;
    for (let i = 0; i < n; i++) {
      const bit = 1 << i;
      if (mask & bit && best[mask ^ bit] === target) {
        pick = i;
        break;
      }
    }
    current.push(entries[pick]);
    mask ^= 1 << pick;
    if (sum[mask] === 0) {
      groups.push(current);
      current = [];
    }
  }
  return groups;
}

export function settlePlan(nets: Map<string, number>, keyOf: (id: string) => string = (id) => id): Transfer[] {
  const entries = [...nets].filter(([, v]) => v !== 0).map(([id, v]) => ({ id, v, key: keyOf(id) }));
  entries.sort(byKey);
  if (entries.length < 2) return [];
  if (entries.length > EXACT_LIMIT) return greedy(entries);
  return zeroSumGroups(entries).flatMap(greedy);
}

export function pairwiseDebts(expenses: Expense[], settlements: Settlement[]): Transfer[] {
  const pairs = new Map<string, number>();
  const bump = (debtor: string, creditor: string, v: number) => {
    if (debtor === creditor || v === 0) return;
    const [a, b] = debtor < creditor ? [debtor, creditor] : [creditor, debtor];
    const k = `${a}\u0000${b}`;
    pairs.set(k, (pairs.get(k) ?? 0) + (debtor === a ? v : -v));
  };
  for (const e of expenses) for (const s of e.splits) bump(s.personId, e.paidBy, s.sharePaise);
  for (const s of settlements) bump(s.toId, s.fromId, s.amountPaise);
  const out: Transfer[] = [];
  for (const [k, v] of pairs) {
    if (v === 0) continue;
    const [a, b] = k.split("\u0000");
    out.push(v > 0 ? { fromId: a, toId: b, amountPaise: v } : { fromId: b, toId: a, amountPaise: -v });
  }
  return out;
}

export type MemberRow = { id: string; paid: number; share: number; sent: number; received: number; net: number };

export function breakdown(expenses: Expense[], settlements: Settlement[], members: string[]): MemberRow[] {
  const rows = new Map<string, MemberRow>();
  const row = (id: string) => {
    let r = rows.get(id);
    if (!r) {
      r = { id, paid: 0, share: 0, sent: 0, received: 0, net: 0 };
      rows.set(id, r);
    }
    return r;
  };
  for (const m of members) row(m);
  for (const e of expenses) {
    row(e.paidBy).paid += e.splits.reduce((s, x) => s + x.sharePaise, 0);
    for (const s of e.splits) row(s.personId).share += s.sharePaise;
  }
  for (const s of settlements) {
    row(s.fromId).sent += s.amountPaise;
    row(s.toId).received += s.amountPaise;
  }
  for (const r of rows.values()) r.net = r.paid - r.share + r.sent - r.received;
  return [...rows.values()];
}

export function settleKey(me: string | undefined, personById: Map<string, Person>): (id: string) => string {
  return (id) => {
    if (id === ME) return me ? `u:${me}` : ME;
    const p = personById.get(id);
    if (p?.userId) return `u:${p.userId}`;
    if (p?.ref) return p.ref;
    return me ? `g:${me}:${id}` : id;
  };
}

export function simplifiedGroups(groups: Pick<Group, "id" | "simplify">[]): Set<string> {
  return new Set(groups.filter((g) => g.simplify !== false).map((g) => g.id));
}

export type BalancePart = { loose: number; groups: Map<string, number> };

export function balanceParts(
  expenses: Expense[],
  settlements: Settlement[],
  simplified: Set<string>,
  keyOf: (id: string) => string = (id) => id,
): Map<string, BalancePart> {
  const looseE: Expense[] = [];
  const looseS: Settlement[] = [];
  const grouped = new Map<string, { e: Expense[]; s: Settlement[] }>();
  const bucket = (gid: string) => {
    let b = grouped.get(gid);
    if (!b) {
      b = { e: [], s: [] };
      grouped.set(gid, b);
    }
    return b;
  };
  for (const e of expenses) {
    if (e.groupId && simplified.has(e.groupId)) bucket(e.groupId).e.push(e);
    else looseE.push(e);
  }
  for (const s of settlements) {
    if (s.groupId && simplified.has(s.groupId)) bucket(s.groupId).s.push(s);
    else looseS.push(s);
  }
  const parts = new Map<string, BalancePart>();
  const part = (id: string) => {
    let p = parts.get(id);
    if (!p) {
      p = { loose: 0, groups: new Map() };
      parts.set(id, p);
    }
    return p;
  };
  for (const [id, v] of personBalances(looseE, looseS)) if (v !== 0) part(id).loose += v;
  for (const [gid, b] of grouped) {
    for (const t of settlePlan(groupNets(b.e, b.s), keyOf)) {
      if (t.toId === ME) {
        const p = part(t.fromId);
        p.groups.set(gid, (p.groups.get(gid) ?? 0) + t.amountPaise);
      } else if (t.fromId === ME) {
        const p = part(t.toId);
        p.groups.set(gid, (p.groups.get(gid) ?? 0) - t.amountPaise);
      }
    }
  }
  return parts;
}

export function totalsOf(parts: Map<string, BalancePart>): Map<string, number> {
  const out = new Map<string, number>();
  for (const [id, p] of parts) {
    let v = p.loose;
    for (const g of p.groups.values()) v += g;
    if (v !== 0) out.set(id, v);
  }
  return out;
}

export type Allocation = { groupId?: string; amountPaise: number };

export function allocatePayment(amountPaise: number, direction: "in" | "out", part: BalancePart | undefined): Allocation[] {
  const sign = direction === "in" ? 1 : -1;
  let left = amountPaise;
  const out: Allocation[] = [];
  const groups = [...(part?.groups ?? new Map<string, number>())].filter(([, v]) => v * sign > 0).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]) || (a[0] < b[0] ? -1 : 1));
  for (const [groupId, v] of groups) {
    if (left <= 0) break;
    const take = Math.min(left, Math.abs(v));
    out.push({ groupId, amountPaise: take });
    left -= take;
  }
  if (left > 0) out.push({ amountPaise: left });
  return out;
}
