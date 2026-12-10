create extension if not exists btree_gist with schema extensions;

create type public.app_role as enum ('admin');
create type public.account_status as enum ('pending', 'approved', 'blocked');
create type public.booking_status as enum ('active', 'cancelled');

-- ---------- profiles ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  display_name text not null default '',
  status public.account_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

-- ---------- user_roles ----------
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create or replace function public.is_approved(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = _user_id and status = 'approved')
$$;
revoke execute on function public.is_approved(uuid) from public, anon;
grant execute on function public.is_approved(uuid) to authenticated, service_role;

create policy "Own profile or admin can read profiles" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create policy "Admin can update profiles" on public.profiles
  for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

create policy "Own roles or admin can read roles" on public.user_roles
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create or replace function public.profiles_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.id := old.id;
  new.created_at := old.created_at;
  new.updated_at := now();
  if auth.uid() is not null and auth.uid() = old.id and new.status is distinct from old.status then
    raise exception 'A saját fiókod állapotát nem módosíthatod.';
  end if;
  return new;
end;
$$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.profiles_guard();

-- ---------- signup handling ----------
create or replace function public.sync_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    coalesce(new.email, ''),
    left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), 120)
  )
  on conflict (id) do update set email = excluded.email;

  -- The first admin: only once the address is verified.
  if new.email_confirmed_at is not null and lower(new.email) = 'nadhazi.lajos@semmelweis.hu' then
    insert into public.user_roles (user_id, role) values (new.id, 'admin')
    on conflict (user_id, role) do nothing;
    update public.profiles set status = 'approved' where id = new.id and status = 'pending';
  end if;
  return new;
end;
$$;
revoke execute on function public.sync_auth_user() from public, anon, authenticated;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.sync_auth_user();
create trigger on_auth_user_updated after update of email, email_confirmed_at on auth.users
  for each row execute function public.sync_auth_user();

-- ---------- rooms ----------
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  location text not null default '' check (char_length(location) <= 200),
  capacity integer check (capacity is null or capacity between 1 and 1000),
  description text not null default '' check (char_length(description) <= 1000),
  open_time time not null default '08:00',
  close_time time not null default '18:00',
  open_days smallint[] not null default '{1,2,3,4,5}'
    check (open_days <@ array[1,2,3,4,5,6,7]::smallint[]),
  slot_minutes integer not null default 30 check (slot_minutes in (15, 30, 60)),
  max_days_ahead integer not null default 180 check (max_days_ahead between 1 and 730),
  bookable boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (open_time < close_time)
);
grant select, update on public.rooms to authenticated;
grant all on public.rooms to service_role;
alter table public.rooms enable row level security;

create policy "Approved users can read rooms" on public.rooms
  for select to authenticated
  using ((select public.is_approved((select auth.uid()))));

create policy "Admin can update rooms" on public.rooms
  for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

create or replace function public.rooms_touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.id := old.id;
  new.created_at := old.created_at;
  new.updated_at := now();
  new.name := btrim(new.name);
  return new;
end;
$$;
create trigger rooms_touch before update on public.rooms
  for each row execute function public.rooms_touch();

-- ---------- bookings ----------
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  booking_date date not null,
  start_time time not null,
  end_time time not null,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  organizer_name text not null check (char_length(btrim(organizer_name)) between 1 and 120),
  attendees integer not null check (attendees between 1 and 1000),
  note text not null default '' check (char_length(note) <= 1000),
  status public.booking_status not null default 'active',
  cancelled_at timestamptz,
  cancelled_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (start_time < end_time),
  -- Atomic overlap protection: two active bookings of one room can never share a moment.
  constraint bookings_no_overlap exclude using gist (
    room_id with =,
    tsrange(booking_date + start_time, booking_date + end_time, '[)') with &&
  ) where (status = 'active')
);
create index bookings_date_idx on public.bookings (booking_date);
create index bookings_user_date_idx on public.bookings (user_id, booking_date desc);

grant select, insert, update, delete on public.bookings to authenticated;
grant all on public.bookings to service_role;
alter table public.bookings enable row level security;

create policy "Approved users read active, own or (admin) all bookings" on public.bookings
  for select to authenticated
  using (
    (select public.is_approved((select auth.uid())))
    and (
      status = 'active'
      or user_id = (select auth.uid())
      or (select public.has_role((select auth.uid()), 'admin'))
    )
  );

