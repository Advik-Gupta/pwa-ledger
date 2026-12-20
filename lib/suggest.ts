import type { Category, Expense } from "./types";

const KEYWORDS: [RegExp, string][] = [
  [/swiggy|zomato|restaurant|cafe|coffee|chai|tea|lunch|dinner|breakfast|biryani|pizza|burger|dosa|snack|food|starbucks|domino|kfc|mcd/i, "food"],
  [/blinkit|zepto|instamart|bigbasket|dmart|grocer|vegetable|sabzi|milk|kirana|fruit|jiomart/i, "groceries"],
  [/uber|ola|rapido|auto|cab|metro|bus|train|irctc|taxi|parking|toll/i, "transport"],
  [/petrol|diesel|fuel|cng|hp |indian oil|bharat petroleum|shell/i, "fuel"],
  [/rent|landlord|maintenance|society/i, "rent"],
  [/electric|bescom|water bill|gas bill|wifi|broadband|airtel|jio|vi |recharge|mobile bill|dth|bill/i, "bills"],
  [/amazon|flipkart|myntra|ajio|meesho|nykaa|mall|clothes|shoe|shopping|decathlon/i, "shopping"],
  [/pharma|medic|doctor|hospital|clinic|apollo|1mg|pharmeasy|gym|health|dental/i, "health"],
  [/movie|pvr|inox|bookmyshow|concert|game|party|club|bowling/i, "entertainment"],
  [/flight|hotel|airbnb|oyo|makemytrip|goibibo|trip|travel|indigo|vistara|air india/i, "travel"],
  [/course|book|udemy|coursera|tuition|school|college|fees|stationery/i, "education"],
  [/netflix|spotify|prime|hotstar|youtube|icloud|google one|subscription|chatgpt|apple music/i, "subscriptions"],
  [/salary|payroll/i, "salary"],
];

export function normalizeTitle(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, " ");
}

export function suggestCategory(title: string, expenses: Expense[], categories: Category[]): string | undefined {
  const t = normalizeTitle(title);
  if (t.length < 2) return undefined;
  const known = new Set(categories.map((c) => c.id));
  const past = expenses
    .filter((e) => normalizeTitle(e.title) === t)
    .sort((a, b) => b.createdAt - a.createdAt)[0];
  if (past && known.has(past.categoryId)) return past.categoryId;
  const hit = KEYWORDS.find(([re]) => re.test(t));
  return hit && known.has(hit[1]) ? hit[1] : undefined;
}

export function categoryUsage(expenses: Expense[], categories: Category[], lastId?: string): Category[] {
  const counts = new Map<string, number>();
  const cutoff = Date.now() - 1000 * 60 * 60 * 24 * 120;
  for (const e of expenses) if (e.createdAt > cutoff) counts.set(e.categoryId, (counts.get(e.categoryId) ?? 0) + 1);
  return [...categories].sort((a, b) => {
    if (a.id === lastId) return -1;
    if (b.id === lastId) return 1;
    if (a.kind !== b.kind) return a.kind === "expense" ? -1 : 1;
    return (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || a.sortOrder - b.sortOrder;
  });
}

export function peopleByRecency(expenses: Expense[], ids: string[]): string[] {
  const last = new Map<string, number>();
  for (const e of expenses) for (const s of e.splits) last.set(s.personId, Math.max(last.get(s.personId) ?? 0, e.createdAt));
  return [...ids].sort((a, b) => (last.get(b) ?? 0) - (last.get(a) ?? 0));
}
