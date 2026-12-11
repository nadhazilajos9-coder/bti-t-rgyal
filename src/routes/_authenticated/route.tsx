import { createFileRoute, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";

import { BrandMark } from "@/components/app/brand";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    let { data } = await supabase.auth.getUser();

    if (!data.user && location.pathname === "/kijelzo") {
      const { data: anonymous, error } = await supabase.auth.signInAnonymously();

      if (error || !anonymous.user) {
        throw redirect({ to: "/auth" });
      }

      data = { user: anonymous.user };
    }

    if (!data.user) throw redirect({ to: "/auth" });

    if (data.user.is_anonymous && location.pathname !== "/kijelzo") {
      throw redirect({ to: "/kijelzo" });
    }
  },
  component: AppLayout,
});

function AppLayout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5">
          <BrandMark className="bg-primary-foreground/10" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-xl font-bold leading-none">BTI Tárgyaló</p>
            <p className="truncate text-[11px] text-primary-foreground/70">
              Semmelweis Egyetem · Biztonságtechnikai Igazgatóság
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void signOut()}
            className="shrink-0 text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
          >
            <LogOut />
            Kijelentkezés
          </Button>
        </div>
        <div className="brand-edge h-1" />
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-5">
        <Outlet />
      </main>
    </div>
  );
}
