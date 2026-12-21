import { Serwist, type PrecacheEntry } from "serwist";

type PushPayload = { title?: string; body?: string; tag?: string; url?: string };

interface PushEventLike extends Event {
  data: { json(): unknown } | null;
  waitUntil(promise: Promise<unknown>): void;
}

interface NotificationEventLike extends Event {
  notification: { close(): void; data?: { url?: string } };
  waitUntil(promise: Promise<unknown>): void;
}

type WindowClientLike = { url: string; focus(): Promise<unknown>; postMessage(message: unknown): void; navigate?(url: string): Promise<unknown> };

declare const self: {
  __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  location: { origin: string };
  registration: { showNotification(title: string, options: NotificationOptions): Promise<void> };
  clients: {
    matchAll(options: { type: "window"; includeUncontrolled: boolean }): Promise<WindowClientLike[]>;
    openWindow(url: string): Promise<unknown>;
  };
  addEventListener(type: string, listener: EventListener): void;
};

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  precacheOptions: {
    ignoreURLParametersMatching: [/.*/],
    navigateFallback: "/",
    navigateFallbackDenylist: [/^\/api\//, /^\/serwist\//],
    cleanupOutdatedCaches: true,
  },
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: false,
  disableDevLogs: true,
});

serwist.addEventListeners();

self.addEventListener("push", ((event: PushEventLike) => {
  const payload = (event.data?.json() ?? {}) as PushPayload;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const w of windows) w.postMessage({ type: "sync" });
      await self.registration.showNotification(payload.title ?? "Pocket Ledger", {
        body: payload.body ?? "",
        tag: payload.tag,
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        data: { url: payload.url ?? "/" },
      });
    })(),
  );
}) as EventListener);

self.addEventListener("notificationclick", ((event: NotificationEventLike) => {
  event.notification.close();
  const url = event.notification.data?.url ?? "/";
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = windows[0];
      if (open) {
        await open.focus();
        open.postMessage({ type: "open", url });
        return;
      }
      await self.clients.openWindow(url);
    })(),
  );
}) as EventListener);
