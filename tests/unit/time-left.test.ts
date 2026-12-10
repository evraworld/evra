import { describe, expect, it } from "vitest";
import { timeLeft } from "@/lib/timeLeft";

const now = new Date("2026-12-10T12:00:00Z");
const inMins = (m: number) => new Date(now.getTime() + m * 60_000);

describe("time left", () => {
  it.each([
    [5 * 1440, "5 days"],
    [4 * 1440 + 23 * 60 + 59, "4 days 23 hours"],
    [1440 + 60, "1 day 1 hour"],
    [190, "3 hours 10 minutes"],
    [0.5, "1 minute"],
  ])("%d minutes is %s", (mins, text) => {
    expect(timeLeft(inMins(mins), now)).toBe(text);
  });

  it("is over at the deadline, not before", () => {
    expect(timeLeft(inMins(0), now)).toBeNull();
    expect(timeLeft(inMins(-5), now)).toBeNull();
    expect(timeLeft(new Date(now.getTime() + 1), now)).toBe("1 minute");
  });

  it("speaks the reader's language", () => {
    expect(timeLeft(inMins(2 * 1440), now, "hi")).toMatch(/दिन/);
    expect(timeLeft(inMins(4 * 1440), now, "ar")).toMatch(/أيام/);
  });
});
