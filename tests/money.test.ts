import { describe, expect, it } from "vitest";
import { allocate, formatINR, splitEqual } from "@/lib/money";
import { evaluate, pressKey, type Key } from "@/lib/calc";

describe("allocate", () => {
  it("splits 290 across 3 exactly", () => {
    const parts = splitEqual(29000, 3);
    expect(parts).toEqual([9667, 9667, 9666]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(29000);
  });

  it("always sums to the total for awkward weights", () => {
    for (let total = 1; total < 5000; total += 37) {
      for (const weights of [[1, 1, 1], [33.3, 33.3, 33.4], [1, 2, 3, 4], [0, 5, 7], [0.1, 0.1]]) {
        const parts = allocate(total, weights);
        expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
      }
    }
  });

  it("handles negative totals and zero weights", () => {
    const parts = allocate(-101, [1, 1]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(-101);
    expect(allocate(100, [0, 0])).toEqual([50, 50]);
    expect(allocate(100, [0, 1])).toEqual([0, 100]);
  });
});

describe("format", () => {
  it("formats rupees in Indian grouping", () => {
    expect(formatINR(12345600)).toBe("₹1,23,456");
    expect(formatINR(1050)).toBe("₹10.50");
  });
});

describe("calculator", () => {
  const type = (keys: string) => [...keys].reduce((e, k) => pressKey(e, k as Key), "");

  it("evaluates sums", () => {
    expect(evaluate(type("250+120"))).toBe(37000);
    expect(evaluate(type("100-20.5"))).toBe(7950);
    expect(evaluate(type("12.345"))).toBe(1234);
    expect(evaluate(type("50+"))).toBe(5000);
  });

  it("guards input", () => {
    expect(type("+5")).toBe("5");
    expect(type("5+-3")).toBe("5-3");
    expect(type("..5")).toBe("0.5");
    expect(type("007")).toBe("7");
  });
});
