import type { NextRequest } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { listFriends, removeFriend, requestFriend, respondFriend } from "@/lib/server/friends";
import { handle, HttpError, readJson, str } from "@/lib/server/http";
import { collections } from "@/lib/server/mongo";

export const GET = handle(async () => Response.json(await listFriends(await requireUser())));

export const POST = handle(async (request: Request) => {
  const me = await requireUser();
  const body = await readJson(request);
  let userId = str(body.userId, 64);
  const username = str(body.username, 40).toLowerCase().replace(/^@/, "");
  if (!userId && username) {
    const { users } = await collections();
    userId = (await users.findOne({ username }))?._id ?? "";
  }
  if (!userId) throw new HttpError(404, "No one with that username");
  if (body.action === "accept" || body.action === "decline") await respondFriend(me, userId, body.action === "accept");
  else await requestFriend(me, userId);
  return Response.json(await listFriends(me));
});

export const DELETE = handle(async (request: NextRequest) => {
  const me = await requireUser();
  await removeFriend(me, request.nextUrl.searchParams.get("userId") ?? "");
  return Response.json(await listFriends(me));
});
