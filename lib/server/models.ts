import type { ActivityRef, ActivityType, DocKind, NotifyPrefs, SharedPayId, WireData } from "../sync-types";

export type UserDoc = {
  _id: string;
  username: string;
  name: string;
  color: string;
  passHash: string;
  passSalt: string;
  createdAt: number;
  prefs: NotifyPrefs;
  payIds: SharedPayId[];
  failedLogins?: number;
  lockedUntil?: number;
  phone?: string;
  email?: string;
  age?: number;
  findable?: boolean;
  lastSeenAt?: number;
};

export type DailyDoc = { _id: string; day: string; userId: string; expiresAt: Date };

export type CounterName = "signups" | "logins" | "syncs" | "pushes" | "reminders" | "contactImports";

export type CounterDoc = { _id: string; day: string } & Partial<Record<CounterName, number>>;

export type SessionDoc = { _id: string; userId: string; createdAt: number; expiresAt: Date };

export type FriendshipDoc = {
  _id: string;
  users: string[];
  status: "pending" | "accepted";
  requestedBy: string;
  createdAt: number;
  acceptedAt?: number;
  reminded?: Record<string, number>;
};

export type StoredDoc = {
  _id: string;
  id: string;
  kind: DocKind;
  members: string[];
  audience: string[];
  names: Record<string, string>;
  data: WireData | null;
  deleted: boolean;
  serverAt: number;
  createdBy: string;
  updatedBy: string;
  device: string;
};

export type ActivityDoc = {
  _id: string;
  userId: string;
  type: ActivityType;
  actorId?: string;
  actorName?: string;
  title: string;
  body: string;
  ref?: ActivityRef;
  createdAt: number;
  expiresAt: Date;
};

export type PushSubscriptionJSON = { endpoint: string; keys: { p256dh: string; auth: string } };

export type PushSubDoc = { _id: string; userId: string; subscription: PushSubscriptionJSON; createdAt: number };
