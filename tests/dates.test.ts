import { describe, expect, it } from "vitest";
import { addMonths, periodDays, periodKeyFor, periodRange } from "@/lib/dates";

describe("periods", () => {
  it("uses the month start day", () => {
    expect(periodKeyFor("2026-10-04", 5)).toBe("2026-09");
    expect(periodKeyFor("2026-10-05", 5)).toBe("2026-10");
    expect(periodKeyFor("2026-01-01", 1)).toBe("2026-01");
    expect(periodKeyFor("2026-01-03", 5)).toBe("2025-12");
    expect(periodRange("2026-10", 1)).toEqual({ start: "2026-10-01", end: "2026-10-31" });
    expect(periodRange("2026-12", 5)).toEqual({ start: "2026-12-05", end: "2027-01-04" });
    expect(periodDays("2026-02", 1)).toHaveLength(28);
  });

  it("clamps monthly recurrences without drift", () => {
    expect(addMonths("2026-01-31", 1, 31)).toBe("2026-02-28");
    expect(addMonths("2026-02-28", 1, 31)).toBe("2026-03-31");
  });
});
