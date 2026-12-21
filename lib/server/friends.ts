import type { FriendInfo, FriendStatus } from "../sync-types";
import { publicUser } from "./auth";
import { HttpError } from "./http";
import type { FriendshipDoc, UserDoc } from "./models";
import { collections } from "./mongo";
import { deliver } from "./notify";

export function pairId(a: string, b: string): string {
  return [a, b].sort().join("|");
}

export function statusFor(f: FriendshipDoc, me: string): FriendStatus {
  if (f.status === "accepted") return "accepted";
  return f.requestedBy === me ? "outgoing" : "incoming";
}

export async function friendIds(userId: string): Promise<string[]> {
  const { friendships } = await collections();
  const list = await friendships.find({ users: userId, status: "accepted" }).toArray();
  return list.map((f) => f.users.find((u) => u !== userId) ?? "").filter(Boolean);
}

export async function listFriends(me: UserDoc): Promise<FriendInfo[]> {
  const { friendships, users } = await collections();
  const list = await friendships.find({ users: me._id }).toArray();
  const others = await users.find({ _id: { $in: list.map((f) => f.users.find((u) => u !== me._id) ?? "") } }).toArray();
  const byId = new Map(others.map((u) => [u._id, u]));
  return list.flatMap((f) => {
    const other = byId.get(f.users.find((u) => u !== me._id) ?? "");
    if (!other) return [];
    const status = statusFor(f, me._id);
    return [{ ...publicUser(other), status, payIds: status === "accepted" ? (other.payIds ?? []) : [], since: f.acceptedAt ?? f.createdAt, lastRemindedAt: f.reminded?.[me._id] }];
  });
}

async function accept(me: UserDoc, other: UserDoc, f: FriendshipDoc): Promise<void> {
  const { friendships } = await collections();
  await friendships.updateOne({ _id: f._id }, { $set: { status: "accepted", acceptedAt: Date.now() } });
  await deliver([
    { userId: other._id, type: "friend_accepted", pref: "friends", actor: me, title: `${me.name} accepted your request`, body: `You and @${me.username} can now split expenses.`, ref: { kind: "user", id: me._id } },
  ]);
}

export async function requestFriend(me: UserDoc, targetId: string): Promise<FriendStatus> {
  if (targetId === me._id) throw new HttpError(400, "That is you");
  const { friendships, users } = await collections();
  const other = await users.findOne({ _id: targetId });
  if (!other) throw new HttpError(404, "No one with that username");
  const id = pairId(me._id, other._id);
  const existing = await friendships.findOne({ _id: id });
  if (existing?.status === "accepted") return "accepted";
  if (existing && existing.requestedBy === other._id) {
    await accept(me, other, existing);
    return "accepted";
  }
  if (existing) return "outgoing";
  await friendships.insertOne({ _id: id, users: [me._id, other._id], status: "pending", requestedBy: me._id, createdAt: Date.now() });
  await deliver([
    { userId: other._id, type: "friend_request", pref: "friends", actor: me, title: `${me.name} wants to add you`, body: `@${me.username} sent you a friend request on Pocket Ledger.`, ref: { kind: "user", id: me._id } },
  ]);
  return "outgoing";
}

export async function respondFriend(me: UserDoc, targetId: string, yes: boolean): Promise<void> {
  const { friendships, users } = await collections();
  const f = await friendships.findOne({ _id: pairId(me._id, targetId) });
  if (!f || f.status !== "pending" || f.requestedBy === me._id) throw new HttpError(404, "No request from them");
  const other = await users.findOne({ _id: targetId });
  if (!other) throw new HttpError(404, "That account is gone");
  if (yes) await accept(me, other, f);
  else await friendships.deleteOne({ _id: f._id });
}

export async function removeFriend(me: UserDoc, targetId: string): Promise<void> {
  const { friendships } = await collections();
  await friendships.deleteOne({ _id: pairId(me._id, targetId) });
}
