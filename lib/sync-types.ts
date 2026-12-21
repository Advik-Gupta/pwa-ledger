export const SHARED_KINDS = ["expense", "settlement", "group"] as const;
export const PRIVATE_KINDS = ["person", "category", "budget", "recurring", "paymentId", "settings"] as const;

export type SharedKind = (typeof SHARED_KINDS)[number];
export type PrivateKind = (typeof PRIVATE_KINDS)[number];
export type DocKind = SharedKind | PrivateKind;

export type WireData = Record<string, unknown>;

export type WireDoc = {
  id: string;
  kind: DocKind;
  members: string[];
  names: Record<string, string>;
  data: WireData | null;
  deleted: boolean;
  updatedBy?: string;
  device?: string;
  serverAt?: number;
};

export type PageKey = { at: number; id: string };

export type ActivityType =
  | "expense_added"
  | "expense_edited"
  | "expense_deleted"
  | "payment"
  | "group_added"
  | "friend_request"
  | "friend_accepted"
  | "reminder"
  | "weekly";

export type ActivityRef = { kind: "expense" | "settlement" | "group" | "user"; id: string };

export type Activity = {
  id: string;
  type: ActivityType;
  actorId?: string;
  actorName?: string;
  title: string;
  body: string;
  ref?: ActivityRef;
  createdAt: number;
};

export type SyncRequest = { cursor: number; device: string; docs: WireDoc[]; page?: PageKey };
export type SyncResponse = { cursor: number; docs: WireDoc[]; activity: Activity[]; more: boolean; page?: PageKey };

export type NotifyPrefs = {
  expenses: boolean;
  payments: boolean;
  reminders: boolean;
  friends: boolean;
  weekly: boolean;
  quiet: boolean;
};

export const DEFAULT_PREFS: NotifyPrefs = { expenses: true, payments: true, reminders: true, friends: true, weekly: true, quiet: true };

export type SharedPayId = { label: string; upiId: string; bankLabel: string };

export type PublicUser = { userId: string; username: string; name: string; color: string };

export type Me = PublicUser & {
  prefs: NotifyPrefs;
  payIds: SharedPayId[];
  phone?: string;
  email?: string;
  age?: number;
  findable: boolean;
  admin: boolean;
};

export type FriendStatus = "accepted" | "incoming" | "outgoing";

export type FriendInfo = PublicUser & { status: FriendStatus; payIds: SharedPayId[]; since: number; lastRemindedAt?: number };

export type SearchResult = PublicUser & { status?: FriendStatus };

export type ContactMatch = SearchResult & { phone: string };

export type Availability = "ok" | "taken" | "invalid";

export const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;

export function userRef(userId: string): string {
  return `u:${userId}`;
}

export function refUserId(ref: string): string | undefined {
  return ref.startsWith("u:") ? ref.slice(2) : undefined;
}
