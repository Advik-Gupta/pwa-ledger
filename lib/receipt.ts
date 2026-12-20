export type OcrLine = { text: string; confidence: number };

export type ParsedItem = { name: string; qty: number; ratePaise?: number; totalPaise: number; flagged: boolean };

export type ChargeKind = "tax" | "service" | "discount" | "roundoff";

export type Charge = { label: string; paise: number; kind: ChargeKind };

export type ParsedReceipt = {
  merchant?: string;
  date?: string;
  time?: string;
  billNo?: string;
  items: ParsedItem[];
  subtotalPaise?: number;
  charges: Charge[];
  grandTotalPaise?: number;
  computedTotalPaise: number;
  matches: boolean;
  unparsed: string[];
};

const CONFUSIONS: Record<string, string> = { O: "0", o: "0", Q: "0", D: "0", l: "1", I: "1", i: "1", "|": "1", "!": "1", S: "5", s: "5", B: "8", Z: "2", z: "2" };

export function parseNumber(raw: string): number | null {
  let t = raw.trim().replace(/^(rs\.?|inr|₹)/i, "").replace(/\/-$|-$|\/$/, "");
  if (!t || t.includes("%")) return null;
  const negative = /^\(.*\)$/.test(t) || t.startsWith("-");
  t = t.replace(/^[(-]+|\)+$/g, "");
  if (!/\d/.test(t)) return null;
  const confusable = [...t].filter((c) => c in CONFUSIONS).length;
  if (confusable > Math.floor(t.length / 2)) return null;
  t = [...t].map((c) => CONFUSIONS[c] ?? c).join("");
  if (t.includes(",") && t.includes(".")) t = t.replace(/,/g, "");
  else if (/^\d+,\d{1,2}$/.test(t)) t = t.replace(",", ".");
  else t = t.replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return negative ? -n : n;
}

const paise = (n: number) => Math.round(n * 100);

const HEADER_WORDS = /\b(item|items|description|particulars|qty|quantity|rate|price|amount|amt|total|value|mrp)\b/gi;
const META = /(gstin|gst\s*no|fssai|ph\b|ph\.|phone|tel\b|mob|mobile|bill\s*no|invoice|inv\s*no|receipt\s*no|date|time|table|cashier|server|steward|waiter|token|kot|order\s*no|cust|customer|pax|covers|guest|counter|terminal|www\.|@|thank|visit|scan|upi|pay\s*using|paytm|gpay|phonepe)/i;
const TOTAL_QTY = /total\s*(qty|quantity|items?|no)|no\.?\s*of\s*items|items?\s*:|qty\s*:/i;
const GRAND = /grand\s*total|net\s*(amount|amt|payable|total|bill)|total\s*(payable|amount|amt|due|bill)|amount\s*payable|bill\s*amount|to\s*pay|payable/i;
const SUBTOTAL = /sub\s*-?\s*total|item\s*total|food\s*total|gross\s*(total|amount)/i;
const TAX = /\b(c\s*gst|s\s*gst|i\s*gst|u\s*gst|gst|vat|tax|cess)\b/i;
const SERVICE = /service|\bs\.?\s*c(hg|harge)?\b|svc/i;
const DISCOUNT = /disc|discount|\bless\b|offer|savings/i;
const ROUND = /round|r\.?\s*off/i;
const PLAIN_TOTAL = /\btotal\b/i;

function isSummary(line: string): boolean {
  return TOTAL_QTY.test(line) || GRAND.test(line) || SUBTOTAL.test(line) || TAX.test(line) || SERVICE.test(line) || DISCOUNT.test(line) || ROUND.test(line) || PLAIN_TOTAL.test(line);
}

function isHeader(line: string): boolean {
  const words = new Set((line.match(HEADER_WORDS) ?? []).map((w) => w.toLowerCase()));
  return words.size >= 2 && !/\d{2,}/.test(line);
}

function splitTrailingNumbers(line: string): { name: string; numbers: number[]; rawNumbers: string[] } {
  const tokens = line.trim().split(/\s+/);
  const numbers: number[] = [];
  const rawNumbers: string[] = [];
  while (tokens.length > 0 && numbers.length < 3) {
    const last = tokens[tokens.length - 1];
    if (/^[x×*@]$/i.test(last)) {
      tokens.pop();
      continue;
    }
    const n = parseNumber(last);
    if (n === null) break;
    numbers.unshift(n);
    rawNumbers.unshift(last);
    tokens.pop();
  }
  return { name: tokens.join(" "), numbers, rawNumbers };
}