create policy "Approved users create their own bookings" on public.bookings
  for insert to authenticated
  with check (
    (select public.is_approved((select auth.uid())))
    and user_id = (select auth.uid())
  );

create policy "Owner or admin can update bookings" on public.bookings
  for update to authenticated
  using (
    (select public.is_approved((select auth.uid())))
    and (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')))
  )
  with check (
    (select public.is_approved((select auth.uid())))
    and (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')))
  );

create policy "Admin can delete bookings" on public.bookings
  for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create or replace function public.bookings_validate()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  r public.rooms%rowtype;
  uid uuid := auth.uid();
  is_admin boolean := false;
  now_local timestamp := now() at time zone 'Europe/Budapest';
  time_changed boolean;
  size_changed boolean;
begin
  if uid is not null then
    is_admin := public.has_role(uid, 'admin');
  end if;

  new.title := btrim(new.title);
  new.organizer_name := btrim(new.organizer_name);
  new.note := btrim(coalesce(new.note, ''));
  new.updated_at := now();

  if tg_op = 'INSERT' then
    new.status := 'active';
    new.cancelled_at := null;
    new.cancelled_by := null;
    new.created_at := now();
    time_changed := true;
    size_changed := true;
  else
    new.user_id := old.user_id;
    new.room_id := old.room_id;
    new.created_at := old.created_at;

    if uid is not null and not is_admin then
      if (old.booking_date + old.end_time) <= now_local then
        raise exception 'A már lezárult foglalás nem módosítható.';
      end if;
      if old.status = 'cancelled' then
        raise exception 'A lemondott foglalás nem módosítható.';
      end if;
    end if;

    time_changed := (new.booking_date, new.start_time, new.end_time)
        is distinct from (old.booking_date, old.start_time, old.end_time)
      or (old.status = 'cancelled' and new.status = 'active');
    size_changed := new.attendees is distinct from old.attendees
      or (old.status = 'cancelled' and new.status = 'active');

    if new.status = 'cancelled' and old.status = 'active' then
      new.cancelled_at := now();
      new.cancelled_by := uid;
    elsif new.status = 'active' then
      new.cancelled_at := null;
      new.cancelled_by := null;
    else
      new.cancelled_at := old.cancelled_at;
      new.cancelled_by := old.cancelled_by;
    end if;
  end if;

  if new.status = 'active' and (time_changed or size_changed) then
    select * into r from public.rooms where id = new.room_id;
    if not found then
      raise exception 'A tárgyaló nem található.';
    end if;

    if size_changed and r.capacity is not null and new.attendees > r.capacity then
      raise exception 'A létszám meghaladja a tárgyaló férőhelyét (% fő).', r.capacity;
    end if;

    if time_changed then
      if not r.bookable then
        raise exception 'A tárgyaló foglalása jelenleg szünetel.';
      end if;
      if not (extract(isodow from new.booking_date)::smallint = any (r.open_days)) then
        raise exception 'Ezen a napon a tárgyaló nem foglalható.';
      end if;
      if new.start_time < r.open_time or new.end_time > r.close_time then
        raise exception 'A foglalás csak % és % között lehetséges.',
          to_char(r.open_time, 'HH24:MI'), to_char(r.close_time, 'HH24:MI');
      end if;
      if (extract(epoch from new.start_time)::integer % (r.slot_minutes * 60)) <> 0
         or (extract(epoch from new.end_time)::integer % (r.slot_minutes * 60)) <> 0 then
        raise exception 'A kezdés és a befejezés csak % perces idősávhatárra eshet.', r.slot_minutes;
      end if;
      if (new.booking_date + new.end_time) <= now_local then
        raise exception 'Múltbeli időpontra nem lehet foglalni.';
      end if;
      if new.booking_date > (now_local::date + r.max_days_ahead) then
        raise exception 'Legfeljebb % nappal előre lehet foglalni.', r.max_days_ahead;
      end if;
    end if;
  end if;

  return new;
end;
$$;
create trigger bookings_validate before insert or update on public.bookings
  for each row execute function public.bookings_validate();

-- The single room of the first version. No other organisational data is seeded.
insert into public.rooms (name) values ('BTI Tárgyaló');
