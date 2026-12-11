import { useEffect, useState } from "react";

import { budapestNow, type Now } from "@/lib/dates";

/** The current Budapest day and minute, refreshed often enough for slots to close on time. */
export function useNow(intervalMs = 15_000): Now {
  const [now, setNow] = useState<Now>(() => budapestNow());
  useEffect(() => {
    const tick = () =>
      setNow((prev) => {
        const next = budapestNow();
        return prev.today === next.today && prev.minutes === next.minutes ? prev : next;
      });
    const timer = setInterval(tick, intervalMs);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [intervalMs]);
  return now;
}
