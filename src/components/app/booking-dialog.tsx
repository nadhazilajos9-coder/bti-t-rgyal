import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useNow } from "@/hooks/use-now";
import { findConflict, slotStarts, validateBooking } from "@/lib/booking-logic";
import {
  bookingsRangeQuery,
  CONFLICT_MESSAGE,
  createBooking,
  describeError,
  roomRules,
  toSlot,
  updateBooking,
  type Booking,
  type Me,
  type Room,
} from "@/lib/data";
import { addDays, formatDayLong, fromMinutes, ISO_DAY, toMinutes } from "@/lib/dates";

export type BookingDraft = { date: string; startMinutes?: number };

const selectClass =
  "h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

type Props = {
  room: Room;
  me: Me;
  /** A new booking starting from this day and time… */
  draft?: BookingDraft;
  /** …or an existing booking to change. */
  booking?: Booking;
  onClose: () => void;
};

export function BookingDialog({ room, me, draft, booking, onClose }: Props) {
  const rules = roomRules(room);
  const now = useNow();
  const queryClient = useQueryClient();

  const starts = slotStarts(rules);
  const firstStart = draft?.startMinutes ?? starts[0] ?? rules.openMinutes;
  const [date, setDate] = useState(booking?.booking_date ?? draft?.date ?? now.today);
  const [start, setStart] = useState(booking ? toMinutes(booking.start_time) : firstStart);
  const [end, setEnd] = useState(
    booking ? toMinutes(booking.end_time) : firstStart + Math.max(rules.slotMinutes, 60 - (60 % rules.slotMinutes)),
  );
  const [title, setTitle] = useState(booking?.title ?? "");
  const [organizer, setOrganizer] = useState(booking?.organizer_name ?? me.profile?.display_name ?? "");
  const [attendees, setAttendees] = useState(String(booking?.attendees ?? 2));
  const [note, setNote] = useState(booking?.note ?? "");
  const [error, setError] = useState<string | null>(null);

  const validDate = ISO_DAY.test(date);
  const dayBookings = useQuery({ ...bookingsRangeQuery(date, date), enabled: validDate });

  // A booking made under earlier room settings may sit off today's slot grid: keep its times selectable.
  const startOptions = [...new Set([...starts, start])].sort((a, b) => a - b);
  const endOptions = [
    ...new Set([...starts.map((s) => s + rules.slotMinutes).filter((e) => e > start), end]),
  ]
    .filter((e) => e > start)
    .sort((a, b) => a - b);

  function changeStart(value: number) {
    const length = Math.max(end - start, rules.slotMinutes);
    setStart(value);
    setEnd(Math.min(value + length, Math.max(rules.closeMinutes, value + rules.slotMinutes)));
  }

  const save = useMutation({
    mutationFn: async () => {
      const fields = {
        booking_date: date,
        start_time: fromMinutes(start),
        end_time: fromMinutes(end),
        title: title.trim(),
        organizer_name: organizer.trim(),
        attendees: Number(attendees),
        note: note.trim(),
      };
      if (booking) await updateBooking(booking.id, fields);
      else await createBooking(room.id, me.userId, fields);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["bookings"] });
      toast.success(
        booking
          ? "A foglalás módosítva."
          : `Sikeres foglalás: ${formatDayLong(date)}, ${fromMinutes(start)}–${fromMinutes(end)}.`,
      );
      onClose();
    },
    onError: (e) => {
      setError(describeError(e));
      void queryClient.invalidateQueries({ queryKey: ["bookings"] });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!validDate) return setError("Válassz érvényes dátumot.");
    const timeChanged =
      !booking ||
      booking.status !== "active" ||
      booking.booking_date !== date ||
      toMinutes(booking.start_time) !== start ||
      toMinutes(booking.end_time) !== end;
    const problem = validateBooking(
      {
        date,
        startMinutes: start,
        endMinutes: end,
        title,
        organizerName: organizer,
        attendees: Number(attendees),
        note,
      },
      rules,
      now,
      { timeChanged },
    );
    if (problem) return setError(problem);
    const conflict = findConflict(
      { date, startMinutes: start, endMinutes: end },
      (dayBookings.data ?? []).map(toSlot),
      booking?.id,
    );
    if (conflict) return setError(CONFLICT_MESSAGE);
    setError(null);
    save.mutate();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-2xl">{booking ? "Foglalás módosítása" : "Új foglalás"}</DialogTitle>
          <DialogDescription>
            {room.name} · {room.open_time.slice(0, 5)}–{room.close_time.slice(0, 5)}
            {room.capacity ? ` · ${room.capacity} fő` : ""}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="grid gap-4" noValidate>
          <div className="grid gap-1.5">
            <Label htmlFor="booking-date">Dátum</Label>
            <Input
              id="booking-date"
              type="date"
              value={date}
              min={now.today}
              max={addDays(now.today, rules.maxDaysAhead)}
              onChange={(e) => setDate(e.target.value)}
              required
            />
            {validDate ? <p className="text-xs text-muted-foreground">{formatDayLong(date)}</p> : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="booking-start">Kezdés</Label>
              <select
                id="booking-start"
                className={selectClass}
                value={start}
                onChange={(e) => changeStart(Number(e.target.value))}
              >
                {startOptions.map((m) => (
                  <option key={m} value={m}>
                    {fromMinutes(m)}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="booking-end">Befejezés</Label>
              <select
                id="booking-end"
                className={selectClass}
                value={end}
                onChange={(e) => setEnd(Number(e.target.value))}
              >
                {endOptions.map((m) => (
                  <option key={m} value={m}>
                    {fromMinutes(m)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="booking-title">Megbeszélés címe / témája</Label>
            <Input
              id="booking-title"
              value={title}
              maxLength={160}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="booking-organizer">Szervező neve</Label>
              <Input
                id="booking-organizer"
                value={organizer}
                maxLength={120}
                onChange={(e) => setOrganizer(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="booking-attendees">Létszám</Label>
              <Input
                id="booking-attendees"
                type="number"
                inputMode="numeric"
                min={1}
                max={room.capacity ?? 1000}
                value={attendees}
                onChange={(e) => setAttendees(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="booking-note">Megjegyzés (nem kötelező)</Label>
            <Textarea
              id="booking-note"
              value={note}
              maxLength={1000}
              rows={3}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {error ? (
            <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Mégse
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Mentés…" : booking ? "Módosítás mentése" : "Foglalás rögzítése"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
