import { autoClose } from "./archive";
import { db } from "./db";
import { runRecurring } from "./recurring";

export async function boot(): Promise<void> {
  if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
  }
  if (navigator.storage?.persist) {
    const persisted = await navigator.storage.persisted();
    if (!persisted) await navigator.storage.persist().catch(() => false);
  }
  await db.open();
  await runRecurring();
  await autoClose();
}
