
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { bookingsRangeQuery, displayRoomQuery } from "@/lib/data";
import { useNow } from "@/hooks/use-now";
import { useLiveBookings } from "@/hooks/use-live-bookings";
import { formatDayLong, formatTimeRange, toMinutes } from "@/lib/dates";

export const Route = createFileRoute("/_authenticated/kijelzo")({
  head: () => ({
    meta: [
      { title: "Mai foglalások – BTI Tárgyaló" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DisplayPage,
});

function DisplayPage() {
  const now = useNow();
  useLiveBookings();
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const exactTime = clock.toLocaleTimeString("hu-HU", {
    timeZone: "Europe/Budapest",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const roomResult = useQuery(displayRoomQuery);
  const bookingsResult = useQuery({
    ...bookingsRangeQuery(now.today, now.today),
    refetchInterval: 5_000,
  });

  const room = roomResult.data;
  const bookings = bookingsResult.data ?? [];

  if (roomResult.isLoading || bookingsResult.isLoading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <p className="text-2xl text-muted-foreground">Foglalások betöltése…</p>
      </div>
    );
  }

  if (roomResult.isError || bookingsResult.isError) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4">
        <p className="text-2xl font-semibold">Nem sikerült betölteni a foglalásokat.</p>
        <button
          className="rounded-lg border px-6 py-3 text-lg"
          onClick={() => {
            void roomResult.refetch();
            void bookingsResult.refetch();
          }}
        >
          Újrapróbálás
        </button>
      </div>
    );
  }

  const currentTime = now.minutes;

  return (
    <main className="min-h-[calc(100vh-90px)] space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-5">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Semmelweis Egyetem · Biztonságtechnikai Igazgatóság
          </p>
          <h1 className="mt-2 text-4xl font-bold md:text-5xl">
            Mai tárgyalófoglalások
          </h1>
          <p className="mt-2 text-xl text-muted-foreground">
            {room?.name ?? "BTI Tárgyaló"}
          </p>
        </div>

        <div className="text-right">
          <p className="text-lg text-muted-foreground">
            {formatDayLong(now.today)}
            <p className="text-4xl font-bold font-mono tabular-nums">
  {exactTime}
</p>
          </p>
          <p className="text-sm text-muted-foreground">
            Automatikus frissítés: 5 másodpercenként
          </p>
        </div>
      </header>

      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold">Mai program</h2>
        <p className="text-lg text-muted-foreground">
          {bookings.length} foglalás
        </p>
      </div>

      {bookings.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed p-12 text-center">
          <p className="text-3xl font-semibold">Ma nincs foglalás</p>
          <p className="mt-3 text-lg text-muted-foreground">
            A tárgyaló jelenleg szabad.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {bookings.map((booking) => {
            const start = toMinutes(booking.start_time);
            const end = toMinutes(booking.end_time);
            const ongoing = currentTime >= start && currentTime < end;
            const finished = currentTime >= end;

            return (
              <article
                key={booking.id}
                className={`rounded-2xl border-2 p-6 shadow-sm ${
                  ongoing
                    ? "border-primary bg-primary/5"
                    : "border-border bg-card"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-mono text-3xl font-bold md:text-4xl">
                    {formatTimeRange(booking.start_time, booking.end_time)}
                  </p>

                  <span
                    className={`rounded-full px-4 py-2 text-sm font-bold ${
                      ongoing
                        ? "bg-primary text-primary-foreground"
                        : finished
                          ? "bg-muted text-muted-foreground"
                          : "bg-success/15 text-success"
                    }`}
                  >
                    {ongoing ? "FOLYAMATBAN" : finished ? "LEZÁRULT" : "KÖVETKEZIK"}
                  </span>
                </div>

                <h3 className="mt-5 break-words text-2xl font-bold md:text-3xl">
                  {booking.title}
                </h3>

                <div className="mt-4 space-y-2 text-lg text-muted-foreground">
                  <p>
                    <span className="font-semibold text-foreground">Szervező:</span>{" "}
                    {booking.organizer_name}
                  </p>
                  <p>
                    <span className="font-semibold text-foreground">Résztvevők:</span>{" "}
                    {booking.attendees} fő
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
