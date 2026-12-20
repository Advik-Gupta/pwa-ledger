"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { db, defaultSettings } from "./db";
import { personBalances } from "./ledger";
import type {
  Budget,
  Category,
  Expense,
  Group,
  MonthArchive,
  PaymentId,
  Person,
  Recurring,
  Settings,
  Settlement,
} from "./types";

export type Data = {
  expenses: Expense[];
  settlements: Settlement[];
  people: Person[];
  groups: Group[];
  categories: Category[];
  settings: Settings;
  paymentIds: PaymentId[];
  budgets: Budget[];
  recurring: Recurring[];
  archives: MonthArchive[];
  categoryById: Map<string, Category>;
  personById: Map<string, Person>;
  groupById: Map<string, Group>;
  balances: Map<string, number>;
};

const DataContext = createContext<Data | null>(null);

export function DataProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const expenses = useLiveQuery(() => db.expenses.toArray());
  const settlements = useLiveQuery(() => db.settlements.toArray());
  const people = useLiveQuery(() => db.people.orderBy("createdAt").toArray());
  const groups = useLiveQuery(() => db.groups.orderBy("createdAt").toArray());
  const categories = useLiveQuery(() => db.categories.orderBy("sortOrder").toArray());
  const settings = useLiveQuery(() => db.settings.get("app"));
  const paymentIds = useLiveQuery(() => db.paymentIds.orderBy("sortOrder").toArray());
  const budgets = useLiveQuery(() => db.budgets.toArray());
  const recurring = useLiveQuery(() => db.recurring.toArray());
  const archives = useLiveQuery(() => db.monthArchives.toArray());

  const value = useMemo<Data | null>(() => {
    if (!expenses || !settlements || !people || !groups || !categories || !paymentIds || !budgets || !recurring || !archives) return null;
    return {
      expenses,
      settlements,
      people,
      groups,
      categories,
      settings: settings ?? defaultSettings(),
      paymentIds,
      budgets,
      recurring,
      archives: [...archives].sort((a, b) => b.id.localeCompare(a.id)),
      categoryById: new Map(categories.map((c) => [c.id, c])),
      personById: new Map(people.map((p) => [p.id, p])),
      groupById: new Map(groups.map((g) => [g.id, g])),
      balances: personBalances(expenses, settlements),
    };
  }, [expenses, settlements, people, groups, categories, settings, paymentIds, budgets, recurring, archives]);

  if (!value) return <>{fallback}</>;
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): Data {
  const value = useContext(DataContext);
  if (!value) throw new Error("useData outside DataProvider");
  return value;
}
