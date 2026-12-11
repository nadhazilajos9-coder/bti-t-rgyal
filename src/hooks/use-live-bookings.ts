import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

/** Refetches every booking list the moment any booking is created, changed, cancelled or deleted. */
export function useLiveBookings(): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let subscribedBefore = false;
    const refresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void queryClient.invalidateQueries({ queryKey: ["bookings"] }), 250);
    };
    const channel = supabase
      .channel(`bookings-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, refresh)
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        // Changes made while the connection was down are not replayed.
        if (subscribedBefore) refresh();
        subscribedBefore = true;
      });

    return () => {
      if (timer) clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);
}
