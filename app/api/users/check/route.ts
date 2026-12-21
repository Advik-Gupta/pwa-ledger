import type { NextRequest } from "next/server";
import { handle } from "@/lib/server/http";
import { collections } from "@/lib/server/mongo";
import { normalizePhone } from "@/lib/phone";
import { USERNAME_RE, type Availability } from "@/lib/sync-types";

export const GET = handle(async (request: NextRequest) => {
  const params = request.nextUrl.searchParams;
  const { users } = await collections();
  const out: { username?: Availability; phone?: Availability } = {};
  const username = params.get("username");
  if (username !== null) {
    const u = username.trim().toLowerCase().replace(/^@/, "");
    out.username = !USERNAME_RE.test(u) ? "invalid" : (await users.findOne({ username: u }, { projection: { _id: 1 } })) ? "taken" : "ok";
  }
  const rawPhone = params.get("phone");
  if (rawPhone !== null) {
    const phone = normalizePhone(rawPhone);
    out.phone = !phone ? "invalid" : (await users.findOne({ phone }, { projection: { _id: 1 } })) ? "taken" : "ok";
  }
  return Response.json(out);
});
