import { createStore } from "./store";
import type { Me } from "./sync-types";

const KEY = "account";

function readUser(): Me | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Me) : null;
  } catch {
    return null;
  }
}

type AccountState = { user: Me | null; syncing: boolean; lastSyncAt?: number; error?: string; expired?: boolean };

export const account = createStore<AccountState>({ user: readUser(), syncing: false });

export function setUser(user: Me | null): void {
  if (user) localStorage.setItem(KEY, JSON.stringify(user));
  else localStorage.removeItem(KEY);
  account.set({ user, expired: false });
}

export function signedInUserId(): string | null {
  return account.get().user?.userId ?? null;
}
