import { checkPassword, meOf, startSession } from "@/lib/server/auth";
import { handle, HttpError, readJson, str } from "@/lib/server/http";
import { collections } from "@/lib/server/mongo";
import { count, markSeen } from "@/lib/server/usage";
import { looksLikePhone, normalizePhone } from "@/lib/phone";

export const POST = handle(async (request: Request) => {
  const body = await readJson(request);
  const login = str(body.login ?? body.username, 40);
  const password = typeof body.password === "string" ? body.password : "";
  const phone = looksLikePhone(login) ? normalizePhone(login) : null;
  const { users } = await collections();
  const user = phone ? await users.findOne({ phone }) : await users.findOne({ username: login.toLowerCase().replace(/^@/, "") });
  if (!user) throw new HttpError(401, "Wrong mobile number, username or password");
  if (user.lockedUntil && user.lockedUntil > Date.now()) throw new HttpError(429, "Too many tries. Wait 15 minutes and try again");
  if (!(await checkPassword(password, user))) {
    const failed = (user.failedLogins ?? 0) + 1;
    await users.updateOne({ _id: user._id }, { $set: failed >= 10 ? { failedLogins: 0, lockedUntil: Date.now() + 15 * 60000 } : { failedLogins: failed } });
    throw new HttpError(401, "Wrong mobile number, username or password");
  }
  await users.updateOne({ _id: user._id }, { $set: { failedLogins: 0 }, $unset: { lockedUntil: "" } });
  await Promise.all([startSession(user._id), count("logins"), markSeen(user)]);
  return Response.json(meOf(user));
});
