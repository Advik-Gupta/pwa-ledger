import type { CounterName, UserDoc } from "./models";
import { collections } from "./mongo";

export function istDay(at = Date.now()): string {
  return new Date(at + 330 * 60000).toISOString().slice(0, 10);
}

export async function count(name: CounterName, by = 1): Promise<void> {
  if (by <= 0) return;
  const day = istDay();
  const { counters } = await collections();
  await counters.updateOne({ _id: day }, { $inc: { [name]: by }, $setOnInsert: { day } }, { upsert: true });
}

export async function markSeen(user: UserDoc): Promise<void> {
  const now = Date.now();
  if (user.lastSeenAt && now - user.lastSeenAt < 10 * 60000 && istDay(user.lastSeenAt) === istDay(now)) return;
  const day = istDay(now);
  const { users, daily } = await collections();
  await Promise.all([
    users.updateOne({ _id: user._id }, { $set: { lastSeenAt: now } }),
    daily.updateOne({ _id: `${day}|${user._id}` }, { $setOnInsert: { day, userId: user._id, expiresAt: new Date(now + 400 * 86400000) } }, { upsert: true }),
  ]);
}

export function adminPhone(): string | undefined {
  const raw = process.env.ADMIN_PHONE?.trim();
  if (!raw) return undefined;
  const digits = raw.replace(/\D/g, "");
  if (raw.startsWith("+")) return `+${digits}`;
  return digits.length === 10 ? `+91${digits}` : `+${digits}`;
}

export function isAdmin(user: Pick<UserDoc, "phone">): boolean {
  const admin = adminPhone();
  return Boolean(admin && user.phone && user.phone === admin);
}
