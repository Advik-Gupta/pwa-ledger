import { account } from "./account";
import { autoClose } from "./archive";
import { db } from "./db";
import { handleOpen } from "./open";
import { resubscribe } from "./push";
import { runRecurring } from "./recurring";
import { installSyncHooks, scheduleSync, updateBadge } from "./sync";

function openParam(url: string): string | null {
  try {
    return new URL(url, window.location.origin).searchParams.get("open");
  } catch {
    return null;
  }
}

async function registerWorker(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.addEventListener("message", (event: MessageEvent<{ type?: string; url?: string }>) => {
    if (event.data?.type === "sync") scheduleSync(100);
    if (event.data?.type === "open" && event.data.url) {
      const target = openParam(event.data.url);
      if (target) void handleOpen(target);
    }
  });
  if (process.env.NODE_ENV !== "production") return;
  const existing = await navigator.serviceWorker.getRegistrations();
  for (const reg of existing) if (reg.active?.scriptURL.endsWith("/sw.js") && !reg.active.scriptURL.includes("/serwist/")) await reg.unregister();
  await navigator.serviceWorker.register("/serwist/sw.js", { scope: "/", updateViaCache: "none" });
}

export async function boot(): Promise<void> {
  installSyncHooks();
  registerWorker().catch(() => undefined);
  if (navigator.storage?.persist) {
    const persisted = await navigator.storage.persisted();
    if (!persisted) await navigator.storage.persist().catch(() => false);
  }
  await db.open();
  await runRecurring();
  await autoClose();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") scheduleSync(200);
  });
  window.addEventListener("online", () => scheduleSync(200));
  setInterval(() => {
    if (document.visibilityState === "visible") scheduleSync(0);
  }, 60000);
  if (account.get().user) {
    scheduleSync(300);
    resubscribe().catch(() => undefined);
  }
  await updateBadge();
}
