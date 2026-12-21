import { after } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { handle, readJson } from "@/lib/server/http";
import { deliver } from "@/lib/server/notify";
import { handleSync } from "@/lib/server/sync";
import { count } from "@/lib/server/usage";

export const POST = handle(async (request: Request) => {
  const user = await requireUser();
  const { response, notices } = await handleSync(user, await readJson(request));
  after(() => count("syncs").catch(() => undefined));
  if (notices.length) after(() => deliver(notices).catch((error: unknown) => console.error(error)));
  return Response.json(response);
});