function cleanName(name: string): string {
  return name
    .replace(/^\s*\d{1,3}\s*[.)\]:-]\s*/, "")
    .replace(/^\s*\d{1,2}\s+(?=[A-Za-z])/, "")
    .replace(/^[^A-Za-z0-9(]+|[^A-Za-z0-9)]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(1, Math.abs(b) * 0.01);

function interpretItem(nums: number[], raw: string[]): { qty: number; rate?: number; total: number; flagged: boolean } | null {
  const total = nums[nums.length - 1];
  if (total <= 0) return null;
  const rawTotal = raw[raw.length - 1];
  if (!rawTotal.includes(".") && !rawTotal.includes(",") && total >= 100000) return null;
  if (nums.length >= 3) {
    const [q, r] = nums.slice(-3);
    if (close(q * r, total)) return { qty: q, rate: r, total, flagged: false };
    const smallInt = Number.isInteger(q) && q > 0 && q <= 99;
    return { qty: smallInt ? q : 1, rate: smallInt ? r : undefined, total, flagged: true };
  }
  if (nums.length === 2) {
    const [a] = nums;
    const rawA = raw[0];
    if (Number.isInteger(a) && a > 0 && a <= 50 && !rawA.includes(".")) return { qty: a, rate: total / a, total, flagged: false };
    if (close(a, total)) return { qty: 1, rate: a, total, flagged: false };
    const q = total / a;
    if (a > 0 && Math.abs(q - Math.round(q)) < 0.02 && Math.round(q) <= 50) return { qty: Math.round(q), rate: a, total, flagged: false };
    return { qty: 1, total, flagged: true };
  }
  return { qty: 1, total, flagged: false };
}

function lastAmount(line: string): number | null {
  const tokens = line.trim().split(/\s+/).reverse();
  for (const t of tokens) {
    const n = parseNumber(t);
    if (n !== null) return n;
  }
  return null;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function findDate(text: string): string | undefined {
  const numeric = text.match(/\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})\b/);
  if (numeric) {
    let [d, m] = [Number(numeric[1]), Number(numeric[2])];
    let y = Number(numeric[3]);
    if (y < 100) y += 2000;
    if (m > 12 && d <= 12) [d, m] = [m, d];
    if (d >= 1 && d <= 31 && m >= 1 && m <= 12 && y > 2000 && y < 2100) return `${y}-${pad(m)}-${pad(d)}`;
  }
  const named = text.match(/\b(\d{1,2})[\s-]*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s,'-]*(\d{2,4})\b/i);
  if (named) {
    let y = Number(named[3]);
    if (y < 100) y += 2000;
    return `${y}-${pad(MONTHS.indexOf(named[2].toLowerCase()) + 1)}-${pad(Number(named[1]))}`;
  }
  return undefined;
}

function findTime(text: string): string | undefined {
  const m = text.match(/\b(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?\b/i);
  if (!m) return undefined;
  let h = Number(m[1]);
  if (m[3]?.toLowerCase() === "pm" && h < 12) h += 12;
  if (m[3]?.toLowerCase() === "am" && h === 12) h = 0;
  return h < 24 ? `${pad(h)}:${m[2]}` : undefined;
}

function findMerchant(lines: string[]): string | undefined {
  for (const line of lines.slice(0, 6)) {
    const letters = (line.match(/[A-Za-z]/g) ?? []).length;
    if (letters < 4 || letters / line.replace(/\s/g, "").length < 0.6) continue;
    if (/tax\s*invoice|invoice|receipt|quick\s*bill|cash\s*memo|bill|welcome|original|duplicate|gstin|phone|ph[:.]/i.test(line)) continue;
    const cleaned = line.replace(/^[^A-Za-z]+|[^A-Za-z)]+$/g, "").replace(/\s{2,}/g, " ");
    return cleaned
      .toLowerCase()
      .replace(/\b[a-z]/g, (c) => c.toUpperCase())
      .slice(0, 40);
  }
  return undefined;
}

function reconcile(items: ParsedItem[], wanted: number): void {
  const sum = () => items.reduce((s, it) => s + it.totalPaise, 0);
  if (Math.abs(sum() - wanted) <= 200) return;
  for (const item of items) {
    if (!item.flagged || item.ratePaise === undefined) continue;
    const before = item.totalPaise;
    item.totalPaise = Math.round(item.ratePaise * item.qty);
    if (Math.abs(sum() - wanted) <= 200) return;
    item.totalPaise = before;
  }
}

export function parseReceipt(input: string | OcrLine[]): ParsedReceipt {
  const raw: OcrLine[] = typeof input === "string" ? input.split(/\r?\n/).map((text) => ({ text, confidence: 100 })) : input;
  const lines = raw.map((l) => ({ text: l.text.replace(/\s+/g, " ").trim(), confidence: l.confidence })).filter((l) => l.text.length > 0);
  const texts = lines.map((l) => l.text);
  const all = texts.join("\n");

  const headerIndex = texts.findIndex(isHeader);
  const items: ParsedItem[] = [];
  const unparsed: string[] = [];
  const charges: Charge[] = [];
  let subtotal: number | undefined;
  let grand: number | undefined;
  const plainTotals: number[] = [];
  let inItems = headerIndex >= 0;
  let summaryStarted = false;

  lines.forEach((line, i) => {
    const text = line.text;
    if (i <= headerIndex) return;
    if (isSummary(text)) {
      summaryStarted = true;
      inItems = false;
      if (TOTAL_QTY.test(text)) return;
      const amount = lastAmount(text);
      if (amount === null) return;
      if (GRAND.test(text)) grand = paise(amount);
      else if (SUBTOTAL.test(text)) subtotal = paise(amount);
      else if (ROUND.test(text)) charges.push({ label: "Round off", paise: paise(amount), kind: "roundoff" });
      else if (DISCOUNT.test(text)) charges.push({ label: "Discount", paise: -paise(Math.abs(amount)), kind: "discount" });
      else if (SERVICE.test(text)) charges.push({ label: "Service charge", paise: paise(amount), kind: "service" });
      else if (TAX.test(text)) charges.push({ label: (text.match(TAX)?.[0] ?? "Tax").replace(/\s+/g, "").toUpperCase(), paise: paise(amount), kind: "tax" });
      else if (PLAIN_TOTAL.test(text)) plainTotals.push(paise(amount));
      return;
    }
    if (summaryStarted) return;
    const { name, numbers, rawNumbers } = splitTrailingNumbers(text);
    const cleaned = cleanName(name);
    const letters = (cleaned.match(/[A-Za-z]/g) ?? []).length;
    const looksLikeItem = numbers.length > 0 && letters >= 2 && !META.test(text);
    if (!inItems && headerIndex < 0 && looksLikeItem && (numbers.length >= 2 || rawNumbers[rawNumbers.length - 1].includes("."))) inItems = true;
    if (!inItems) {
      unparsed.push(text);
      return;
    }
    const parsed = looksLikeItem ? interpretItem(numbers, rawNumbers) : null;
    if (!parsed) {
      unparsed.push(text);
      return;
    }
    items.push({
      name: cleaned,
      qty: parsed.qty,
      ratePaise: parsed.rate !== undefined ? paise(parsed.rate) : undefined,
      totalPaise: paise(parsed.total),
      flagged: parsed.flagged || line.confidence < 60,
    });
  });

  if (grand === undefined && plainTotals.length > 0) grand = plainTotals[plainTotals.length - 1];
  if (subtotal === undefined && plainTotals.length > 1) subtotal = plainTotals[0];

  const chargesSum = charges.reduce((s, c) => s + c.paise, 0);
  const target = grand ?? (subtotal !== undefined ? subtotal + chargesSum : undefined);
  if (target !== undefined) reconcile(items, target - chargesSum);
  const computed = items.reduce((s, it) => s + it.totalPaise, 0) + chargesSum;
  const matches = items.length > 0 && grand !== undefined && Math.abs(computed - grand) <= 200;

  const billNo = all.match(/(?:bill|invoice|inv|receipt)\s*(?:no|number|#)?\.?\s*[:#-]?\s*([A-Z0-9][A-Z0-9/-]*\d[A-Z0-9/-]*)/i)?.[1];

  return {
    merchant: findMerchant(texts),
    date: findDate(all),
    time: findTime(all),
    billNo,
    items,
    subtotalPaise: subtotal,
    charges,
    grandTotalPaise: grand,
    computedTotalPaise: computed,
    matches,
    unparsed,
  };
}
