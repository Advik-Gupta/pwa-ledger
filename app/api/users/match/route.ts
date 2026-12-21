import { publicUser, requireUser } from "@/lib/server/auth";
import { statusFor } from "@/lib/server/friends";
import { handle, HttpError, readJson } from "@/lib/server/http";
import { collections } from "@/lib/server/mongo";
import { count } from "@/lib/server/usage";
import { normalizePhone } from "@/lib/phone";
import type { ContactMatch } from "@/lib/sync-types";

export const POST = handle(async (request: Request) => {
  const me = await requireUser();
  const body = await readJson(request);
  if (!Array.isArray(body.phones)) throw new HttpError(400, "Expected a list of numbers");
  const phones = [...new Set(body.phones.slice(0, 5000).map((p) => (typeof p === "string" ? normalizePhone(p) : null)).filter((p): p is string => Boolean(p)))];
  if (phones.length === 0) return Response.json([]);
  const { users, friendships } = await collections();
  const found = await users.find({ phone: { $in: phones }, _id: { $ne: me._id }, findable: { $ne: false } }).limit(1000).toArray();
  const links = await friendships.find({ users: me._id }).toArray();
  const status = new Map(links.map((f) => [f.users.find((u) => u !== me._id) ?? "", statusFor(f, me._id)]));
  await count("contactImports");
  return Response.json(found.map((u): ContactMatch => ({ ...publicUser(u), status: status.get(u._id), phone: u.phone ?? "" })));
});
