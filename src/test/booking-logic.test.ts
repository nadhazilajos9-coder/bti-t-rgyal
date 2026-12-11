import { describe, expect, it } from "vitest";

import {
  findConflict,
  isSlotBookable,
  roomStatus,
  slotStarts,
  validateBooking,
  type RoomRules,
  type Slot,
} from "@/lib/booking-logic";

const rules: RoomRules = {
  openMinutes: 8 * 60,
  closeMinutes: 18 * 60,
  openDays: [1, 2, 3, 4, 5],
  slotMinutes: 30,
  maxDaysAhead: 180,
  bookable: true,
  capacity: null,
};
// Thursday 10 December 2026, 09:10 in Budapest.
const now = { today: "2026-12-10", minutes: 9 * 60 + 10 };

const existing: Slot = {
  id: "a",
  date: "2026-12-11",
  startMinutes: 10 * 60,
  endMinutes: 11 * 60,
  status: "active",
};

const input = {
  date: "2026-12-11",
  startMinutes: 13 * 60,
  endMinutes: 14 * 60,
  title: "Megbeszélés",
  organizerName: "Szervező",
  attendees: 4,
  note: "",
};

describe("overlap protection", () => {
  it("rejects a period that shares any time with an active booking", () => {
    const candidate = { date: "2026-12-11", startMinutes: 10 * 60 + 30, endMinutes: 11 * 60 + 30 };
    expect(findConflict(candidate, [existing])?.id).toBe("a");
  });

  it("allows a booking that starts exactly when another ends", () => {
    const candidate = { date: "2026-12-11", startMinutes: 11 * 60, endMinutes: 12 * 60 };
    expect(findConflict(candidate, [existing])).toBeUndefined();
  });

  it("a cancelled booking does not block the period", () => {
    const candidate = { date: "2026-12-11", startMinutes: 10 * 60, endMinutes: 11 * 60 };
    expect(findConflict(candidate, [{ ...existing, status: "cancelled" }])).toBeUndefined();
  });

  it("ignores the booking being edited", () => {
    const candidate = { date: "2026-12-11", startMinutes: 10 * 60, endMinutes: 11 * 60 + 30 };
    expect(findConflict(candidate, [existing], "a")).toBeUndefined();
  });
});

describe("bookable periods", () => {
  it("offers slots only inside opening hours", () => {
    const starts = slotStarts(rules);
    expect(starts[0]).toBe(8 * 60);
    expect(starts.at(-1)).toBe(17 * 60 + 30);
  });

  it("does not offer slots that already ended today, on closed days or in the past", () => {
    expect(isSlotBookable("2026-12-10", 8 * 60, rules, now)).toBe(false);
    expect(isSlotBookable("2026-12-10", 9 * 60, rules, now)).toBe(true);
    expect(isSlotBookable("2026-12-12", 9 * 60, rules, now)).toBe(false); // Saturday
    expect(isSlotBookable("2026-12-09", 9 * 60, rules, now)).toBe(false);
  });

  it("accepts a valid booking", () => {
    expect(validateBooking(input, rules, now)).toBeNull();
  });

  it("rejects bookings outside opening hours, past ones and too large groups", () => {
    expect(validateBooking({ ...input, endMinutes: 18 * 60 + 30 }, rules, now)).toMatch(/08:00 és 18:00/);
    expect(validateBooking({ ...input, date: "2026-12-09" }, rules, now)).toMatch(/Múltbeli/);
    expect(validateBooking({ ...input, attendees: 9 }, { ...rules, capacity: 8 }, now)).toMatch(/férőhely/);
    expect(validateBooking({ ...input, title: "  " }, rules, now)).toMatch(/cím/);
    expect(validateBooking({ ...input, startMinutes: 14 * 60 }, rules, now)).toMatch(/befejezés/);
  });
});

describe("door display status", () => {
  const at = (id: string, start: number, end: number, status: Slot["status"] = "active"): Slot => ({
    id,
    date: "2026-12-10",
    startMinutes: start,
    endMinutes: end,
    status,
  });

  it("shows the meeting running now and lists only the later ones", () => {
    const result = roomStatus([at("late", 14 * 60, 15 * 60), at("now", 9 * 60, 10 * 60), at("done", 8 * 60, 9 * 60)], now);
    expect(result.current?.id).toBe("now");
    expect(result.upcoming.map((b) => b.id)).toEqual(["late"]);
  });

  it("is free when the only meeting at this time was cancelled", () => {
    expect(roomStatus([at("x", 9 * 60, 10 * 60, "cancelled")], now).current).toBeUndefined();
  });

  it("frees the room at the minute a meeting ends", () => {
    expect(roomStatus([at("x", 8 * 60, 9 * 60 + 10)], now).current).toBeUndefined();
  });
});
