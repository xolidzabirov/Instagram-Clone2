import { describe, expect, it } from "vitest";
import { formatCount, formatTimeAgo, getRelativeTime } from "./format";

describe("format utilities", () => {
  it("formats counts below and above 10,000", () => {
    expect(formatCount(42, "en")).toBe("42");
    expect(formatCount(9842, "en")).toMatch(/9.?842/);
    expect(formatCount(12_300, "en")).toMatch(/12\.3K/i);
  });

  it("computes relative time buckets accurately", () => {
    const now = new Date("2026-10-01T12:00:00.000Z");
    expect(getRelativeTime(new Date(now.getTime() - 20_000), now)).toEqual({ unit: "now", count: 0 });
    expect(getRelativeTime(new Date(now.getTime() - 5 * 60_000), now)).toEqual({ unit: "minutes", count: 5 });
    expect(getRelativeTime(new Date(now.getTime() - 3 * 3_600_000), now)).toEqual({ unit: "hours", count: 3 });
    expect(getRelativeTime(new Date(now.getTime() - 2 * 86_400_000), now)).toEqual({ unit: "days", count: 2 });
    expect(getRelativeTime(new Date(now.getTime() - 14 * 86_400_000), now)).toEqual({ unit: "weeks", count: 2 });
  });

  it("formats future dates safely as now", () => {
    const now = new Date("2026-10-01T12:00:00.000Z");
    const future = new Date(now.getTime() + 60_000);
    expect(getRelativeTime(future, now)).toEqual({ unit: "now", count: 0 });
    expect(formatTimeAgo(new Date())).toBe("сейчас");
  });
});
