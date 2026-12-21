import type { Filter } from "mongodb";
import { formatINR } from "../money";
import { PRIVATE_KINDS, SHARED_KINDS, userRef, type Activity, type DocKind, type SyncRequest, type SyncResponse, type WireData, type WireDoc } from "../sync-types";
import { friendIds } from "./friends";
import { HttpError } from "./http";
import type { StoredDoc, UserDoc } from "./models";
import { collections } from "./mongo";
import type { Notice } from "./notify";

const KINDS = new Set<string>([...SHARED_KINDS, ...PRIVATE_KINDS]);
const SHARED = new Set<string>(SHARED_KINDS);
const PAGE = 1000;
const OVERLAP = 30000;

type Split = { personId: string; sharePaise: number };

function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

function text(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function splitsOf(data: WireData | null): Split[] {
  const raw = data?.splits;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((s) => (s && typeof s === "object" ? [{ personId: text((s as Split).personId), sharePaise: num((s as Split).sharePaise) }] : []));
}

export function expenseEffect(data: WireData | null, ref: string): number | null {
  if (!data) return null;
  const splits = splitsOf(data);
  const mine = splits.find((s) => s.personId === ref);
  const paidBy = text(data.paidBy);
  if (paidBy === ref) return splits.reduce((sum, s) => (s.personId === ref ? sum : sum + s.sharePaise), 0);
  return mine ? -mine.sharePaise : null;
}

function effectText(effect: number, data: WireData, names: Record<string, string>): string {
  if (effect > 0) return `You get back ${formatINR(effect)}`;
  if (effect < 0) return `You owe ${names[text(data.paidBy)] ?? "them"} ${formatINR(-effect)}`;
  return "Nothing owed either way";
}

function validDoc(raw: unknown): WireDoc | null {
  if (!raw || typeof raw !== "object") return null;
  const d = raw as Partial<WireDoc>;
  if (typeof d.id !== "string" || !d.id || d.id.length > 100 || typeof d.kind !== "string" || !KINDS.has(d.kind)) return null;
  const data = d.data && typeof d.data === "object" && !Array.isArray(d.data) ? d.data : null;
  if (JSON.stringify(data ?? {}).length > 200000) return null;
  return {
    id: d.id,
    kind: d.kind as DocKind,
    members: Array.isArray(d.members) ? d.members.filter((m): m is string => typeof m === "string").slice(0, 100) : [],
    names: d.names && typeof d.names === "object" ? Object.fromEntries(Object.entries(d.names).filter(([, v]) => typeof v === "string").slice(0, 200)) : {},
    data,
    deleted: Boolean(d.deleted) || !data,
  };
}

function describe(actor: UserDoc, before: StoredDoc | null, after: StoredDoc): Notice[] {
  const notices: Notice[] = [];
  const others = after.audience.filter((u) => u !== actor._id);
  const wasLive = Boolean(before && !before.deleted && before.data);
  const names = { ...(before?.names ?? {}), ...after.names };
  if (after.kind === "expense") {
    const data = after.data ?? before?.data ?? {};
    const title = text(data.title) || "an expense";
    const amount = formatINR(num(data.amountPaise));
    for (const userId of others) {
      const ref = userRef(userId);
      const was = wasLive ? expenseEffect(before?.data ?? null, ref) : null;
      const now = after.deleted ? null : expenseEffect(after.data, ref);
      const base = { userId, actor, ref: { kind: "expense" as const, id: after.id } };
      if (now !== null && was === null) {
        notices.push({ ...base, type: "expense_added", pref: "expenses", title: `${actor.name} added ${title} · ${amount}`, body: effectText(now, data, names), many: (n) => `${actor.name} added ${n} expenses` });
      } else if (now === null && was !== null) {
        notices.push({ ...base, type: "expense_deleted", pref: "expenses", title: `${actor.name} deleted ${title}`, body: `${amount} is no longer on your balance` });
      } else if (now !== null && was !== null && now !== was) {
        notices.push({ ...base, type: "expense_edited", pref: "expenses", title: `${actor.name} changed ${title}`, body: `${effectText(now, data, names)} (was ${formatINR(Math.abs(was))})`, many: (n) => `${actor.name} changed ${n} expenses` });
      }
    }
  }
  if (after.kind === "settlement" && !wasLive && !after.deleted && after.data) {
    const from = text(after.data.fromId);
    const to = text(after.data.toId);
    const loan = after.data.kind === "loan";
    for (const userId of others) {
      const ref = userRef(userId);
      if (ref !== from && ref !== to) continue;
      const who = (r: string) => (r === ref ? "you" : r === userRef(actor._id) ? actor.name : (names[r] ?? "someone"));
      const sentence = `${who(from)} ${loan ? "lent" : "paid"} ${who(to)} ${formatINR(num(after.data.amountPaise))}`;
      notices.push({
        userId,
        actor,
        type: "payment",
        pref: "payments",
        title: sentence.charAt(0).toUpperCase() + sentence.slice(1),
        body: from === userRef(actor._id) ? "Your balance has been updated" : `Recorded by ${actor.name}`,
        ref: { kind: "settlement", id: after.id },
      });
    }
  }
  if (after.kind === "group" && !after.deleted && after.data) {
    const previous = new Set(wasLive ? (before?.members ?? []) : []);
    for (const userId of after.members) {
      if (userId === actor._id || previous.has(userId)) continue;
      notices.push({
        userId,
        actor,
        type: "group_added",
        pref: "expenses",
        title: `${actor.name} added you to ${text(after.data.emoji)} ${text(after.data.name)}`.replace(/\s+/g, " "),
        body: "Everything added to this group is shared with all its members.",
        ref: { kind: "group", id: after.id },
      });
    }
  }
  return notices;
}

export async function handleSync(user: UserDoc, body: Record<string, unknown>): Promise<{ response: SyncResponse; notices: Notice[] }> {
  const request = body as Partial<SyncRequest>;
  const cursor = num(request.cursor);
  const device = text(request.device).slice(0, 64);
  if (!device) throw new HttpError(400, "Missing device");
  const incoming = (Array.isArray(request.docs) ? request.docs : []).slice(0, 300).map(validDoc).filter((d): d is WireDoc => d !== null);
  const { docs } = await collections();
  const startedAt = Date.now();
  const notices: Notice[] = [];
  let friends: Set<string> | null = null;

  for (const doc of incoming) {
    const shared = SHARED.has(doc.kind);
    const _id = shared ? doc.id : `${user._id}:${doc.kind}:${doc.id}`;
    const existing = await docs.findOne({ _id });
    if (existing && (existing.kind !== doc.kind || !existing.audience.includes(user._id))) continue;
    let members = [user._id];
    if (shared) {
      friends ??= new Set(await friendIds(user._id));
      const allowed = new Set([user._id, ...friends, ...(existing?.audience ?? [])]);
      const groupId = text(doc.data?.groupId);
      if (groupId) {
        const group = await docs.findOne({ _id: groupId, kind: "group" });
        if (group?.audience.includes(user._id)) for (const m of group.members) allowed.add(m);
      }
      members = doc.deleted && existing ? existing.members : [...new Set([user._id, ...doc.members.filter((m) => allowed.has(m))])];
    }
    const stored: StoredDoc = {
      _id,
      id: doc.id,
      kind: doc.kind,
      members,
      audience: [...new Set([...(existing?.audience ?? []), ...members])],
      names: doc.names,
      data: doc.deleted ? null : doc.data,
      deleted: doc.deleted,
      serverAt: Date.now(),
      createdBy: existing?.createdBy ?? user._id,
      updatedBy: user._id,
      device,
    };
    await docs.replaceOne({ _id }, stored, { upsert: true });
    if (shared) notices.push(...describe(user, existing, stored));
  }

  const page = request.page && typeof request.page.at === "number" && typeof request.page.id === "string" ? request.page : undefined;
  const filter: Filter<StoredDoc> = page
    ? { audience: user._id, $or: [{ serverAt: { $gt: page.at } }, { serverAt: page.at, _id: { $gt: page.id } }] }
    : { audience: user._id, serverAt: { $gt: Math.max(0, cursor - OVERLAP) } };
  const found = await docs.find(filter).sort({ serverAt: 1, _id: 1 }).limit(PAGE).toArray();
  const more = found.length === PAGE;
  const last = found[found.length - 1];

  const { activity } = await collections();
  const recent = page
    ? []
    : await activity
        .find({ userId: user._id, createdAt: { $gt: Math.max(Date.now() - 30 * 86400000, cursor - OVERLAP) } })
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray();

  const response: SyncResponse = {
    cursor: startedAt,
    more,
    page: more && last ? { at: last.serverAt, id: last._id } : undefined,
    docs: found.map((d) => ({ id: d.id, kind: d.kind, members: d.members, names: d.names, data: d.data, deleted: d.deleted, updatedBy: d.updatedBy, device: d.device, serverAt: d.serverAt })),
    activity: recent.map(
      (a): Activity => ({ id: a._id, type: a.type, actorId: a.actorId, actorName: a.actorName, title: a.title, body: a.body, ref: a.ref, createdAt: a.createdAt }),
    ),
  };
  return { response, notices };
}
