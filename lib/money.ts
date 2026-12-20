const formatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const exactFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(paise: number): string {
  return paise % 100 === 0 ? formatter.format(paise / 100) : exactFormatter.format(paise / 100);
}

export function formatPlain(paise: number): string {
  const rupees = Math.abs(paise) / 100;
  const text = rupees.toLocaleString("en-IN", { minimumFractionDigits: paise % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 });
  return paise < 0 ? `-${text}` : text;
}

export function toPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

export function rupeesString(paise: number): string {
  return (paise / 100).toFixed(2);
}

export function allocate(total: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  const sign = total < 0 ? -1 : 1;
  const amount = Math.abs(total);
  const weightSum = weights.reduce((a, b) => a + Math.max(0, b), 0);
  const safe = weightSum > 0 ? weights.map((w) => Math.max(0, w)) : weights.map(() => 1);
  const sum = weightSum > 0 ? weightSum : safe.length;
  const raw = safe.map((w) => (amount * w) / sum);
  const result = raw.map((r) => Math.floor(r));
  let leftover = amount - result.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r), w: safe[i] }))
    .filter((o) => o.w > 0)
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  let k = 0;
  while (leftover > 0 && order.length > 0) {
    result[order[k % order.length].i] += 1;
    leftover -= 1;
    k += 1;
  }
  return result.map((r) => r * sign);
}

export function splitEqual(total: number, count: number): number[] {
  return allocate(total, Array.from({ length: count }, () => 1));
}
