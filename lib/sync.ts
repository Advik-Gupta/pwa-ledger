import type { Transaction } from "dexie";
import { account, setUser } from "./account";
import { api, ApiError } from "./api";
import { db, getSettings, updateSettings } from "./db";
import type { FriendInfo, Me, SharedPayId, SyncResponse, WireDoc, PageKey } from "./sync-types";
import { DEVICE_SETTINGS, fromWire, KIND_OF, TABLE_OF, toWire, type Ctx, type SyncedTable } from "./wire";
import type { DocKind } from "./sync-types";
import type { Settings } from "./types";

const PENDING = "sync-pending";
const CURSOR = "sync-cursor";
const DEVICE = "device-id";
const PROFILE = "profile-payids";
const SYNCED = Object.values(TABLE_OF) as SyncedTable[];

const remote = new WeakSet<Transaction>();
let hooked = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let running: Promise<void> | null = null;
let again = false;
let friendsAt = 0;

function readPending(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(PENDING) ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
}

function writePending(p: Record<string, number>): void {
  localStorage.setItem(PENDING, JSON.stringify(p));
}

export function deviceId(): string {
  let id = localStorage.getItem(DEVICE);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE, id);
  }
  return id;
}

export function pendingCount(): number {
  return Object.keys(readPending()).length;
}

export function markPending(kind: DocKind, id: string): void {
  if (!account.get().user) return;
  const p = readPending();
  const key = `${kind}:${id}`;
  p[key] = (p[key] ?? 0) + 1;
  writePending(p);
  scheduleSync();
}

export function installSyncHooks(): void {
  if (hooked) return;
  hooked = true;
  for (const table of SYNCED) {
    const kind = KIND_OF[table];
    const t = db.table(table);
    t.hook("creating", (key, obj, tx) => {
      if (!remote.has(tx)) markPending(kind, String(key ?? (obj as { id: string }).id));
    });
    t.hook("updating", (_mods, key, _obj, tx) => {
      if (!remote.has(tx)) markPending(kind, String(key));
    });
    t.hook("deleting", (key, _obj, tx) => {
      if (!remote.has(tx)) markPending(kind, String(key));
    });
  }
}

export function scheduleSync(delay = 1200): void {
  if (typeof window === "undefined") return;
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), delay);
}

async function context(user: Me): Promise<Ctx> {
  const [people, groups, categories, settings] = await Promise.all([db.people.toArray(), db.groups.toArray(), db.categories.toArray(), getSettings()]);
  return { me: user.userId, myName: settings.myName || user.name, people, groups, categories };
}

export async function applyRemote(docs: WireDoc[], user: Me, device: string): Promise<string[]> {
  const pending = readPending();
  const relevant = docs.filter((d) => !(d.device === device && d.updatedBy === user.userId) && pending[`${d.kind}:${d.id}`] === undefined);
  if (relevant.length === 0) return [];
  const touched: string[] = [];
  await db.transaction("rw", SYNCED.map((t) => db.table(t)), async (tx) => {
    remote.add(tx);
    const ctx = await context(user);
    for (const doc of relevant) {
      const applied = fromWire(doc, ctx);
      const table = db.table(applied.table);
      if (applied.newPeople.length) await db.people.bulkPut(applied.newPeople);
      if (applied.newCategories.length) await db.categories.bulkPut(applied.newCategories);
      touched.push(`${doc.kind}:${doc.id}`);
      if (!applied.record) {
        await table.delete(applied.id);
        continue;
      }
      if (doc.kind === "settings") {
        const current = (await db.settings.get("app")) as Settings | undefined;
        const device: Record<string, unknown> = {};
        for (const k of DEVICE_SETTINGS) if (current?.[k] !== undefined) device[k] = current[k];
        await table.put({ ...applied.record, ...device, id: "app" });
        continue;
      }
      if (doc.kind === "paymentId") {
        const current = await db.paymentIds.get(applied.id);
        await table.put({ ...applied.record, id: applied.id, qrImageBlob: current?.qrImageBlob });
        continue;
      }
      await table.put({ ...applied.record, id: applied.id });
    }
  });
  return touched;
}

async function pushProfile(): Promise<void> {
  const ids = await db.paymentIds.orderBy("sortOrder").toArray();
  const payIds: SharedPayId[] = ids.filter((p) => p.shared !== false).map((p) => ({ label: p.label, upiId: p.upiId, bankLabel: p.bankLabel }));
  const key = JSON.stringify(payIds);
  if (localStorage.getItem(PROFILE) === key) return;
  const me = await api<Me>("/api/me", { method: "PATCH", body: { payIds } });
  localStorage.setItem(PROFILE, key);
  setUser(me);
}

async function exchange(user: Me, docs: WireDoc[], onDocs?: (docs: WireDoc[]) => void): Promise<void> {
  const device = deviceId();
  let cursor = Number(localStorage.getItem(CURSOR) ?? 0);
  let page: PageKey | undefined;
  let sent = 0;
  for (;;) {
    const batch = docs.slice(sent, sent + 250);
    sent += batch.length;
    const res = await api<SyncResponse>("/api/sync", { body: { cursor, device, docs: batch, page } });
    onDocs?.(res.docs);
    await applyRemote(res.docs, user, device);
    if (res.activity.length) {
      await db.activity.bulkPut(res.activity);
      await updateBadge();
    }
    page = res.more ? res.page : undefined;
    if (!res.more && sent >= docs.length) {
      cursor = res.cursor;
      break;
    }
  }
  localStorage.setItem(CURSOR, String(cursor));
}

