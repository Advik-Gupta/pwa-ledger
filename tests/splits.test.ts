import { describe, expect, it } from "vitest";
import { buildItemizedSplits, buildSplits, itemizedBreakdown } from "@/lib/splits";
import { ME, type Item } from "@/lib/types";

const people = [ME, "a", "b"];
const sum = (xs: { sharePaise: number }[]) => xs.reduce((s, x) => s + x.sharePaise, 0);

describe("290 across 3 in every split type", () => {
  it("equal", () => {
    const r = buildSplits("equal", 29000, people);
    expect(sum(r.splits)).toBe(29000);
  });

  it("exact", () => {
    const r = buildSplits("exact", 29000, people, { [ME]: 10000, a: 9000, b: 10000 });
    expect(r.error).toBeUndefined();
    expect(sum(r.splits)).toBe(29000);
    expect(buildSplits("exact", 29000, people, { [ME]: 100 }).error).toBeDefined();
  });

  it("percent", () => {
    const r = buildSplits("percent", 29000, people, { [ME]: 33.33, a: 33.33, b: 33.34 });
    expect(r.error).toBeUndefined();
    expect(sum(r.splits)).toBe(29000);
  });

  it("shares", () => {
    const r = buildSplits("shares", 29000, people, { [ME]: 1, a: 1, b: 1 });
    expect(sum(r.splits)).toBe(29000);
    const r2 = buildSplits("shares", 29000, people, { [ME]: 2, a: 1, b: 0 });
    expect(sum(r2.splits)).toBe(29000);
  });

  it("itemized", () => {
    const items: Item[] = [
      { id: "1", name: "Rice", qty: 1, pricePaise: 10000, weights: { [ME]: 1, a: 1 } },
      { id: "2", name: "Naan", qty: 3, pricePaise: 9000, weights: { b: 3 } },
      { id: "3", name: "Soda", qty: 1, pricePaise: 7000, weights: {} },
    ];
    const splits = buildItemizedSplits(items, people, 29000, false);
    expect(sum(splits)).toBe(29000);
    expect(sum(buildItemizedSplits(items, people, 29000, true))).toBe(29000);
  });

  it("none", () => {
    expect(buildSplits("none", 29000, []).splits).toEqual([{ personId: ME, sharePaise: 29000 }]);
  });
});

describe("itemized details", () => {
  it("assigns per unit and spreads charges by subtotal", () => {
    const items: Item[] = [{ id: "1", name: "Ghee rice", qty: 2, pricePaise: 24000, weights: { [ME]: 1, a: 1 } }];
    const rows = itemizedBreakdown(items, [ME, "a", "b"], 25200, false);
    expect(rows.map((r) => r.itemsPaise)).toEqual([12000, 12000, 0]);
    expect(rows.map((r) => r.chargesPaise)).toEqual([600, 600, 0]);
  });

  it("treats items with nobody ticked as shared by all", () => {
    const items: Item[] = [{ id: "1", name: "Water", qty: 1, pricePaise: 100, weights: {} }];
    const rows = itemizedBreakdown(items, [ME, "a", "b"], 100, false);
    expect(rows.map((r) => r.sharePaise)).toEqual([34, 33, 33]);
  });

  it("handles a discount larger than rounding", () => {
    const items: Item[] = [
      { id: "1", name: "A", qty: 1, pricePaise: 33333, weights: { [ME]: 1 } },
      { id: "2", name: "B", qty: 1, pricePaise: 11111, weights: { a: 1, b: 1 } },
    ];
    const rows = itemizedBreakdown(items, [ME, "a", "b"], 40000, false);
    expect(rows.reduce((s, r) => s + r.sharePaise, 0)).toBe(40000);
  });
});
