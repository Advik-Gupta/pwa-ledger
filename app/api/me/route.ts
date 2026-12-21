import { endSession, meOf, requireUser } from "@/lib/server/auth";
import { handle, HttpError, readJson, str } from "@/lib/server/http";
import { collections } from "@/lib/server/mongo";
import { DEFAULT_PREFS, type NotifyPrefs, type SharedPayId } from "@/lib/sync-types";

export const GET = handle(async () => Response.json(meOf(await requireUser())));

export const PATCH = handle(async (request: Request) => {
  const user = await requireUser();
  const body = await readJson(request);
  const set: { name?: string; prefs?: NotifyPrefs; payIds?: SharedPayId[] } = {};
  if (body.name !== undefined) {
    const name = str(body.name, 60);
    if (!name) throw new HttpError(400, "Add your name");
    set.name = name;
  }
  if (body.prefs && typeof body.prefs === "object") {
    const raw = body.prefs as Record<string, unknown>;
    const current = { ...DEFAULT_PREFS, ...user.prefs };
    set.prefs = Object.fromEntries(Object.keys(DEFAULT_PREFS).map((k) => [k, typeof raw[k] === "boolean" ? raw[k] : current[k as keyof NotifyPrefs]])) as NotifyPrefs;
  }
  if (Array.isArray(body.payIds)) {
    set.payIds = body.payIds
      .slice(0, 6)
      .map((p) => (p && typeof p === "object" ? (p as Record<string, unknown>) : {}))
      .map((p) => ({ label: str(p.label, 40), upiId: str(p.upiId, 80), bankLabel: str(p.bankLabel, 40) }))
      .filter((p) => /^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(p.upiId));
  }
  const { users } = await collections();
  await users.updateOne({ _id: user._id }, { $set: set });
  return Response.json(meOf({ ...user, ...set }));
});

export const DELETE = handle(async () => {
  const user = await requireUser();
  const { users, sessions, friendships, docs, activity, pushSubs } = await collections();
  await Promise.all([
    sessions.deleteMany({ userId: user._id }),
    friendships.deleteMany({ users: user._id }),
    docs.deleteMany({ members: [user._id] }),
    docs.updateMany({ audience: user._id }, { $pull: { audience: user._id, members: user._id } }),
    activity.deleteMany({ userId: user._id }),
    pushSubs.deleteMany({ userId: user._id }),
  ]);
  await users.deleteOne({ _id: user._id });
  await endSession();
  return Response.json({ ok: true });
});
