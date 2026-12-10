import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { BrandMark } from "@/components/app/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Új jelszó – BTI Tárgyaló" },
      { name: "description", content: "Új jelszó beállítása a BTI Tárgyalóhoz." },
      { property: "og:title", content: "Új jelszó – BTI Tárgyaló" },
      { property: "og:description", content: "Új jelszó beállítása a BTI Tárgyalóhoz." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  // The link in the e-mail signs the visitor in; without that session the link is stale.
  const [state, setState] = useState<"checking" | "ready" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setState(data.session ? "ready" : "invalid");
    });
    return () => {
      active = false;
    };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(`Nem sikerült beállítani a jelszót: ${error.message}`);
      return;
    }
    toast.success("Az új jelszó beállítva.");
    void navigate({ to: "/naptar", replace: true });
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm overflow-hidden rounded-lg border bg-card shadow-sm">
        <div className="brand-edge h-2" />
        <div className="p-6">
          <div className="flex items-center gap-3">
            <BrandMark />
            <p className="font-display text-2xl font-bold leading-none">BTI Tárgyaló</p>
          </div>
          <h1 className="mt-6 text-xl font-semibold">Új jelszó beállítása</h1>
          {state === "checking" ? (
            <p className="mt-3 text-sm text-muted-foreground">Ellenőrzés…</p>
          ) : state === "invalid" ? (
            <div className="mt-3 grid gap-3 text-sm">
              <p>A jelszó-visszaállító link érvénytelen vagy lejárt. Kérj újat a bejelentkezésnél.</p>
              <Button asChild variant="outline">
                <Link to="/auth">Vissza a bejelentkezéshez</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={(e) => void submit(e)} className="mt-4 grid gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="new-password">Új jelszó</Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={busy} className="h-10">
                Jelszó mentése
              </Button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
