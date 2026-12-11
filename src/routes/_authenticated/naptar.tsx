
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { BookingDialog, type BookingDraft } from "@/components/app/booking-dialog";
import { BookingDetails } from "@/components/app/booking-details";
import { BookingStatusBadge } from "@/components/app/status-badge";
import { useMe } from "@/hooks/use-me";
import { useNow } from "@/hooks/use-now";
import { useLiveBookings } from "@/hooks/use-live-bookings";
import {
  bookingsRangeQuery,
  roomQuery,
} from "@/lib/data";
import {
  addDays,
  formatDay,
  formatTimeRange,
  weekDays,
  weekdayShort,
} from "@/lib/dates";

export const Route = createFileRoute("/_authenticated/naptar")({
  head: () => ({
    meta: [
      { title: "Naptár – BTI Tárgyaló" },
      { name: "description", content: "A BTI Tárgyaló foglalási naptára." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CalendarPage,
});

function CalendarPage() {
  const meQuery = useMe();
  const me = meQuery.data;
  const now = useNow();
  useLiveBookings();

  const [selectedDate, setSelectedDate] = useState(now.today);
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);

  const days = weekDays(selectedDate);
  const roomResult = useQuery(roomQuery);
  const bookingsResult = useQuery(
    bookingsRangeQuery(days[0], days[6]),
  );

  const room = roomResult.data;
  const bookings = bookingsResult.data ?? [];
  const selectedBooking = bookings.find(
    (booking) => booking.id === selectedBookingId,
  );

  function changeWeek(direction: number) {
    setSelectedDate((current) => addDays(current, direction * 7));
  }

  if (
    meQuery.isLoading ||
    roomResult.isLoading ||
    bookingsResult.isLoading
  ) {
    return <p className="py-12 text-center text-muted-foreground">Naptár betöltése…</p>;
  }

  if (
    meQuery.isError ||
    roomResult.isError ||
    bookingsResult.isError
  ) {
    return (
      <div className="rounded-lg border p-6 text-center">
        <p className="font-semibold">Nem sikerült betölteni a naptárt.</p>
        <Button className="mt-4" onClick={() => {
          void meQuery.refetch();
          void roomResult.refetch();
          void bookingsResult.refetch();
        }}>
          Újrapróbálás
        </Button>
      </div>
    );
  }

  if (!me) {
    return <p className="py-12 text-center">Nem sikerült betölteni a felhasználói adatokat. Kérjük, jelentkezz be újra.</p>;
  }

  if (!room) {
    return <p className="py-12 text-center">Nincs beállított tárgyaló.</p>;
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Foglalási naptár</h1>
          <p className="text-sm text-muted-foreground">{room.name}</p>
        </div>
        <Button onClick={() => setDraft({ date: selectedDate })}>
          + Új foglalás
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3">
        <Button variant="outline" onClick={() => changeWeek(-1)}>
          ← Előző hét
        </Button>
        <div className="text-center">
          <p className="font-semibold">
            {formatDay(days[0])} – {formatDay(days[6])}
          </p>
          <Button
            variant="link"
            size="sm"
            onClick={() => setSelectedDate(now.today)}
          >
            Ugrás a mai napra
          </Button>
        </div>
        <Button variant="outline" onClick={() => changeWeek(1)}>
          Következő hét →
        </Button>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {days.map((day) => {
          const dayBookings = bookings.filter(
            (booking) => booking.booking_date === day,
          );

          return (
            <article
              key={day}
              className={`min-w-0 rounded-lg border bg-card p-4 ${
                day === now.today ? "border-primary ring-1 ring-primary/20" : ""
              }`}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <button
                  className="text-left"
                  onClick={() => setSelectedDate(day)}
                >
                  <p className="text-sm text-muted-foreground">
                    {weekdayShort(day)}
                  </p>
                  <p className="text-lg font-bold">{formatDay(day)}</p>
                </button>
                {day === now.today && (
                  <span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">
                    Ma
                  </span>
                )}
              </div>

              <div className="space-y-2">
                {dayBookings.length === 0 ? (
                  <p className="py-3 text-sm text-muted-foreground">
                    Nincs foglalás.
                  </p>
                ) : (
                  dayBookings.map((booking) => (
                    <button
                      key={booking.id}
                      type="button"
                      onClick={() => setSelectedBookingId(booking.id)}
                      className="w-full rounded-md border p-3 text-left transition hover:border-primary hover:bg-muted/50"
                    >
                      <p className="font-mono text-sm font-semibold">
                        {formatTimeRange(booking.start_time, booking.end_time)}
                      </p>
                      <p className="mt-1 break-words font-medium">
                        {booking.title}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {booking.organizer_name} · {booking.attendees} fő
                      </p>
                      <div className="mt-2">
                        <BookingStatusBadge
                          booking={booking}
                          now={now}
                        />
                      </div>
                    </button>
                  ))
                )}
              </div>

              <Button
                variant="outline"
                size="sm"
                className="mt-3 w-full"
                onClick={() => setDraft({ date: day })}
              >
                + Foglalás erre a napra
              </Button>
            </article>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        A foglalások változásai automatikusan frissülnek. A foglalási
        szabályokat és jogosultságokat továbbra is az adatbázis ellenőrzi.
      </p>

      {draft && me && (
        <BookingDialog
          room={room}
          me={me}
          draft={draft}
          onClose={() => setDraft(null)}
        />
      )}

      {selectedBooking && me && (
        <BookingDetails
          booking={selectedBooking}
          room={room}
          me={me}
          onClose={() => setSelectedBookingId(null)}
        />
      )}
    </section>
  );
}
