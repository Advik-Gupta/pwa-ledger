import type { NextRequest } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { handle, HttpError } from "@/lib/server/http";
import { collections, getDb } from "@/lib/server/mongo";
import { istDay, isAdmin } from "@/lib/server/usage";
import type { AdminCollection, AdminReport, AdminUser } from "@/lib/admin-types";

const DAY = 86400000;

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function lastDays(n: number): string[] {
  const now = Date.now();
  return Array.from({ length: n }, (_, i) => istDay(now - (n - 1 - i) * DAY));
}

async function distinctUsers(since: string): Promise<number> {
  const { daily } = await collections();
  const [row] = await daily.aggregate<{ n: number }>([{ $match: { day: { $gte: since } } }, { $group: { _id: "$userId" } }, { $count: "n" }]).toArray();
  return row?.n ?? 0;
}

export const GET = handle(async (request: NextRequest) => {
  const me = await requireUser();
  if (!isAdmin(me)) throw new HttpError(404, "Not found");
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 40);
  const db = await getDb();
  const { users, sessions, friendships, docs, activity, pushSubs, daily, counters } = await collections();
  const now = Date.now();
  const days = lastDays(30);
  const today = days[days.length - 1];

  const [
    totalUsers,
    new1,
    new7,
    new30,
    withEmail,
    withAge,
    active1,
    active7,
    active30,
    signupRows,
    activeRows,
    counterRows,
    kindRows,
    money,
    tripCount,
    accepted,
    pending,
    pushRows,
    activity7,
    liveSessions,
    ages,
  ] = await Promise.all([
    users.countDocuments(),
    users.countDocuments({ createdAt: { $gte: now - DAY } }),
    users.countDocuments({ createdAt: { $gte: now - 7 * DAY } }),
    users.countDocuments({ createdAt: { $gte: now - 30 * DAY } }),
    users.countDocuments({ email: { $type: "string" } }),
    users.countDocuments({ age: { $exists: true } }),
    distinctUsers(today),
    distinctUsers(days[days.length - 7]),
    distinctUsers(days[0]),
    users
      .aggregate<{ _id: string; n: number }>([
        { $match: { createdAt: { $gte: now - 31 * DAY } } },
        { $group: { _id: { $dateToString: { date: { $toDate: "$createdAt" }, format: "%Y-%m-%d", timezone: "Asia/Kolkata" } }, n: { $sum: 1 } } },
      ])
      .toArray(),
    daily.aggregate<{ _id: string; n: number }>([{ $match: { day: { $gte: days[0] } } }, { $group: { _id: "$day", n: { $sum: 1 } } }]).toArray(),
    counters.find({ day: { $gte: days[0] } }).toArray(),
    docs.aggregate<{ _id: string; live: number; deleted: number }>([{ $group: { _id: "$kind", live: { $sum: { $cond: ["$deleted", 0, 1] } }, deleted: { $sum: { $cond: ["$deleted", 1, 0] } } } }]).toArray(),
    docs
      .aggregate<{ total: number; n: number; shared: number }>([
        { $match: { kind: "expense", deleted: false } },
        { $group: { _id: null, total: { $sum: "$data.amountPaise" }, n: { $sum: 1 }, shared: { $sum: { $cond: [{ $gt: [{ $size: "$members" }, 1] }, 1, 0] } } } },
      ])
      .toArray(),
    docs.countDocuments({ kind: "group", deleted: false, "data.kind": "trip" }),
    friendships.countDocuments({ status: "accepted" }),
    friendships.countDocuments({ status: "pending" }),
    pushSubs.aggregate<{ subs: number; users: number }>([{ $group: { _id: "$userId", n: { $sum: 1 } } }, { $group: { _id: null, subs: { $sum: "$n" }, users: { $sum: 1 } } }]).toArray(),
    activity.countDocuments({ createdAt: { $gte: now - 7 * DAY } }),
    sessions.countDocuments({ expiresAt: { $gt: new Date() } }),
    users.aggregate<{ _id: string; n: number }>([
      { $match: { age: { $exists: true } } },
      { $bucket: { groupBy: "$age", boundaries: [13, 18, 25, 35, 45, 60, 111], default: "other", output: { n: { $sum: 1 } } } },
    ]).toArray(),
  ]);

  const filter = q
    ? { $or: [{ username: { $regex: escape(q.toLowerCase()) } }, { name: { $regex: escape(q), $options: "i" } }, { phone: { $regex: escape(q.replace(/\s/g, "")) } }, { email: { $regex: escape(q.toLowerCase()) } }] }
    : {};
  const list = await users
    .find(filter, { projection: { passHash: 0, passSalt: 0 } })
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();
  const ids = list.map((u) => u._id);
  const [docCounts, friendCounts, pushUsers] = await Promise.all([
    docs.aggregate<{ _id: string; n: number }>([{ $match: { createdBy: { $in: ids }, deleted: false } }, { $group: { _id: "$createdBy", n: { $sum: 1 } } }]).toArray(),
    friendships.aggregate<{ _id: string; n: number }>([{ $match: { users: { $in: ids }, status: "accepted" } }, { $unwind: "$users" }, { $match: { users: { $in: ids } } }, { $group: { _id: "$users", n: { $sum: 1 } } }]).toArray(),
    pushSubs.distinct("userId", { userId: { $in: ids } }),
  ]);
  const docsBy = new Map(docCounts.map((r) => [r._id, r.n]));
  const friendsBy = new Map(friendCounts.map((r) => [r._id, r.n]));
  const pushSet = new Set(pushUsers);

  const stats = (await db.command({ dbStats: 1 })) as { dataSize?: number; storageSize?: number; indexSize?: number; objects?: number; collections?: number; totalSize?: number; fsUsedSize?: number };
  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name).sort();
  const perCollection: AdminCollection[] = await Promise.all(
    names.map(async (name) => {
      try {
        const [row] = await db
          .collection(name)
          .aggregate<{ storageStats: { size: number; count: number; storageSize: number; totalIndexSize: number; avgObjSize?: number } }>([{ $collStats: { storageStats: {} } }])
          .toArray();
        const s = row?.storageStats;
        return { name, count: s?.count ?? 0, size: s?.size ?? 0, storage: s?.storageSize ?? 0, indexes: s?.totalIndexSize ?? 0, avg: s?.avgObjSize ?? 0 };
      } catch {
        return { name, count: await db.collection(name).estimatedDocumentCount(), size: 0, storage: 0, indexes: 0, avg: 0 };
      }
    }),
  );

  const signupBy = new Map(signupRows.map((r) => [r._id, r.n]));
  const activeBy = new Map(activeRows.map((r) => [r._id, r.n]));
  const counterBy = new Map(counterRows.map((r) => [r.day, r]));
  const sum = (k: "syncs" | "pushes" | "reminders" | "logins" | "contactImports", from: number) => days.slice(from).reduce((s, d) => s + (counterBy.get(d)?.[k] ?? 0), 0);
  const limitMb = Number(process.env.MONGODB_STORAGE_LIMIT_MB ?? 512);

  const report: AdminReport = {
    generatedAt: now,
    users: { total: totalUsers, new1, new7, new30, withEmail, withAge, active1, active7, active30, liveSessions },
    series: days.map((day) => ({
      day,
      signups: signupBy.get(day) ?? 0,
      active: activeBy.get(day) ?? 0,
      syncs: counterBy.get(day)?.syncs ?? 0,
      pushes: counterBy.get(day)?.pushes ?? 0,
    })),
    usage: {
      syncs7: sum("syncs", 23),
      pushes7: sum("pushes", 23),
      reminders7: sum("reminders", 23),
      logins7: sum("logins", 23),
      contactImports30: sum("contactImports", 0),
      activity7,
      pushUsers: pushRows[0]?.users ?? 0,
      pushSubs: pushRows[0]?.subs ?? 0,
    },
    content: {
      kinds: kindRows.map((r) => ({ kind: r._id, live: r.live, deleted: r.deleted })).sort((a, b) => b.live - a.live),
      expenses: money[0]?.n ?? 0,
      sharedExpenses: money[0]?.shared ?? 0,
      trackedPaise: money[0]?.total ?? 0,
      trips: tripCount,
      friendships: accepted,
      pendingRequests: pending,
    },
    ages: ages.map((a) => ({ bucket: String(a._id), n: a.n })),
    storage: {
      dataSize: stats.dataSize ?? 0,
      storageSize: stats.storageSize ?? 0,
      indexSize: stats.indexSize ?? 0,
      totalSize: stats.totalSize ?? (stats.storageSize ?? 0) + (stats.indexSize ?? 0),
      objects: stats.objects ?? 0,
      limitBytes: limitMb * 1024 * 1024,
      collections: perCollection.sort((a, b) => b.storage + b.indexes - (a.storage + a.indexes)),
    },
    list: list.map(
      (u): AdminUser => ({
        userId: u._id,
        name: u.name,
        username: u.username,
        phone: u.phone,
        email: u.email,
        age: u.age,
        color: u.color,
        createdAt: u.createdAt,
        lastSeenAt: u.lastSeenAt,
        docs: docsBy.get(u._id) ?? 0,
        friends: friendsBy.get(u._id) ?? 0,
        push: pushSet.has(u._id),
        admin: isAdmin(u),
      }),
    ),
    server: {
      node: process.version,
      region: process.env.VERCEL_REGION ?? "local",
      database: db.databaseName,
      pushReady: Boolean(process.env.VAPID_PRIVATE_KEY && process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY),
      cronReady: Boolean(process.env.CRON_SECRET),
    },
  };
  return Response.json(report);
});
