import { handle, HttpError } from "@/lib/server/http";
import { weeklyDigest } from "@/lib/server/weekly";

export const GET = handle(async (request: Request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) throw new HttpError(401, "Not allowed");
  return Response.json({ sent: await weeklyDigest() });
});
