import { createStore } from "./store";
import type { SplitType } from "./types";

export type Tab = "home" | "insights" | "people" | "wallet";

export type AddPreset = {
  categoryId?: string;
  amountPaise?: number;
  title?: string;
  personIds?: string[];
  groupId?: string;
  splitType?: SplitType;
  quick?: boolean;
};

export type Overlay =
  | { kind: "add"; editId?: string; preset?: AddPreset }
  | { kind: "expense"; id: string }
  | { kind: "person"; id: string }
  | { kind: "group"; id: string }
  | { kind: "newGroup"; editId?: string }
  | { kind: "newPerson"; editId?: string }
  | { kind: "settle"; personId?: string; groupId?: string; direction: "in" | "out"; amountPaise?: number; fromId?: string; toId?: string }
  | { kind: "loan"; personId?: string }
  | { kind: "scan" }
  | { kind: "settings" }
  | { kind: "budgets" }
  | { kind: "recurring"; fromExpenseId?: string }
  | { kind: "archive" }
  | { kind: "summary"; month: string }
  | { kind: "monthView"; month: string }
  | { kind: "compare" }
  | { kind: "search"; categoryId?: string }
  | { kind: "paymentEdit"; editId?: string }
  | { kind: "walletShow"; index: number }
  | { kind: "account"; mode?: "login" | "signup"; firstRun?: boolean }
  | { kind: "contacts" }
  | { kind: "profile" }
  | { kind: "friends"; query?: string }
  | { kind: "linkFriend"; userId: string }
  | { kind: "activity" };

export type OverlayEntry = { key: string; overlay: Overlay };

type UIState = {
  tab: Tab;
  month: string | null;
  stack: OverlayEntry[];
  unlocked: boolean;
};

export const ui = createStore<UIState>({ tab: "home", month: null, stack: [], unlocked: false });

let counter = 0;

export function openOverlay(overlay: Overlay): void {
  counter += 1;
  ui.set((s) => ({ stack: [...s.stack, { key: `${overlay.kind}-${counter}`, overlay }] }));
}

export function closeOverlay(key: string): void {
  ui.set((s) => ({ stack: s.stack.filter((e) => e.key !== key) }));
}

export function closeTop(): void {
  ui.set((s) => ({ stack: s.stack.slice(0, -1) }));
}

export function replaceOverlay(key: string, overlay: Overlay): void {
  counter += 1;
  ui.set((s) => ({ stack: [...s.stack.filter((e) => e.key !== key), { key: `${overlay.kind}-${counter}`, overlay }] }));
}

export function setTab(tab: Tab): void {
  ui.set({ tab, stack: [] });
}
