import { requireUser } from "@/lib/server/auth";
import { pairId } from "@/lib/server/friends";
import { handle, HttpError, readJson, str } from "@/lib/server/http";
import { collections } from "@/lib/server/mongo";
import { count } from "@/lib/server/usage";
import { deliver } from "@/lib/server/notify";
import { formatINR } from "@/lib/money";

const COOLDOWN = 20 * 3600000;

export const POST = handle(async (request: Request) => {
  const me = await requireUser();
  const body = await readJson(request);
  const userId = str(body.userId, 64);
  const amount = Math.round(Number(body.amountPaise));
  const note = str(body.note, 140);
  if (!Number.isFinite(amount) || amount <= 0) throw new HttpError(400, "Nothing to remind about");
  const { friendships } = await collections();
  const f = await friendships.findOne({ _id: pairId(me._id, userId), status: "accepted" });
  if (!f) throw new HttpError(403, "You can only remind friends");
  const last = f.reminded?.[me._id] ?? 0;
  if (Date.now() - last < COOLDOWN) throw new HttpError(429, "You already reminded them today");
  await Promise.all([friendships.updateOne({ _id: f._id }, { $set: { [`reminded.${me._id}`]: Date.now() } }), count("reminders")]);
  await deliver([
    {
      userId,
      actor: me,
      type: "reminder",
      pref: "reminders",
      title: `${me.name} sent a reminder`,
      body: `You owe ${formatINR(amount)}${note ? ` · ${note}` : ""}. Tap to pay.`,
      ref: { kind: "user", id: me._id },
    },
  ]);
  return Response.json({ ok: true, at: Date.now() });
});
