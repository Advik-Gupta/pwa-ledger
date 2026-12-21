import { balanceParts, totalsOf } from "../settle";
import { formatINR } from "../money";
import { userRef } from "../sync-types";
import { ME, type Expense, type Settlement } from "../types";
import type { StoredDoc } from "./models";
import { collections } from "./mongo";
import { deliver, type Notice } from "./notify";

function local(ref: unknown, me: string): string {
  return ref === me ? ME : String(ref ?? "");
}

export function balancesFor(userId: string, list: StoredDoc[]): { balances: Map<string, number>; names: Record<string, string> } {
  const me = userRef(userId);
  const expenses: Expense[] = [];
  const settlements: Settlement[] = [];
  const names: Record<string, string> = {};
  const simplified = new Set<string>();
  for (const d of list) {
    Object.assign(names, d.names);
    if (!d.data || d.deleted) continue;
    if (d.kind === "group" && d.data.simplify !== false) simplified.add(d.id);
    if (d.kind === "expense") {
      const splits = Array.isArray(d.data.splits) ? (d.data.splits as { personId: string; sharePaise: number }[]) : [];
      expenses.push({ ...(d.data as unknown as Expense), paidBy: local(d.data.paidBy, me), splits: splits.map((s) => ({ personId: local(s.personId, me), sharePaise: Number(s.sharePaise) || 0 })) });
    }
    if (d.kind === "settlement") {
      settlements.push({ ...(d.data as unknown as Settlement), fromId: local(d.data.fromId, me), toId: local(d.data.toId, me), amountPaise: Number(d.data.amountPaise) || 0 });
    }
  }
  const keyOf = (id: string) => (id === ME ? me : id);
  return { balances: totalsOf(balanceParts(expenses, settlements, simplified, keyOf)), names };
}

export async function weeklyDigest(): Promise<number> {
  const { users, docs } = await collections();
  const everyone = await users.find({ "prefs.weekly": { $ne: false } }).toArray();
  const notices: Notice[] = [];
  for (const user of everyone) {
    const list = await docs.find({ audience: user._id, members: user._id, kind: { $in: ["expense", "settlement", "group"] }, deleted: false }).toArray();
    const { balances, names } = balancesFor(user._id, list);
    const owe = [...balances].filter(([, v]) => v < 0).sort((a, b) => a[1] - b[1]);
    const owed = [...balances].filter(([, v]) => v > 0).reduce((s, [, v]) => s + v, 0);
    if (owe.length === 0 && owed === 0) continue;
    const oweTotal = -owe.reduce((s, [, v]) => s + v, 0);
    const parts: string[] = [];
    if (oweTotal > 0) parts.push(`You owe ${formatINR(oweTotal)} (${owe.slice(0, 3).map(([ref, v]) => `${names[ref]?.split(" ")[0] ?? "someone"} ${formatINR(-v)}`).join(", ")}${owe.length > 3 ? ", …" : ""})`);
    if (owed > 0) parts.push(`${formatINR(owed)} is owed to you`);
    notices.push({ userId: user._id, type: "weekly", pref: "weekly", title: "Your weekly balance", body: parts.join(" · ") });
  }
  await deliver(notices);
  return notices.length;
}
