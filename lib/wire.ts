import { PERSON_COLORS } from "./db-colors";
import { PRIVATE_KINDS, refUserId, userRef, type DocKind, type WireData, type WireDoc } from "./sync-types";
import { ME, type Category, type Expense, type Group, type Item, type Person, type Settlement } from "./types";

export const TABLE_OF = {
  expense: "expenses",
  settlement: "settlements",
  group: "groups",
  person: "people",
  category: "categories",
  budget: "budgets",
  recurring: "recurring",
  paymentId: "paymentIds",
  settings: "settings",
} as const satisfies Record<DocKind, string>;

export type SyncedTable = (typeof TABLE_OF)[DocKind];

export const KIND_OF = Object.fromEntries(Object.entries(TABLE_OF).map(([k, t]) => [t, k])) as Record<SyncedTable, DocKind>;

export const DEVICE_SETTINGS = ["pinHash", "pinSalt", "pinLength", "lockAfterMin", "lastBackupAt", "installedAt", "hintDismissed"] as const;

const PRIVATE = new Set<string>(PRIVATE_KINDS);

export type Ctx = { me: string; myName: string; people: Person[]; groups: Group[]; categories: Category[] };

function personOf(id: string, ctx: Ctx): Person | undefined {
  return ctx.people.find((p) => p.id === id);
}

export function refOf(id: string, ctx: Ctx): string {
  if (id === ME) return userRef(ctx.me);
  const p = personOf(id, ctx);
  if (p?.userId) return userRef(p.userId);
  return p?.ref ?? `g:${ctx.me}:${id}`;
}

function nameOf(id: string, ctx: Ctx): string {
  if (id === ME) return ctx.myName;
  return personOf(id, ctx)?.name ?? "Someone";
}

function remapKeys(input: Record<string, number> | undefined, f: (k: string) => string): Record<string, number> | undefined {
  if (!input) return undefined;
  return Object.fromEntries(Object.entries(input).map(([k, v]) => [f(k), v]));
}

function stripUndefined(input: Record<string, unknown>): WireData {
  return Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined));
}

function finish(kind: DocKind, id: string, data: WireData, ids: string[], ctx: Ctx, extraMembers: string[] = []): WireDoc {
  const names: Record<string, string> = {};
  const members = new Set([ctx.me, ...extraMembers]);
  for (const pid of ids) {
    const ref = refOf(pid, ctx);
    names[ref] = nameOf(pid, ctx);
    const user = refUserId(ref);
    if (user) members.add(user);
  }
  return { id, kind, members: [...members], names, data: stripUndefined(data), deleted: false };
}

function groupMembers(groupId: string | undefined, ctx: Ctx): string[] {
  const group = groupId ? ctx.groups.find((g) => g.id === groupId) : undefined;
  if (!group) return [];
  return group.memberIds.map((m) => refUserId(refOf(m, ctx))).filter((u): u is string => Boolean(u));
}

export function toWire(kind: DocKind, record: object | undefined, id: string, ctx: Ctx): WireDoc {
  if (!record) return { id, kind, members: [ctx.me], names: {}, data: null, deleted: true };
  if (PRIVATE.has(kind)) {
    const data: Record<string, unknown> = { ...record };
    if (kind === "settings") for (const k of DEVICE_SETTINGS) delete data[k];
    if (kind === "paymentId") delete data.qrImageBlob;
    return { id, kind, members: [ctx.me], names: {}, data: stripUndefined(data), deleted: false };
  }
  const r = (pid: string) => refOf(pid, ctx);
  if (kind === "expense") {
    const e = record as Expense;
    const category = ctx.categories.find((c) => c.id === e.categoryId);
    const addedBy = e.addedBy ?? ME;
    const ids = [e.paidBy, addedBy, ...e.splits.map((s) => s.personId)];
    const data = {
      ...e,
      paidBy: r(e.paidBy),
      addedBy: r(addedBy),
      splits: e.splits.map((s) => ({ personId: r(s.personId), sharePaise: s.sharePaise })),
      splitInput: remapKeys(e.splitInput, r),
      items: e.items?.map((it): Item => ({ ...it, weights: remapKeys(it.weights, r) ?? {} })),
      category: category ? { name: category.name, emoji: category.emoji, color: category.color, kind: category.kind } : undefined,
    };
    return finish(kind, id, data, ids, ctx, e.splitType === "none" ? [] : groupMembers(e.groupId, ctx));
  }
  if (kind === "settlement") {
    const s = record as Settlement;
    return finish(kind, id, { ...s, fromId: r(s.fromId), toId: r(s.toId) }, [s.fromId, s.toId], ctx, groupMembers(s.groupId, ctx));
  }
  const g = record as Group;
  const ids = [ME, ...g.memberIds];
  const { memberIds, ...rest } = g;
  return finish(kind, id, { ...rest, memberRefs: [ME, ...memberIds].map(r) }, ids, ctx);
}

