import { allocate } from "./money";
import { ME, type Item, type Split, type SplitType } from "./types";

export type SplitResult = { splits: Split[]; error?: string };

function payerFirst(total: number, participants: string[], weights: number[], payer?: string): number[] {
  const at = payer ? participants.indexOf(payer) : -1;
  const safe = weights.map((w) => Math.max(0, w));
  const sum = safe.reduce((a, b) => a + b, 0);
  if (at < 0 || safe[at] <= 0 || sum <= 0 || total <= 0) return allocate(total, weights);
  const out = safe.map((w) => Math.floor((total * w) / sum + 1e-9));
  out[at] = 0;
  out[at] = total - out.reduce((a, b) => a + b, 0);
  return out;
}

export function buildSplits(
  type: SplitType,
  totalPaise: number,
  participants: string[],
  input: Record<string, number> = {},
  payer?: string,
): SplitResult {
  if (type === "none") return { splits: [{ personId: ME, sharePaise: totalPaise }] };
  if (participants.length === 0) return { splits: [], error: "Pick at least one person" };
  if (type === "equal") {
    const shares = payerFirst(totalPaise, participants, participants.map(() => 1), payer);
    return { splits: participants.map((personId, i) => ({ personId, sharePaise: shares[i] })) };
  }
  if (type === "exact") {
    const splits = participants.map((personId) => ({ personId, sharePaise: Math.round(input[personId] ?? 0) }));
    const sum = splits.reduce((a, s) => a + s.sharePaise, 0);
    if (sum !== totalPaise) return { splits, error: `Off by ${((totalPaise - sum) / 100).toFixed(2)}` };
    return { splits: splits.filter((s) => s.sharePaise !== 0) };
  }
  if (type === "percent") {
    const pcts = participants.map((p) => input[p] ?? 0);
    const sum = pcts.reduce((a, b) => a + b, 0);
    if (Math.abs(sum - 100) > 0.001) return { splits: [], error: `Percents add to ${+sum.toFixed(2)}, need 100` };
    const shares = payerFirst(totalPaise, participants, pcts, payer);
    return { splits: participants.map((personId, i) => ({ personId, sharePaise: shares[i] })).filter((s) => s.sharePaise !== 0) };
  }
  if (type === "shares") {
    const weights = participants.map((p) => input[p] ?? 0);
    if (weights.reduce((a, b) => a + b, 0) <= 0) return { splits: [], error: "Give someone a share" };
    const shares = payerFirst(totalPaise, participants, weights, payer);
    return { splits: participants.map((personId, i) => ({ personId, sharePaise: shares[i] })).filter((s) => s.sharePaise !== 0) };
  }
  return { splits: [], error: "Itemized splits come from items" };
}

export function itemWeights(item: Item, participants: string[]): number[] {
  const weights = participants.map((p) => item.weights[p] ?? 0);
  return weights.some((w) => w > 0) ? weights : participants.map(() => 1);
}

export function itemizedBreakdown(
  items: Item[],
  participants: string[],
  totalPaise: number,
  chargesEqual: boolean,
): { personId: string; itemsPaise: number; chargesPaise: number; sharePaise: number }[] {
  const subtotals = participants.map(() => 0);
  for (const item of items) {
    const parts = allocate(item.pricePaise, itemWeights(item, participants));
    parts.forEach((v, i) => (subtotals[i] += v));
  }
  const itemsSum = items.reduce((a, i) => a + i.pricePaise, 0);
  const charges = allocate(totalPaise - itemsSum, chargesEqual ? participants.map(() => 1) : subtotals);
  return participants.map((personId, i) => ({
    personId,
    itemsPaise: subtotals[i],
    chargesPaise: charges[i],
    sharePaise: subtotals[i] + charges[i],
  }));
}

export function buildItemizedSplits(items: Item[], participants: string[], totalPaise: number, chargesEqual: boolean): Split[] {
  return itemizedBreakdown(items, participants, totalPaise, chargesEqual)
    .filter((b) => b.sharePaise !== 0)
    .map((b) => ({ personId: b.personId, sharePaise: b.sharePaise }));
}
