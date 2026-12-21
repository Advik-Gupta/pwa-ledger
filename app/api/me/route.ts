import { checkPassword, endSession, hashPassword, meOf, requireUser } from "@/lib/server/auth";
import { handle, HttpError, readJson, str } from "@/lib/server/http";
import { collections } from "@/lib/server/mongo";
import { cleanEmail, normalizePhone } from "@/lib/phone";
import { DEFAULT_PREFS, type NotifyPrefs, type SharedPayId } from "@/lib/sync-types";

export const GET = handle(async () => Response.json(meOf(await requireUser())));

export const PATCH = handle(async (request: Request) => {
  const user = await requireUser();
  const body = await readJson(request);
  const set: { name?: string; prefs?: NotifyPrefs; payIds?: SharedPayId[]; phone?: string; email?: string; age?: number; findable?: boolean; passHash?: string; passSalt?: string } = {};
  const unset: Record<string, ""> = {};
  const { users } = await collections();
  if (body.phone !== undefined) {
    const phone = normalizePhone(str(body.phone, 30));
    if (!phone) throw new HttpError(400, "Enter a valid mobile number");
    if (phone !== user.phone && (await users.findOne({ phone }))) throw new HttpError(409, "That mobile number is on another account");
    set.phone = phone;
  }
  if (body.email !== undefined) {
    const raw = str(body.email, 254);
    if (!raw) unset.email = "";
    else {
      const email = cleanEmail(raw);
      if (!email) throw new HttpError(400, "That email does not look right");
      set.email = email;
    }
  }
  if (body.age !== undefined) {
    if (body.age === null || body.age === "") unset.age = "";
    else {
      const age = Number(body.age);
      if (!Number.isInteger(age) || age < 13 || age > 110) throw new HttpError(400, "Age should be between 13 and 110");
      set.age = age;
    }
  }
  if (typeof body.findable === "boolean") set.findable = body.findable;
  if (body.newPassword !== undefined) {
    const next = typeof body.newPassword === "string" ? body.newPassword : "";
    const current = typeof body.currentPassword === "string" ? body.currentPassword : "";
    if (!(await checkPassword(current, user))) throw new HttpError(403, "Your current password is wrong");
    if (next.length < 8) throw new HttpError(400, "Use at least 8 characters for the password");
    Object.assign(set, await hashPassword(next));
  }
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
  await users.updateOne({ _id: user._id }, Object.keys(unset).length ? { $set: set, $unset: unset } : { $set: set });
  const next = { ...user, ...set };
  for (const k of Object.keys(unset) as ("email" | "age")[]) delete next[k];
  return Response.json(meOf(next));
});

export const DELETE = handle(async () => {
  const user = await requireUser();
  const { users, sessions, friendships, docs, activity, pushSubs, daily } = await collections();
  await Promise.all([
    sessions.deleteMany({ userId: user._id }),
    friendships.deleteMany({ users: user._id }),
    docs.deleteMany({ members: [user._id] }),
    docs.updateMany({ audience: user._id }, { $pull: { audience: user._id, members: user._id } }),
    activity.deleteMany({ userId: user._id }),
    pushSubs.deleteMany({ userId: user._id }),
    daily.deleteMany({ userId: user._id }),
  ]);
  await users.deleteOne({ _id: user._id });
  await endSession();
  return Response.json({ ok: true });
});
