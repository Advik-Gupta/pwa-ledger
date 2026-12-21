import { hashPassword, meOf, startSession } from "@/lib/server/auth";
import { handle, HttpError, readJson, str } from "@/lib/server/http";
import { collections } from "@/lib/server/mongo";
import { DEFAULT_PREFS, USERNAME_RE } from "@/lib/sync-types";
import { PERSON_COLORS } from "@/lib/db-colors";

export const POST = handle(async (request: Request) => {
  const body = await readJson(request);
  const username = str(body.username, 40).toLowerCase().replace(/^@/, "");
  const name = str(body.name, 60);
  const password = typeof body.password === "string" ? body.password : "";
  if (!USERNAME_RE.test(username)) throw new HttpError(400, "Usernames are 3 to 20 letters, numbers, dots or underscores");
  if (!name) throw new HttpError(400, "Add your name");
  if (password.length < 8) throw new HttpError(400, "Use at least 8 characters for the password");
  const { users } = await collections();
  if (await users.findOne({ username })) throw new HttpError(409, "That username is taken");
  const user = {
    _id: crypto.randomUUID(),
    username,
    name,
    color: PERSON_COLORS[Math.floor(Math.random() * PERSON_COLORS.length)],
    ...(await hashPassword(password)),
    createdAt: Date.now(),
    prefs: DEFAULT_PREFS,
    payIds: [],
  };
  try {
    await users.insertOne(user);
  } catch {
    throw new HttpError(409, "That username is taken");
  }
  await startSession(user._id);
  return Response.json(meOf(user));
});
