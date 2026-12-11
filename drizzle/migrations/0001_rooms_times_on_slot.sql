alter table public.rooms add constraint rooms_times_on_slot check (
  (extract(epoch from open_time)::integer % (slot_minutes * 60)) = 0
  and (extract(epoch from close_time)::integer % (slot_minutes * 60)) = 0
);