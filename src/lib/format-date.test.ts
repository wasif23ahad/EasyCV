import { describe, expect, it } from "vitest";
import { formatDisplayDate, formatDisplayDateTime } from "./format-date";

describe("format-date hydration-safe UTC formatters", () => {
  it("formats ISO dates deterministically in UTC", () => {
    expect(formatDisplayDate("2026-12-07T02:30:00.000Z")).toBe("Dec 7, 2026");
    expect(formatDisplayDate(new Date("2026-01-01T00:05:00.000Z"))).toBe(
      "Jan 1, 2026",
    );
  });

  it("formats ISO datetimes deterministically in 24-hour UTC", () => {
    expect(formatDisplayDateTime("2026-12-07T08:15:00.000Z")).toBe(
      "Dec 7, 2026, 08:15 UTC",
    );
  });

  it("returns fallback for null, undefined, or invalid dates", () => {
    expect(formatDisplayDate(null)).toBe("—");
    expect(formatDisplayDate(undefined, "Never")).toBe("Never");
    expect(formatDisplayDate("not-a-date")).toBe("—");
    expect(formatDisplayDateTime("invalid", "Unknown")).toBe("Unknown");
  });
});
