import { shortDate } from "./dates";
import { groupNets, personBalances } from "./ledger";
import { formatINR } from "./money";
import { upiLink } from "./upi";
import { ME, type Expense, type PaymentId, type Person, type Settlement } from "./types";

export type HistoryItem =
  | { kind: "expense"; id: string; date: string; createdAt: number; effect: number; expense: Expense }
  | { kind: "settlement"; id: string; date: string; createdAt: number; effect: number; settlement: Settlement };

export function involves(e: Expense, id: string): boolean {
  return e.paidBy === id || e.splits.some((s) => s.personId === id);
}

export function sharedHistory(personId: string, expenses: Expense[], settlements: Settlement[]): HistoryItem[] {
  const items: HistoryItem[] = [];
  for (const e of expenses) {
    if (!involves(e, personId) || !involves(e, ME)) continue;
    items.push({ kind: "expense", id: e.id, date: e.date, createdAt: e.createdAt, effect: personBalances([e], []).get(personId) ?? 0, expense: e });
  }
  for (const s of settlements) {
    if (!((s.fromId === ME && s.toId === personId) || (s.toId === ME && s.fromId === personId))) continue;
    items.push({ kind: "settlement", id: s.id, date: s.date, createdAt: s.createdAt, effect: s.fromId === ME ? s.amountPaise : -s.amountPaise, settlement: s });
  }
  return items.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

export function defaultPaymentId(ids: PaymentId[]): PaymentId | undefined {
  return ids.find((p) => p.isDefault) ?? ids[0];
}

export function reminderText({
  person,
  balance,
  history,
  upi,
  myName,
}: {
  person: Person;
  balance: number;
  history: HistoryItem[];
  upi?: string;
  myName?: string;
}): string {
  const first = person.name.split(" ")[0];
  if (balance < 0) {
    return `Hi ${first}, I owe you ${formatINR(-balance)} from our shared expenses. Sending it over soon!`;
  }
  const recent = history.filter((h) => h.kind === "expense" && h.effect > 0).slice(0, 5);
  const lines = [`Hi ${first}! A gentle reminder that ${formatINR(balance)} is pending from our shared expenses:`];
  for (const h of recent) {
    if (h.kind === "expense") lines.push(`• ${h.expense.title || "Expense"} (${shortDate(h.date)}): ${formatINR(h.effect)}`);
  }
  if (upi) {
    lines.push("", `UPI: ${upi}`, upiLink({ pa: upi, pn: myName, am: balance, tn: "Shared expenses" }));
  }
  lines.push("", "Thanks!");
  return lines.join("\n");
}

export function groupBalances(groupId: string, expenses: Expense[], settlements: Settlement[]) {
  const ge = expenses.filter((e) => e.groupId === groupId);
  const gs = settlements.filter((s) => s.groupId === groupId);
  return { expenses: ge, settlements: gs, nets: groupNets(ge, gs) };
}
