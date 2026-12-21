import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it } from "vitest";

const memory = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => void memory.set(k, v),
    removeItem: (k: string) => void memory.delete(k),
    clear: () => memory.clear(),
  },
});

const { setUser } = await import("@/lib/account");
const { db } = await import("@/lib/db");
const { applyRemote, installSyncHooks, pendingCount } = await import("@/lib/sync");

const me = { userId: "u-me", username: "me", name: "Me", color: "#ccc", prefs: { expenses: true, payments: true, reminders: true, friends: true, weekly: true, quiet: true }, payIds: [], findable: true, admin: false };

describe("sync hooks", () => {
  beforeAll(async () => {
    installSyncHooks();
    await db.open();
    setUser(me);
    memory.set("sync-pending", "{}");
  });

  it("marks local writes and deletes as pending", async () => {
    await db.people.add({ id: "p1", name: "Rahul", color: "#ccc", createdAt: 1, archived: false });
    await db.people.update("p1", { name: "Rahul S" });
    await db.budgets.put({ id: "b1", categoryId: "food", monthlyLimitPaise: 100 });
    await db.budgets.delete("b1");
    const pending = JSON.parse(memory.get("sync-pending") ?? "{}") as Record<string, number>;
    expect(Object.keys(pending).sort()).toEqual(["budget:b1", "person:p1"]);
  });

  it("does not mark changes that came from the server", async () => {
    memory.set("sync-pending", "{}");
    await applyRemote(
      [
        { id: "x1", kind: "person", members: ["u-me"], names: {}, data: { id: "x1", name: "Remote", color: "#ccc", createdAt: 1, archived: false }, deleted: false, device: "other", updatedBy: "u-me" },
        { id: "b9", kind: "budget", members: ["u-me"], names: {}, data: { id: "b9", categoryId: "food", monthlyLimitPaise: 500 }, deleted: false, device: "other", updatedBy: "u-me" },
      ],
      me,
      "this-device",
    );
    expect(await db.people.get("x1")).toBeTruthy();
    expect(pendingCount()).toBe(0);
  });

  it("lets pending local edits win over incoming copies", async () => {
    await db.people.update("x1", { name: "Mine" });
    await applyRemote([{ id: "x1", kind: "person", members: ["u-me"], names: {}, data: { id: "x1", name: "Theirs", color: "#ccc", createdAt: 1, archived: false }, deleted: false, device: "other", updatedBy: "u-me" }], me, "this-device");
    expect((await db.people.get("x1"))?.name).toBe("Mine");
  });
});
