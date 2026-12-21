import { MongoClient, type Db } from "mongodb";
import type { ActivityDoc, CounterDoc, DailyDoc, FriendshipDoc, PushSubDoc, SessionDoc, StoredDoc, UserDoc } from "./models";

const cache = globalThis as unknown as { __ledgerDb?: Promise<Db> };

async function connect(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  const client = new MongoClient(uri, { maxPoolSize: 10 });
  await client.connect();
  const db = client.db(process.env.MONGODB_DB ?? "ledger");
  await Promise.all([
    db.collection("users").createIndex({ username: 1 }, { unique: true }),
    db.collection("users").createIndex({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: "string" } } }),
    db.collection("users").createIndex({ createdAt: 1 }),
    db.collection("daily").createIndex({ day: 1 }),
    db.collection("daily").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("docs").createIndex({ audience: 1, serverAt: 1, _id: 1 }),
    db.collection("friendships").createIndex({ users: 1 }),
    db.collection("activity").createIndex({ userId: 1, createdAt: 1 }),
    db.collection("activity").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("pushSubs").createIndex({ userId: 1 }),
  ]);
  return db;
}

export function getDb(): Promise<Db> {
  cache.__ledgerDb ??= connect().catch((error: unknown) => {
    cache.__ledgerDb = undefined;
    throw error;
  });
  return cache.__ledgerDb;
}

export async function collections() {
  const db = await getDb();
  return {
    users: db.collection<UserDoc>("users"),
    sessions: db.collection<SessionDoc>("sessions"),
    friendships: db.collection<FriendshipDoc>("friendships"),
    docs: db.collection<StoredDoc>("docs"),
    activity: db.collection<ActivityDoc>("activity"),
    pushSubs: db.collection<PushSubDoc>("pushSubs"),
    daily: db.collection<DailyDoc>("daily"),
    counters: db.collection<CounterDoc>("counters"),
  };
}
