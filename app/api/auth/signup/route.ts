import { hashPassword, meOf, startSession } from "@/lib/server/auth";
import { handle, HttpError, readJson, str } from "@/lib/server/http";
import type { UserDoc } from "@/lib/server/models";
import { collections } from "@/lib/server/mongo";
import { count, markSeen } from "@/lib/server/usage";
import { cleanEmail, normalizePhone } from "@/lib/phone";
import { DEFAULT_PREFS, USERNAME_RE } from "@/lib/sync-types";
import { PERSON_COLORS } from "@/lib/db-colors";

export const POST = handle(async (request: Request) => {
  const body = await readJson(request);
  const username = str(body.username, 40).toLowerCase().replace(/^@/, "");
  const name = str(body.name, 60);
  const password = typeof body.password === "string" ? body.password : "";
  const phone = normalizePhone(str(body.phone, 30));
  const rawEmail = str(body.email, 254);
  const email = rawEmail ? cleanEmail(rawEmail) : undefined;
  const age = body.age === undefined || body.age === null || body.age === "" ? undefined : Number(body.age);
  if (!name) throw new HttpError(400, "Add your name");
  if (!phone) throw new HttpError(400, "Enter a valid mobile number");
  if (email === null) throw new HttpError(400, "That email does not look right");
  if (age !== undefined && (!Number.isInteger(age) || age < 13 || age > 110)) throw new HttpError(400, "Age should be between 13 and 110");
  if (!USERNAME_RE.test(username)) throw new HttpError(400, "Usernames are 3 to 20 letters, numbers, dots or underscores");
  if (password.length < 8) throw new HttpError(400, "Use at least 8 characters for the password");
  const { users } = await collections();
  if (await users.findOne({ phone })) throw new HttpError(409, "This mobile number already has an account. Sign in instead.");
  if (await users.findOne({ username })) throw new HttpError(409, "That username is taken");
  const user: UserDoc = {
    _id: crypto.randomUUID(),
    username,
    name,
    phone,
    ...(email ? { email } : {}),
    ...(age !== undefined ? { age } : {}),
    findable: true,
    color: PERSON_COLORS[Math.floor(Math.random() * PERSON_COLORS.length)],
    ...(await hashPassword(password)),
    createdAt: Date.now(),
    prefs: DEFAULT_PREFS,
    payIds: [],
  };
  try {
    await users.insertOne(user);
  } catch {
    throw new HttpError(409, "That username or mobile number is taken");
  }
  await Promise.all([startSession(user._id), count("signups"), markSeen(user)]);
  return Response.json(meOf(user));
});
