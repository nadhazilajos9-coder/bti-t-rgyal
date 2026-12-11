// The booking rules as the screen applies them. The database enforces the same rules again
// (trigger + exclusion constraint), so these only give earlier, friendlier feedback.
import { addDays, fromMinutes, isoWeekday, type Now } from "./dates";

export type RoomRules = {
  openMinutes: number;
  closeMinutes: number;
  openDays: number[];
  slotMinutes: number;
  maxDaysAhead: number;
  bookable: boolean;
  capacity: number | null;
};

export type Slot = {
  id: string;
  date: string;
  startMinutes: number;
  endMinutes: number;
  status: "active" | "cancelled";
};

export type Candidate = { date: string; startMinutes: number; endMinutes: number };

export function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/** The active booking that occupies any part of the candidate period; cancelled ones never block. */
export function findConflict<T extends Slot>(
  candidate: Candidate,
  bookings: readonly T[],
  ignoreId?: string,
): T | undefined {
  return bookings.find(
    (b) =>
      b.status === "active" &&
      b.id !== ignoreId &&
      b.date === candidate.date &&
      overlaps(candidate.startMinutes, candidate.endMinutes, b.startMinutes, b.endMinutes),
  );
}

export function slotStarts(rules: RoomRules): number[] {
  const result: number[] = [];
  for (let m = rules.openMinutes; m + rules.slotMinutes <= rules.closeMinutes; m += rules.slotMinutes) {
    result.push(m);
  }
  return result;
}

/** Why a day cannot be booked at all, or null when it can. */
export function dayBlockReason(date: string, rules: RoomRules, now: Now): string | null {
  if (!rules.bookable) return "A tárgyaló foglalása jelenleg szünetel.";
  if (date < now.today) return "Múltbeli időpontra nem lehet foglalni.";
  if (!rules.openDays.includes(isoWeekday(date))) return "Ezen a napon a tárgyaló nem foglalható.";
  if (date > addDays(now.today, rules.maxDaysAhead))
    return `Legfeljebb ${rules.maxDaysAhead} nappal előre lehet foglalni.`;
  return null;
}

export function isSlotBookable(date: string, startMinutes: number, rules: RoomRules, now: Now): boolean {
  if (dayBlockReason(date, rules, now)) return false;
  const end = startMinutes + rules.slotMinutes;
  if (startMinutes < rules.openMinutes || end > rules.closeMinutes) return false;
  return !(date === now.today && end <= now.minutes);
}

export type BookingInput = Candidate & {
  title: string;
  organizerName: string;
  attendees: number;
  note: string;
};

/** Returns a Hungarian message for the first broken rule, or null when the booking is acceptable. */
export function validateBooking(
  input: BookingInput,
  rules: RoomRules,
  now: Now,
  options: { timeChanged: boolean } = { timeChanged: true },
): string | null {
  if (!input.title.trim()) return "Add meg a megbeszélés címét vagy témáját.";
  if (input.title.trim().length > 160) return "A cím legfeljebb 160 karakter lehet.";
  if (!input.organizerName.trim()) return "Add meg a szervező nevét.";
  if (input.organizerName.trim().length > 120) return "A szervező neve legfeljebb 120 karakter lehet.";
  if (!Number.isInteger(input.attendees) || input.attendees < 1)
    return "A résztvevők létszáma legalább 1 fő.";
  if (rules.capacity !== null && input.attendees > rules.capacity)
    return `A létszám meghaladja a tárgyaló férőhelyét (${rules.capacity} fő).`;
  if (input.note.length > 1000) return "A megjegyzés legfeljebb 1000 karakter lehet.";
  if (input.startMinutes >= input.endMinutes) return "A befejezésnek a kezdés után kell lennie.";
  if (!options.timeChanged) return null;

  const dayReason = dayBlockReason(input.date, rules, now);
  if (dayReason) return dayReason;
  if (input.startMinutes < rules.openMinutes || input.endMinutes > rules.closeMinutes)
    return `A foglalás csak ${fromMinutes(rules.openMinutes)} és ${fromMinutes(rules.closeMinutes)} között lehetséges.`;
  if (input.startMinutes % rules.slotMinutes !== 0 || input.endMinutes % rules.slotMinutes !== 0)
    return `A kezdés és a befejezés csak ${rules.slotMinutes} perces idősávhatárra eshet.`;
  if (input.date === now.today && input.endMinutes <= now.minutes)
    return "Múltbeli időpontra nem lehet foglalni.";
  return null;
}

/** Whether a booking's period is already over. */
export function hasEnded(slot: Pick<Slot, "date" | "endMinutes">, now: Now): boolean {
  return slot.date < now.today || (slot.date === now.today && slot.endMinutes <= now.minutes);
}

/** For the door display: the meeting running right now and the ones still to come today. */
export function roomStatus<T extends Slot>(
  bookings: readonly T[],
  now: Now,
): { current: T | undefined; upcoming: T[] } {
  const today = bookings
    .filter((b) => b.status === "active" && b.date === now.today && b.endMinutes > now.minutes)
    .sort((a, b) => a.startMinutes - b.startMinutes);
  const current = today.find((b) => b.startMinutes <= now.minutes);
  return { current, upcoming: today.filter((b) => b !== current) };
}
