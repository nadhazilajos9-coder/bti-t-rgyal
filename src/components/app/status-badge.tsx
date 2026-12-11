import { hasEnded } from "@/lib/booking-logic";
import { toSlot, type AccountStatus, type Booking } from "@/lib/data";
import type { Now } from "@/lib/dates";
import { cn } from "@/lib/utils";

const base = "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap";

export function BookingStatusBadge({ booking, now }: { booking: Booking; now: Now }) {
  if (booking.status === "cancelled")
    return <span className={cn(base, "bg-destructive/10 text-destructive")}>Lemondva</span>;
  if (hasEnded(toSlot(booking), now))
    return <span className={cn(base, "bg-muted text-muted-foreground")}>Lezárult</span>;
  return <span className={cn(base, "bg-success/15 text-success")}>Aktív</span>;
}

const accountLabel: Record<AccountStatus, string> = {
  pending: "Jóváhagyásra vár",
  approved: "Jóváhagyva",
  blocked: "Letiltva",
};

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  return (
    <span
      className={cn(
        base,
        status === "approved" && "bg-success/15 text-success",
        status === "pending" && "bg-brand/30 text-brand-foreground",
        status === "blocked" && "bg-destructive/10 text-destructive",
      )}
    >
      {accountLabel[status]}
    </span>
  );
}
