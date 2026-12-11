

-- Külön, korlátozott hozzáférés a tablet kijelzőjéhez.
-- Csak a mai, aktív foglalások szükséges adatai láthatók.

CREATE OR REPLACE VIEW public.display_bookings
WITH (security_barrier = true)
AS
SELECT
  id,
  booking_date,
  start_time,
  end_time,
  title,
  organizer_name,
  attendees,
  status
FROM public.bookings
WHERE
  status = 'active'
  AND booking_date = (now() AT TIME ZONE 'Europe/Budapest')::date;

-- A kijelzőnek csak a tárgyaló neve szükséges.
CREATE OR REPLACE VIEW public.display_room
WITH (security_barrier = true)
AS
SELECT name
FROM public.rooms
ORDER BY created_at
LIMIT 1;

-- A névtelen és bejelentkezett felhasználók
-- kizárólag ezt a két korlátozott nézetet olvashatják.
REVOKE ALL ON public.display_bookings FROM PUBLIC;
REVOKE ALL ON public.display_room FROM PUBLIC;

GRANT SELECT ON public.display_bookings TO anon, authenticated;
GRANT SELECT ON public.display_room TO anon, authenticated;
