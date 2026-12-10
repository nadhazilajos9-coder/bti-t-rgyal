import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/naptar")({
  head: () => ({
    meta: [
      { title: "Naptár – BTI Tárgyaló" },
      { name: "description", content: "A BTI Tárgyaló foglalási naptára." },
      { property: "og:title", content: "Naptár – BTI Tárgyaló" },
      { property: "og:description", content: "A BTI Tárgyaló foglalási naptára." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CalendarPage,
});

// The calendar screen is not built yet; the booking rules already live in the database.
function CalendarPage() {
  return (
    <div className="mx-auto mt-10 max-w-md rounded-lg border bg-card p-6 text-center">
      <h1 className="text-2xl font-bold">A naptár még készül</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        A foglalási naptár, a saját foglalások és az admin felület még nem készült el.
      </p>
    </div>
  );
}
