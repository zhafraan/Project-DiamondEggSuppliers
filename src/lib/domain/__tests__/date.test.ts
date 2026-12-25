import { describe, expect, it } from "vitest";
import {
  formatIndonesianDate,
  formatIndonesianDateTime,
  formatIndonesianMonth,
  getMonthDateBounds,
  getPeriodKeys,
  getWibDayIsoBounds,
  isValidDateKey,
  isValidMonthKey,
  shiftDateKey,
} from "../date";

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

  it("formats date keys, month keys, shifts dates, and computes leap-year month bounds", () => {
    expect(formatIndonesianDate("2026-12-25")).toContain("2026");
    expect(formatIndonesianMonth("2026-12")).toContain("2026");
    expect(shiftDateKey("2026-01-01", -1)).toBe("2025-12-31");
    expect(shiftDateKey("2026-12-25", 7)).toBe("2027-01-01");
    expect(getMonthDateBounds("2024-02")).toEqual({
      startDate: "2024-02-01",
      endDate: "2024-02-29",
    });
    expect(getMonthDateBounds("2026-02")).toEqual({
      startDate: "2026-02-01",
      endDate: "2026-02-28",
    });
  });

  it("rejects invalid calendar dates and out-of-range months without rolling over", () => {
    expect(isValidDateKey("2026-02-31")).toBe(false);
    expect(isValidDateKey("2026-02-29")).toBe(false);
    expect(isValidDateKey("2024-02-29")).toBe(true);
    expect(isValidMonthKey("2026-00")).toBe(false);
    expect(isValidMonthKey("2026-13")).toBe(false);
    expect(isValidMonthKey("2026-01")).toBe(true);
    expect(isValidMonthKey("2026-12")).toBe(true);

    expect(formatIndonesianDate("2026-02-31")).toBe("2026-02-31");
    expect(formatIndonesianMonth("2026-13")).toBe("2026-13");
    expect(getMonthDateBounds("2026-00")).toEqual({ startDate: "", endDate: "" });
    expect(getMonthDateBounds("2026-13")).toEqual({ startDate: "", endDate: "" });
  });

  it("computes exact UTC ISO bounds for a WIB calendar date", () => {
    expect(getWibDayIsoBounds("2026-12-25")).toEqual({
      startIso: "2026-12-24T17:00:00.000Z",
      endIso: "2026-12-25T16:59:59.999Z",
    });
    expect(getWibDayIsoBounds("2026-02-31")).toBeNull();
  });
});
