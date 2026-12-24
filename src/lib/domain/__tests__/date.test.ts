import { describe, expect, it } from "vitest";
import { formatIndonesianDateTime, getPeriodKeys } from "../date";

describe("Jakarta period keys and datetime formatting", () => {
  it("computes WIB daily and monthly period keys across UTC midnight boundary", () => {
    // 2026-12-24T18:30:00Z is 2026-12-25 01:30 WIB (UTC+7)
    const keys = getPeriodKeys(new Date("2026-12-24T18:30:00.000Z"));
    expect(keys).toEqual({
      dailyId: "daily_2026-12-25",
      dailyKey: "2026-12-25",
      monthlyId: "monthly_2026-12",
      monthlyKey: "2026-12",
    });
  });

  it("returns dash for invalid date strings", () => {
    expect(formatIndonesianDateTime("not-a-date")).toBe("-");
    expect(formatIndonesianDateTime("2026-12-24T08:00:00.000Z")).toContain("2026");
  });
});
