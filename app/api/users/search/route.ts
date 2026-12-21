import type { NextRequest } from "next/server";
import { publicUser, requireUser } from "@/lib/server/auth";
import { statusFor } from "@/lib/server/friends";
import { handle } from "@/lib/server/http";
import { collections } from "@/lib/server/mongo";
import { looksLikePhone, normalizePhone } from "@/lib/phone";
import type { SearchResult } from "@/lib/sync-types";

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const GET = handle(async (request: NextRequest) => {
  const me = await requireUser();
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().replace(/^@/, "").slice(0, 40);
  if (q.length < 2) return Response.json([]);
  const { users, friendships } = await collections();
  const phone = looksLikePhone(q) ? normalizePhone(q) : null;
  const found = phone
    ? await users.find({ _id: { $ne: me._id }, phone, findable: { $ne: false } }).limit(1).toArray()
    : await users
        .find({ _id: { $ne: me._id }, $or: [{ username: { $regex: `^${escape(q.toLowerCase())}` } }, { name: { $regex: escape(q), $options: "i" } }] })
        .limit(15)
        .toArray();
  found.sort((a, b) => Number(b.username === q.toLowerCase()) - Number(a.username === q.toLowerCase()) || a.username.localeCompare(b.username));
  const links = await friendships.find({ users: me._id }).toArray();
  const status = new Map(links.map((f) => [f.users.find((u) => u !== me._id) ?? "", statusFor(f, me._id)]));
  return Response.json(found.map((u): SearchResult => ({ ...publicUser(u), status: status.get(u._id) })));
});
