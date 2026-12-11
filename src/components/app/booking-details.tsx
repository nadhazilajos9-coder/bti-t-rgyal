import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useNow } from "@/hooks/use-now";
import { hasEnded } from "@/lib/booking-logic";
import {
  deleteBooking,
  describeError,
  setBookingStatus,
  toSlot,
  type Booking,
  type Me,
  type Room,
} from "@/lib/data";
import { formatDateTime, formatDayLong, formatTimeRange } from "@/lib/dates";
import { BookingDialog } from "./booking-dialog";
import { BookingStatusBadge } from "./status-badge";

type Props = {
  booking: Booking;
  room: Room;
  me: Me;
  /** Who made the booking, when the viewer may know (admin screens). */
  bookedBy?: string;
  onClose: () => void;
};

type Confirm = "cancel" | "delete" | null;

export function BookingDetails({ booking, room, me, bookedBy, onClose }: Props) {
  const now = useNow();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);

  const mine = booking.user_id === me.userId;
  const ended = hasEnded(toSlot(booking), now);
  const active = booking.status === "active";
  // The database applies the same rule; the buttons only mirror it.
  const canChange = me.isAdmin || (mine && active && !ended);

  const action = useMutation({
    mutationFn: async (kind: "cancel" | "restore" | "delete") => {
      if (kind === "delete") await deleteBooking(booking.id);
      else await setBookingStatus(booking.id, kind === "cancel" ? "cancelled" : "active");
      return kind;
    },
    onSuccess: async (kind) => {
      await queryClient.invalidateQueries({ queryKey: ["bookings"] });
      toast.success(
        kind === "cancel"
          ? "A foglalás lemondva, az idősáv felszabadult."
          : kind === "restore"
            ? "A foglalás visszaállítva."
            : "A foglalás véglegesen törölve.",
      );
      onClose();
    },
    onError: (e) => {
      setConfirm(null);
      toast.error(describeError(e));
    },
  });

  if (editing) return <BookingDialog room={room} me={me} booking={booking} onClose={onClose} />;

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl">{booking.title}</DialogTitle>
            <DialogDescription>{room.name}</DialogDescription>
          </DialogHeader>

          <dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Dátum</dt>
            <dd className="font-medium">{formatDayLong(booking.booking_date)}</dd>
            <dt className="text-muted-foreground">Időpont</dt>
            <dd className="font-mono font-medium">{formatTimeRange(booking.start_time, booking.end_time)}</dd>
            <dt className="text-muted-foreground">Szervező</dt>
            <dd className="break-words">{booking.organizer_name}</dd>
            <dt className="text-muted-foreground">Létszám</dt>
            <dd>{booking.attendees} fő</dd>
            <dt className="text-muted-foreground">Állapot</dt>
            <dd>
              <BookingStatusBadge booking={booking} now={now} />
            </dd>
            {booking.note ? (
              <>
                <dt className="text-muted-foreground">Megjegyzés</dt>
                <dd className="whitespace-pre-wrap break-words">{booking.note}</dd>
              </>
            ) : null}
            {bookedBy ? (
              <>
                <dt className="text-muted-foreground">Foglalta</dt>
                <dd className="break-words">{bookedBy}</dd>
              </>
            ) : mine ? (
              <>
                <dt className="text-muted-foreground">Foglalta</dt>
                <dd>Te</dd>
              </>
            ) : null}
            <dt className="text-muted-foreground">Rögzítve</dt>
            <dd>{formatDateTime(booking.created_at)}</dd>
            {booking.cancelled_at ? (
              <>
                <dt className="text-muted-foreground">Lemondva</dt>
                <dd>{formatDateTime(booking.cancelled_at)}</dd>
              </>
            ) : null}
          </dl>

          {!canChange && mine ? (
            <p className="text-xs text-muted-foreground">
              {active ? "A már lezárult foglalás nem módosítható." : "A lemondott foglalás nem módosítható."}
            </p>
          ) : null}

          <DialogFooter className="flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
            {canChange && me.isAdmin ? (
              <Button variant="destructive" onClick={() => setConfirm("delete")}>
                Végleges törlés
              </Button>
            ) : null}
            {canChange && active ? (
              <Button variant="outline" onClick={() => setConfirm("cancel")}>
                Lemondás
              </Button>
            ) : null}
            {canChange && !active ? (
              <Button variant="outline" disabled={action.isPending} onClick={() => action.mutate("restore")}>
                Visszaállítás
              </Button>
            ) : null}
            {canChange && active ? <Button onClick={() => setEditing(true)}>Módosítás</Button> : null}
            {!canChange ? (
              <Button variant="outline" onClick={onClose}>
                Bezárás
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm === "delete" ? "Véglegesen törlöd a foglalást?" : "Lemondod a foglalást?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "delete"
                ? "A foglalás minden adata törlődik, és nem állítható vissza."
                : "Az idősáv felszabadul, és más is lefoglalhatja."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Mégse</AlertDialogCancel>
            <AlertDialogAction
              disabled={action.isPending}
              onClick={(e) => {
                e.preventDefault();
                if (confirm) action.mutate(confirm);
              }}
            >
              {confirm === "delete" ? "Igen, törlöm" : "Igen, lemondom"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
