import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { BrandMark } from "@/components/app/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Bejelentkezés – BTI Tárgyaló" },
      { name: "description", content: "Bejelentkezés a Semmelweis Egyetem Biztonságtechnikai Igazgatóságának tárgyalófoglalójába." },
      { property: "og:title", content: "Bejelentkezés – BTI Tárgyaló" },
      { property: "og:description", content: "Bejelentkezés a Semmelweis Egyetem Biztonságtechnikai Igazgatóságának tárgyalófoglalójába." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

function translate(message: string): string {
  if (/invalid login credentials/i.test(message)) return "Hibás e-mail cím vagy jelszó.";
  if (/email not confirmed/i.test(message))
    return "Előbb erősítsd meg az e-mail címedet a kapott levélben található linkkel.";
  if (/already registered/i.test(message)) return "Ezzel az e-mail címmel már van fiók. Jelentkezz be.";
  if (/password/i.test(message) && /(weak|short|least|pwned|leaked)/i.test(message))
    return "A jelszó túl gyenge vagy ismert. Válassz erősebb, legalább 8 karakteres jelszót.";
  if (/rate limit|too many/i.test(message)) return "Túl sok próbálkozás. Várj egy kicsit, és próbáld újra.";
  return `Nem sikerült: ${message}`;
}

function GoogleLogo() {
  return (
    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" style={{ width: 18, height: 18 }}>
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Already signed in (or just returned from a provider): go straight to the app.
  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active && data.session) void navigate({ to: "/naptar", replace: true });
    });
    return () => {
      active = false;
    };
  }, [navigate]);

  async function oauth(provider: "google" | "lovable") {
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: `${window.location.origin}/auth`,
    });
    if (result.error) {
      setBusy(false);
      toast.error(translate(result.error.message));
      return;
    }
    if (result.redirected) return;
    void navigate({ to: "/naptar", replace: true });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        void navigate({ to: "/naptar", replace: true });
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth`,
            data: { full_name: fullName.trim() },
          },
        });
        if (error) throw error;
        if (data.session) void navigate({ to: "/naptar", replace: true });
        else
          setNotice(
            "Megerősítő levelet küldtünk a megadott címre. A levélben található linkre kattintva tudsz belépni.",
          );
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setNotice("Ha létezik fiók ezzel a címmel, elküldtük a jelszó-visszaállító levelet.");
      }
    } catch (error) {
      toast.error(translate(error instanceof Error ? error.message : ""));
    } finally {
      setBusy(false);
    }
  }

  const title =
    mode === "signin" ? "Bejelentkezés" : mode === "signup" ? "Fiók létrehozása" : "Elfelejtett jelszó";

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm overflow-hidden rounded-lg border bg-card shadow-sm">
        <div className="brand-edge h-2" />
        <div className="p-6">
          <div className="flex items-center gap-3">
            <BrandMark />
            <div className="min-w-0">
              <p className="font-display text-2xl font-bold leading-none">BTI Tárgyaló</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Semmelweis Egyetem · Biztonságtechnikai Igazgatóság
              </p>
            </div>
          </div>

          <h1 className="mt-6 text-xl font-semibold">{title}</h1>

          {mode !== "forgot" ? (
            <div className="mt-4 grid gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => void oauth("google")}
                className="h-10 w-full gap-[10px] border-[#747775] bg-white px-3 text-[#1F1F1F] hover:bg-[#F2F2F2] hover:text-[#1F1F1F]"
              >
                <GoogleLogo />
                Folytatás Google-fiókkal
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => void oauth("lovable")}
                className="h-10 w-full gap-[10px] px-3"
              >
                <LovableMark className="size-[18px]" />
                Folytatás Lovable-fiókkal
              </Button>
              <div className="my-2 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                vagy e-mail címmel
                <span className="h-px flex-1 bg-border" />
              </div>
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              Add meg az e-mail címedet, és küldünk egy linket az új jelszó beállításához.
            </p>
          )}

          <form onSubmit={(e) => void submit(e)} className="mt-2 grid gap-3">
            {mode === "signup" ? (
              <div className="grid gap-1.5">
                <Label htmlFor="full-name">Név</Label>
                <Input
                  id="full-name"
                  autoComplete="name"
                  required
                  maxLength={120}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
            ) : null}
            <div className="grid gap-1.5">
              <Label htmlFor="email">E-mail cím</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            {mode !== "forgot" ? (
              <div className="grid gap-1.5">
                <Label htmlFor="password">Jelszó</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            ) : null}
            <Button type="submit" disabled={busy} className="h-10">
              {mode === "signin" ? "Belépés" : mode === "signup" ? "Regisztráció" : "Link küldése"}
            </Button>
          </form>

          {notice ? (
            <p role="status" className="mt-3 rounded-md border border-success/40 bg-success/10 p-3 text-sm">
              {notice}
            </p>
          ) : null}

          <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm">
            {mode === "signin" ? (
              <>
                <button type="button" className="underline underline-offset-4" onClick={() => { setMode("signup"); setNotice(null); }}>
                  Új fiók létrehozása
                </button>
                <button type="button" className="underline underline-offset-4" onClick={() => { setMode("forgot"); setNotice(null); }}>
                  Elfelejtett jelszó
                </button>
              </>
            ) : (
              <button type="button" className="underline underline-offset-4" onClick={() => { setMode("signin"); setNotice(null); }}>
                Vissza a bejelentkezéshez
              </button>
            )}
          </div>

          <p className="mt-5 border-t pt-4 text-xs text-muted-foreground">
            Új fiókkal a belépés után az adminisztrátor jóváhagyására van szükség, mielőtt a naptárt
            és a foglalásokat láthatnád.
          </p>
        </div>
      </div>
    </main>
  );
}
