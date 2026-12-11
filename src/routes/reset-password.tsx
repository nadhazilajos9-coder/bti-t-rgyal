
import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export const Route = createFileRoute("/reset-password")({
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;

    const recoveryHash =
      window.location.hash.includes("type=recovery") ||
      new URLSearchParams(window.location.search).get("type") === "recovery";

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((event, session) => {
        if (!active) return;

        if (event === "PASSWORD_RECOVERY" && session) {
          setRecoveryReady(true);
          setChecking(false);
        }
      });

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;

      if (!error && data.session && recoveryHash) {
        setRecoveryReady(true);
      }

      setChecking(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (password.length < 8) {
      toast.error("A jelszó legalább 8 karakter legyen.");
      return;
    }

    if (password !== confirmPassword) {
      toast.error("A két jelszó nem egyezik.");
      return;
    }

    setSaving(true);

    const { error } = await supabase.auth.updateUser({ password });

    setSaving(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("A jelszavad sikeresen megváltozott.");

    await navigate({ to: "/naptar", replace: true });
  }

  if (checking) {
    return <main className="min-h-screen flex items-center justify-center">
      <p>Visszaállító link ellenőrzése...</p>
    </main>;
  }

  if (!recoveryReady) {
    return <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-4">
        <h1 className="text-2xl font-bold">Jelszó-visszaállítás</h1>
        <p>A visszaállító link lejárt vagy már felhasználtad. Kérj új linket.</p>
        <Button onClick={() => navigate({ to: "/auth" })}>
          Vissza a bejelentkezéshez
        </Button>
      </div>
    </main>;
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={handleSubmit} className="w-full max-w-md space-y-5">
        <h1 className="text-2xl font-bold">Új jelszó megadása</h1>

        <div className="space-y-2">
          <Label htmlFor="password">Új jelszó</Label>
          <Input
            id="password"
            type="password"
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Legalább 8 karakter"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirmPassword">Új jelszó ismét</Label>
          <Input
            id="confirmPassword"
            type="password"
            minLength={8}
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Jelszó megerősítése"
          />
        </div>

        <Button type="submit" className="w-full" disabled={saving}>
          {saving ? "Mentés..." : "Új jelszó mentése"}
        </Button>
      </form>
    </main>
  );
}