export type Applied = {
  table: SyncedTable;
  id: string;
  record: Record<string, unknown> | null;
  newPeople: Person[];
  newCategories: Category[];
};

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

export function localIdFor(ref: string, name: string | undefined, ctx: Ctx, created: Person[]): string {
  const user = refUserId(ref);
  if (user === ctx.me) return ME;
  if (user) {
    const found = ctx.people.find((p) => p.userId === user);
    if (found) return found.id;
  } else {
    const [, owner, localId] = ref.split(":");
    if (owner === ctx.me && localId) {
      if (ctx.people.some((p) => p.id === localId)) return localId;
    } else {
      const found = ctx.people.find((p) => p.ref === ref || p.id === ref);
      if (found) return found.id;
    }
  }
  const [, owner, localId] = ref.split(":");
  const person: Person = {
    id: user || owner !== ctx.me || !localId ? ref : localId,
    name: name || "Friend",
    color: PERSON_COLORS[ctx.people.length % PERSON_COLORS.length],
    userId: user,
    ref: user ? undefined : ref,
    guest: user ? undefined : owner !== ctx.me,
    createdAt: Date.now(),
    archived: false,
  };
  ctx.people.push(person);
  created.push(person);
  return person.id;
}

export function fromWire(doc: WireDoc, ctx: Ctx): Applied {
  const table = TABLE_OF[doc.kind];
  const base = { table, id: doc.id, newPeople: [] as Person[], newCategories: [] as Category[] };
  if (doc.deleted || !doc.data || (!PRIVATE.has(doc.kind) && !doc.members.includes(ctx.me))) return { ...base, record: null };
  if (PRIVATE.has(doc.kind)) return { ...base, record: { ...doc.data } };
  const created: Person[] = [];
  const l = (ref: unknown) => localIdFor(str(ref), doc.names[str(ref)], ctx, created);
  const d = doc.data;
  if (doc.kind === "expense") {
    const { category, ...rest } = d as WireData & { category?: { name: string; emoji: string; color: string; kind: Category["kind"] } };
    const splits = (Array.isArray(rest.splits) ? rest.splits : []) as { personId: string; sharePaise: number }[];
    const items = Array.isArray(rest.items) ? (rest.items as Item[]) : undefined;
    const record = {
      ...rest,
      paidBy: l(rest.paidBy),
      addedBy: l(rest.addedBy),
      splits: splits.map((s) => ({ personId: l(s.personId), sharePaise: Number(s.sharePaise) || 0 })),
      splitInput: remapKeys(rest.splitInput as Record<string, number> | undefined, l),
      items: items?.map((it) => ({ ...it, weights: remapKeys(it.weights, l) ?? {} })),
    };
    const categoryId = str(rest.categoryId);
    const newCategories: Category[] =
      category && categoryId && !ctx.categories.some((c) => c.id === categoryId)
        ? [{ id: categoryId, name: category.name, emoji: category.emoji, color: category.color, kind: category.kind === "income" ? "income" : "expense", sortOrder: 60 + ctx.categories.length }]
        : [];
    ctx.categories.push(...newCategories);
    return { ...base, record: stripUndefined(record), newPeople: created, newCategories };
  }
  if (doc.kind === "settlement") {
    return { ...base, record: { ...d, fromId: l(d.fromId), toId: l(d.toId) }, newPeople: created };
  }
  const { memberRefs, ...rest } = d as WireData & { memberRefs?: string[] };
  const memberIds = (Array.isArray(memberRefs) ? memberRefs : []).map(l).filter((m) => m !== ME);
  return { ...base, record: { ...rest, memberIds }, newPeople: created };
}
