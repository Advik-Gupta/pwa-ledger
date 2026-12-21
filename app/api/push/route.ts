import { createHash } from "node:crypto";
import { requireUser } from "@/lib/server/auth";
import { handle, HttpError, readJson, str } from "@/lib/server/http";
import { collections } from "@/lib/server/mongo";
import { sendPush } from "@/lib/server/notify";

function idOf(endpoint: string): string {
  return createHash("sha256").update(endpoint).digest("hex");
}

export const POST = handle(async (request: Request) => {
  const user = await requireUser();
  const body = await readJson(request);
  const sub = body.subscription as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | undefined;
  const endpoint = str(sub?.endpoint, 1000);
  const p256dh = str(sub?.keys?.p256dh, 200);
  const auth = str(sub?.keys?.auth, 200);
  if (!endpoint.startsWith("https://") || !p256dh || !auth) throw new HttpError(400, "Bad push subscription");
  const { pushSubs } = await collections();
  await pushSubs.replaceOne({ _id: idOf(endpoint) }, { userId: user._id, subscription: { endpoint, keys: { p256dh, auth } }, createdAt: Date.now() }, { upsert: true });
  if (body.test) await sendPush(user._id, { title: "Notifications are on", body: "You will hear about new expenses, payments and reminders.", tag: "test", url: "/" });
  return Response.json({ ok: true });
});

export const DELETE = handle(async (request: Request) => {
  const user = await requireUser();
  const body = await readJson(request);
  const { pushSubs } = await collections();
  await pushSubs.deleteOne({ _id: idOf(str(body.endpoint, 1000)), userId: user._id });
  return Response.json({ ok: true });
});
