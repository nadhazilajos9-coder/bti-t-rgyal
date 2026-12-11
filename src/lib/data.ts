
// All reads and writes go through the signed-in browser client, so the database's row-level
// security decides what each person may see or change; nothing here grants access by itself.
import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { RoomRules, Slot } from "./booking-logic";
import { toMinutes } from "./dates";

type Tables = Database["public"]["Tables"];
export type Booking = Tables["bookings"]["Row"];
export type Room = Tables["rooms"]["Row"];
export type Profile = Tables["profiles"]["Row"];
export type AccountStatus = Database["public"]["Enums"]["account_status"];
export type BookingStatus = Database["public"]["Enums"]["booking_status"];

export type Me = {
  userId: string;
  email: string;
  profile: Profile | null;
  isAdmin: boolean;
};

export function roomRules(room: Room): RoomRules {
  return {
    openMinutes: toMinutes(room.open_time),
    closeMinutes: toMinutes(room.close_time),
    openDays: room.open_days,
    slotMinutes: room.slot_minutes,
    maxDaysAhead: room.max_days_ahead,
    bookable: room.bookable,
    capacity: room.capacity,
  };
}

export function toSlot(b: Booking): Slot {
  return {
    id: b.id,
    date: b.booking_date,
    startMinutes: toMinutes(b.start_time),
    endMinutes: toMinutes(b.end_time),
    status: b.status,
  };
}

export const CONFLICT_MESSAGE =
  "Erre az időszakra már van foglalás. Válassz másik időpontot.";
const NO_PERMISSION = "Nincs jogosultságod ehhez a művelethez.";

/** Turns a database or network failure into a Hungarian sentence for the user. */
export function describeError(error: unknown): string {
  const e = (error ?? {}) as { code?: string; message?: string };

  if (e.code === "23P01") return CONFLICT_MESSAGE;
  if (e.code === "42501") return NO_PERMISSION;
  if (e.code === "P0001" && e.message) return e.message;
  if (e.code === "23514")
    return "Az egyik megadott érték nem megengedett. Ellenőrizd az adatokat.";

  if (e.message && /fetch|network/i.test(e.message)) {
    return "Nincs kapcsolat a szerverrel. Ellenőrizd az internetet, és próbáld újra.";
  }

  if (error instanceof Error && !e.code) return error.message;

  return "A művelet nem sikerült. Próbáld újra.";
}

export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: async (): Promise<Me | null> => {
    const { data: auth } = await supabase.auth.getUser();
    const user = auth.user;

    if (!user) return null;

    const [profile, roles] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", user.id),
    ]);

    if (profile.error) throw profile.error;
    if (roles.error) throw roles.error;

    return {
      userId: user.id,
      email: user.email ?? "",
      profile: profile.data,
      isAdmin: roles.data.some((r) => r.role === "admin"),
    };
  },
});

const roomResult = useQuery(displayRoomQuery);
  queryKey: ["room"],
export const roomQuery = queryOptions({
  queryKey: ["room"],
  queryFn: async (): Promise<Room | null> => {
    const { data, error } = await supabase
      .from("rooms")
      .select("*")
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    return data;
  },
});

export const displayRoomQuery = queryOptions({
  queryKey: ["display-room"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("display_room")
      .select("name")
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    return data;
  },
});

/** Active bookings between two days (inclusive): what the calendar and the door display show. */
export function bookingsRangeQuery(from: string, to: string) {
  return queryOptions({
    queryKey: ["bookings", "range", from, to],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("display_bookings")
        .select("*")
        .order("booking_date")
        .order("start_time");

      if (error) throw error;
      return (data ?? []) as Booking[];
    },
  });
}

export function myBookingsQuery(userId: string) {
  return queryOptions({
    queryKey: ["bookings", "mine", userId],
    queryFn: async (): Promise<Booking[]> => {
      const { data, error } = await supabase
        .from("bookings")
        .select("*")
        .eq("user_id", userId)
        .order("booking_date", { ascending: false })
        .order("start_time", { ascending: false })
        .limit(500);

      if (error) throw error;
      return data;
    },
  });
}

export const allBookingsQuery = queryOptions({
  queryKey: ["bookings", "all"],
  queryFn: async (): Promise<Booking[]> => {
    const { data, error } = await supabase
      .from("bookings")
      .select("*")
      .order("booking_date", { ascending: false })
      .order("start_time", { ascending: false })
      .limit(1000);

    if (error) throw error;
    return data;
  },
});

export const profilesQuery = queryOptions({
  queryKey: ["profiles"],
  queryFn: async (): Promise<Profile[]> => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .order("created_at");

    if (error) throw error;
    return data;
  },
});

export const adminIdsQuery = queryOptions({
  queryKey: ["admin-ids"],
  queryFn: async (): Promise<string[]> => {
    const { data, error } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "admin");

    if (error) throw error;
    return data.map((r) => r.user_id);
  },
});

export type BookingFields = {
  booking_date: string;
  start_time: string;
  end_time: string;
  title: string;
  organizer_name: string;
  attendees: number;
  note: string;
};

// The database silently changes nothing when row-level security hides the row, so every write
// asks for the changed row back and treats "none" as a refusal.
function requireRow(rows: unknown[] | null): void {
  if (!rows || rows.length === 0) {
    throw new Error(NO_PERMISSION);
  }
}

export async function createBooking(
  roomId: string,
  userId: string,
  fields: BookingFields
) {
  const { error } = await supabase
    .from("bookings")
    .insert({ ...fields, room_id: roomId, user_id: userId });

  if (error) throw error;
}

export async function updateBooking(id: string, fields: BookingFields) {
  const { data, error } = await supabase
    .from("bookings")
    .update(fields)
    .eq("id", id)
    .select("id");

  if (error) throw error;
  requireRow(data);
}

export async function setBookingStatus(
  id: string,
  status: BookingStatus
) {
  const { data, error } = await supabase
    .from("bookings")
    .update({ status })
    .eq("id", id)
    .select("id");

  if (error) throw error;
  requireRow(data);
}

export async function deleteBooking(id: string) {
  const { data, error } = await supabase
    .from("bookings")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) throw error;
  requireRow(data);
}

export async function setAccountStatus(
  id: string,
  status: AccountStatus
) {
  const { data, error } = await supabase
    .from("profiles")
    .update({ status })
    .eq("id", id)
    .select("id");

  if (error) throw error;
  requireRow(data);
}

export type RoomFields = Pick<
  Room,
  | "name"
  | "location"
  | "capacity"
  | "description"
  | "open_time"
  | "close_time"
  | "open_days"
  | "slot_minutes"
  | "max_days_ahead"
  | "bookable"
>;

export async function updateRoom(id: string, fields: RoomFields) {
  const { data, error } = await supabase
    .from("rooms")
    .update(fields)
    .eq("id", id)
    .select("id");

  if (error) throw error;
  requireRow(data);
}