async function run(): Promise<void> {
  const user = account.get().user;
  if (!user || !navigator.onLine) return;
  account.set({ syncing: true });
  try {
    const snapshot = readPending();
    const keys = Object.keys(snapshot);
    const ctx = await context(user);
    const docs = await Promise.all(
      keys.map(async (key) => {
        const split = key.indexOf(":");
        const kind = key.slice(0, split) as DocKind;
        const id = key.slice(split + 1);
        const record = (await db.table(TABLE_OF[kind]).get(id)) as object | undefined;
        return toWire(kind, record, id, ctx);
      }),
    );
    await exchange(user, docs);
    const now = readPending();
    for (const key of keys) if (now[key] === snapshot[key]) delete now[key];
    writePending(now);
    await pushProfile();
    account.set({ syncing: false, lastSyncAt: Date.now(), error: undefined });
    if (Date.now() - friendsAt > 30000) await refreshFriends();
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      account.set({ syncing: false, expired: true, error: "Signed out on the server. Sign in again to keep syncing." });
      return;
    }
    account.set({ syncing: false, error: error instanceof Error ? error.message : "Sync failed" });
  }
}

export function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = run().finally(() => {
    running = null;
    if (again) {
      again = false;
      scheduleSync(300);
    }
  });
  return running;
}

export async function refreshFriends(): Promise<FriendInfo[]> {
  if (!account.get().user) return [];
  const list = await api<FriendInfo[]>("/api/friends");
  await storeFriends(list);
  return list;
}

export async function storeFriends(list: FriendInfo[]): Promise<void> {
  friendsAt = Date.now();
  await db.transaction("rw", db.friends, async () => {
    await db.friends.clear();
    await db.friends.bulkPut(list);
  });
}

export async function updateBadge(): Promise<void> {
  const seen = Number(localStorage.getItem("activity-seen") ?? 0);
  const unread = await db.activity.where("createdAt").above(seen).count();
  const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  if (unread > 0) await nav.setAppBadge?.(unread).catch(() => undefined);
  else await nav.clearAppBadge?.().catch(() => undefined);
}

export async function markActivitySeen(): Promise<void> {
  localStorage.setItem("activity-seen", String(Date.now()));
  await updateBadge();
}

async function afterSignIn(user: Me): Promise<void> {
  setUser(user);
  localStorage.removeItem(CURSOR);
  localStorage.removeItem(PROFILE);
  writePending({});
  const settings = await getSettings();
  if (!settings.myName) await updateSettings({ myName: user.name });
  const seen = new Set<string>();
  await exchange(user, [], (docs) => docs.forEach((d) => seen.add(`${d.kind}:${d.id}`)));
  const pending: Record<string, number> = {};
  for (const table of SYNCED) {
    const kind = KIND_OF[table];
    const keys = (await db.table(table).toCollection().primaryKeys()) as string[];
    for (const id of keys) if (!seen.has(`${kind}:${id}`)) pending[`${kind}:${id}`] = 1;
  }
  writePending(pending);
  await syncNow();
}

export async function signIn(mode: "login" | "signup", input: { username: string; password: string; name?: string }): Promise<void> {
  const user = await api<Me>(mode === "login" ? "/api/auth/login" : "/api/auth/signup", { body: input });
  await afterSignIn(user);
}

export async function signOut(): Promise<void> {
  await api("/api/auth/logout", { method: "POST", body: {} }).catch(() => undefined);
  setUser(null);
  writePending({});
  localStorage.removeItem(CURSOR);
  localStorage.removeItem(PROFILE);
  await db.friends.clear();
  await db.activity.clear();
  await updateBadge();
  account.set({ error: undefined, lastSyncAt: undefined });
}

export async function linkPerson(personId: string, friend: { userId: string; username: string }): Promise<void> {
  const person = await db.people.get(personId);
  if (!person) return;
  await db.people.put({ ...person, userId: friend.userId, username: friend.username, ref: undefined, guest: undefined });
  await touchPerson(personId);
}

export async function touchPerson(personId: string): Promise<void> {
  const [expenses, settlements, groups] = await Promise.all([db.expenses.toArray(), db.settlements.toArray(), db.groups.toArray()]);
  for (const e of expenses) if (e.paidBy === personId || e.splits.some((s) => s.personId === personId)) markPending("expense", e.id);
  for (const s of settlements) if (s.fromId === personId || s.toId === personId) markPending("settlement", s.id);
  for (const g of groups) if (g.memberIds.includes(personId)) markPending("group", g.id);
}

export async function touchGroup(groupId: string): Promise<void> {
  const [expenses, settlements] = await Promise.all([db.expenses.where("groupId").equals(groupId).toArray(), db.settlements.where("groupId").equals(groupId).toArray()]);
  for (const e of expenses) markPending("expense", e.id);
  for (const s of settlements) markPending("settlement", s.id);
}
