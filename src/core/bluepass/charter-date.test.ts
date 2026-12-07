import { describe, expect, it } from "vitest";
import { charterStartDate } from "./charter-date";

const today = new Date("2026-12-07T10:00:00Z");

describe("charterStartDate", () => {
  it.each([
    ["18 December", "2026-12-18"],
    ["18th of December", "2026-12-18"],
    ["Dec 18", "2026-12-18"],
    ["December 18th, 2027", "2027-12-18"],
    ["18-22 December", "2026-12-18"],
    ["18 Dec 2026", "2026-12-18"],
    ["2026-12-18", "2026-12-18"],
    ["5 March", "2027-03-05"],
    ["7 December", "2026-12-07"]
  ])("reads %j as %s", (text, expected) => {
    expect(charterStartDate(text, today)).toBe(expected);
  });

  it.each(["mid December", "next summer", "August", "sometime soon", "31 February", "", null, undefined])(
    "does not guess a day from %j",
    (text) => {
      expect(charterStartDate(text, today)).toBeNull();
    }
  );
});
