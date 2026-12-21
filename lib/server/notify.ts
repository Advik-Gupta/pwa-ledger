import { randomUUID } from "node:crypto";
import { sendNotification, setVapidDetails } from "web-push";
import { DEFAULT_PREFS, type ActivityRef, type ActivityType, type NotifyPrefs } from "../sync-types";
import type { UserDoc } from "./models";
import { collections } from "./mongo";
import { count } from "./usage";

export type Notice = {
  userId: string;
  type: ActivityType;
  pref: keyof NotifyPrefs;
  actor?: UserDoc;
  title: string;
  body: string;
  ref?: ActivityRef;
  many?: (count: number) => string;
};

let configured: boolean | null = null;

function configure(): boolean {
  if (configured !== null) return configured;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  configured = Boolean(publicKey && privateKey);
  if (publicKey && privateKey) setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:admin@example.com", publicKey, privateKey);
  return configured;
}

export function isQuietHours(now = Date.now()): boolean {
  const minutes = (Math.floor(now / 60000) + 330) % 1440;
  return minutes >= 22 * 60 || minutes < 8 * 60;
}

function urlFor(ref?: ActivityRef): string {
  return ref ? `/?open=${ref.kind}:${ref.id}` : "/?open=activity";
}

export async function sendPush(userId: string, payload: { title: string; body: string; tag: string; url: string }): Promise<void> {
  if (!configure()) return;
  const { pushSubs } = await collections();
  const subs = await pushSubs.find({ userId }).toArray();
  let sent = 0;
  await Promise.all(
    subs.map(async (sub) => {
      try {
        await sendNotification(sub.subscription, JSON.stringify(payload), { TTL: 86400, urgency: "normal" });
        sent += 1;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await pushSubs.deleteOne({ _id: sub._id });
      }
    }),
  );
  await count("pushes", sent);
}

export async function deliver(notices: Notice[]): Promise<void> {
  if (notices.length === 0) return;
  const { activity, users } = await collections();
  const now = Date.now();
  await activity.insertMany(
    notices.map((n) => ({
      _id: randomUUID(),
      userId: n.userId,
      type: n.type,
      actorId: n.actor?._id,
      actorName: n.actor?.name,
      title: n.title,
      body: n.body,
      ref: n.ref,
      createdAt: now,
      expiresAt: new Date(now + 90 * 86400000),
    })),
  );
  if (!configure()) return;
  const recipients = await users.find({ _id: { $in: [...new Set(notices.map((n) => n.userId))] } }).toArray();
  const byId = new Map(recipients.map((u) => [u._id, u]));
  const buckets = new Map<string, Notice[]>();
  for (const n of notices) {
    const key = `${n.userId}|${n.type}|${n.actor?._id ?? ""}`;
    buckets.set(key, [...(buckets.get(key) ?? []), n]);
  }
  await Promise.all(
    [...buckets.values()].map(async (list) => {
      const latest = list[list.length - 1];
      const user = byId.get(latest.userId);
      if (!user) return;
      const prefs = { ...DEFAULT_PREFS, ...user.prefs };
      if (!prefs[latest.pref]) return;
      if (prefs.quiet && isQuietHours(now) && latest.type !== "reminder") return;
      const many = latest.many;
      const count = many ? await activity.countDocuments({ userId: latest.userId, type: latest.type, actorId: latest.actor?._id, createdAt: { $gt: now - 30 * 60000 } }) : 1;
      const bundled = count > 1 && many ? many(count) : null;
      await sendPush(latest.userId, {
        title: bundled ?? latest.title,
        body: bundled ? `Latest: ${latest.title}` : latest.body,
        tag: `${latest.type}-${latest.actor?._id ?? "app"}`,
        url: bundled ? "/?open=activity" : urlFor(latest.ref),
      });
    }),
  );
}
