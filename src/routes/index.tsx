import { createFileRoute, redirect } from "@tanstack/react-router";

// The app lives behind sign-in at /naptar; the home address only forwards there.
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "BTI Tárgyaló – Semmelweis Egyetem" },
      { name: "description", content: "A Semmelweis Egyetem Biztonságtechnikai Igazgatóságának tárgyalóterem-foglaló rendszere." },
      { property: "og:title", content: "BTI Tárgyaló – Semmelweis Egyetem" },
      { property: "og:description", content: "A Semmelweis Egyetem Biztonságtechnikai Igazgatóságának tárgyalóterem-foglaló rendszere." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/naptar" });
  },
  component: () => null,
});
