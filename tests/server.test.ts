import { describe, expect, it } from "vitest";
import { isQuietHours } from "@/lib/server/notify";
import { expenseEffect } from "@/lib/server/sync";
import { balancesFor } from "@/lib/server/weekly";
import type { StoredDoc } from "@/lib/server/models";

const data = {
  amountPaise: 90000,
  paidBy: "u:a",
  splits: [
    { personId: "u:a", sharePaise: 30000 },
    { personId: "u:b", sharePaise: 30000 },
    { personId: "g:a:p1", sharePaise: 30000 },
  ],
};

function doc(id: string, kind: StoredDoc["kind"], d: Record<string, unknown>): StoredDoc {
  return { _id: id, id, kind, members: ["a", "b"], audience: ["a", "b"], names: { "u:a": "Asha", "u:b": "Bilal" }, data: d, deleted: false, serverAt: 1, createdBy: "a", updatedBy: "a", device: "x" };
}

describe("server helpers", () => {
  it("works out what an expense means for each person", () => {
    expect(expenseEffect(data, "u:a")).toBe(60000);
    expect(expenseEffect(data, "u:b")).toBe(-30000);
    expect(expenseEffect(data, "u:c")).toBeNull();
  });

  it("knows quiet hours in India time", () => {
    expect(isQuietHours(Date.UTC(2026, 0, 1, 17, 0))).toBe(true);
    expect(isQuietHours(Date.UTC(2026, 0, 1, 2, 0))).toBe(true);
    expect(isQuietHours(Date.UTC(2026, 0, 1, 3, 0))).toBe(false);
    expect(isQuietHours(Date.UTC(2026, 0, 1, 16, 0))).toBe(false);
  });

  it("computes weekly balances from each person's side", () => {
    const list = [doc("e1", "expense", data), doc("s1", "settlement", { fromId: "u:b", toId: "u:a", amountPaise: 10000 })];
    expect(balancesFor("b", list).balances.get("u:a")).toBe(-20000);
    expect(balancesFor("a", list).balances.get("u:b")).toBe(20000);
    expect(balancesFor("a", list).balances.get("g:a:p1")).toBe(30000);
  });

  it("uses the simplified trip plan in the weekly summary, the same from every side", () => {
    const split = (paidBy: string, amountPaise: number) => ({
      amountPaise,
      paidBy,
      groupId: "g1",
      splits: ["u:a", "u:b", "u:c"].map((personId, i) => ({ personId, sharePaise: i === ["u:a", "u:b", "u:c"].indexOf(paidBy) ? amountPaise - 2 * Math.floor(amountPaise / 3) : Math.floor(amountPaise / 3) })),
    });
    const list = [doc("g1", "group", { name: "Goa" }), doc("x1", "expense", split("u:a", 90000)), doc("x2", "expense", split("u:b", 30000)), doc("x3", "expense", split("u:c", 10000))];
    const a = balancesFor("a", list).balances;
    const b = balancesFor("b", list).balances;
    const c = balancesFor("c", list).balances;
    expect(a.get("u:c")).toBe(33334);
    expect(a.get("u:b")).toBe(13333);
    expect(c.get("u:a")).toBe(-33334);
    expect(b.get("u:a")).toBe(-13333);
    expect(b.get("u:c")).toBeUndefined();
    expect(c.get("u:b")).toBeUndefined();
    const off = [doc("g1", "group", { name: "Goa", simplify: false }), ...list.slice(1)];
    expect(balancesFor("c", off).balances.get("u:b")).toBe(-6667);
  });
});
