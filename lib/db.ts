import Dexie, { type EntityTable } from "dexie";
import { PERSON_COLORS } from "./db-colors";
import type { Activity, FriendInfo } from "./sync-types";
import type {
  Budget,
  Category,
  Expense,
  Group,
  ImageRecord,
  MonthArchive,
  PaymentId,
  Person,
  Recurring,
  Settings,
  Settlement,
} from "./types";

export const db = new Dexie("pocket-ledger") as Dexie & {
  people: EntityTable<Person, "id">;
  groups: EntityTable<Group, "id">;
  categories: EntityTable<Category, "id">;
  expenses: EntityTable<Expense, "id">;
  settlements: EntityTable<Settlement, "id">;
  paymentIds: EntityTable<PaymentId, "id">;
  budgets: EntityTable<Budget, "id">;
  recurring: EntityTable<Recurring, "id">;
  monthArchives: EntityTable<MonthArchive, "id">;
  images: EntityTable<ImageRecord, "id">;
  settings: EntityTable<Settings, "id">;
  activity: EntityTable<Activity, "id">;
  friends: EntityTable<FriendInfo, "userId">;
};

db.version(1).stores({
  people: "id, createdAt",
  groups: "id, createdAt",
  categories: "id, sortOrder",
  expenses: "id, date, categoryId, groupId, paidBy, recurringId, createdAt",
  settlements: "id, date, fromId, toId, groupId",
  paymentIds: "id, sortOrder",
  budgets: "id, categoryId",
  recurring: "id, nextDueDate",
  monthArchives: "id",
  images: "id",
  settings: "id",
});

db.version(2).stores({
  people: "id, createdAt, userId",
  activity: "id, createdAt",
  friends: "userId",
});

export const SEED_CATEGORIES: Category[] = [
  ["food", "Food", "🍛", "#E8B4A0"],
  ["groceries", "Groceries", "🥬", "#B5D3A8"],
  ["transport", "Transport", "🛺", "#A8C5DA"],
  ["fuel", "Fuel", "⛽", "#D9C7A0"],
  ["rent", "Rent", "🏠", "#C4B5D9"],
  ["bills", "Bills", "💡", "#E6D49A"],
  ["shopping", "Shopping", "🛍️", "#E3B5C8"],
  ["health", "Health", "💊", "#A8D5CC"],
  ["entertainment", "Entertainment", "🎬", "#D4AFC9"],
  ["travel", "Travel", "✈️", "#9FC4D9"],
  ["education", "Education", "📚", "#C9C2A3"],
  ["subscriptions", "Subscriptions", "🔁", "#B8B8D9"],
  ["other", "Other", "•", "#C8C6C2"],
].map(([id, name, emoji, color], i) => ({ id, name, emoji, color, kind: "expense" as const, sortOrder: i }));

const SEED_INCOME: Category[] = [
  { id: "income", name: "Income", emoji: "💰", color: "#A9D4B0", kind: "income", sortOrder: 100 },
  { id: "salary", name: "Salary", emoji: "🏦", color: "#9ECFA8", kind: "income", sortOrder: 101 },
];

export function defaultSettings(): Settings {
  return {
    id: "app",
    monthStartDay: 1,
    lockAfterMin: 1,
    templates: [
      { id: "t-chai", title: "Chai", amountPaise: 2000, categoryId: "food" },
      { id: "t-auto", title: "Auto", amountPaise: 5000, categoryId: "transport" },
      { id: "t-lunch", title: "Lunch", amountPaise: 15000, categoryId: "food" },
    ],
    installedAt: Date.now(),
  };
}

db.on("populate", (tx) => {
  tx.table("categories").bulkAdd([...SEED_CATEGORIES, ...SEED_INCOME]);
  tx.table("settings").add(defaultSettings());
});

export { PERSON_COLORS };

export function uid(): string {
  return crypto.randomUUID();
}


export function pickColor(index: number): string {
  return PERSON_COLORS[index % PERSON_COLORS.length];
}

export async function getSettings(): Promise<Settings> {
  return (await db.settings.get("app")) ?? defaultSettings();
}

export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  const current = await getSettings();
  await db.settings.put({ ...current, ...patch, id: "app" });
}

export const ALL_TABLES = [
  "people",
  "groups",
  "categories",
  "expenses",
  "settlements",
  "paymentIds",
  "budgets",
  "recurring",
  "monthArchives",
  "images",
  "settings",
] as const;
