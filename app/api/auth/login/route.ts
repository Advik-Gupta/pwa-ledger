import { checkPassword, meOf, startSession } from "@/lib/server/auth";
import { handle, HttpError, readJson, str } from "@/lib/server/http";
import { collections } from "@/lib/server/mongo";

export const POST = handle(async (request: Request) => {
  const body = await readJson(request);
  const username = str(body.username, 40).toLowerCase().replace(/^@/, "");
  const password = typeof body.password === "string" ? body.password : "";
  const { users } = await collections();
  const user = await users.findOne({ username });
  if (!user) throw new HttpError(401, "Wrong username or password");
  if (user.lockedUntil && user.lockedUntil > Date.now()) throw new HttpError(429, "Too many tries. Wait 15 minutes and try again");
  if (!(await checkPassword(password, user))) {
    const failed = (user.failedLogins ?? 0) + 1;
    await users.updateOne({ _id: user._id }, { $set: failed >= 10 ? { failedLogins: 0, lockedUntil: Date.now() + 15 * 60000 } : { failedLogins: failed } });
    throw new HttpError(401, "Wrong username or password");
  }
  await users.updateOne({ _id: user._id }, { $set: { failedLogins: 0 }, $unset: { lockedUntil: "" } });
  await startSession(user._id);
  return Response.json(meOf(user));
});
