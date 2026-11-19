-- HomeKaki care-child (MC1–MC9): child profiles, pick-up allow-list, timetable, check-ins, meals,
-- routines, baby log, school items, appointments and daily notes.
-- Employers (owner / co-employer) configure; carers (family + helper) log; viewers read only.

create or replace function public.care_child_can_log(hh uuid) returns boolean
language sql stable set search_path = public as $$
  select public.has_role(hh, array['owner','coEmployer','family','helper']::public.member_role[])
$$;
grant execute on function public.care_child_can_log(uuid) to authenticated;

-- ---------- MC1 profiles & pick-up allow-list ----------
create table public.child_profiles (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  date_of_birth date not null check (date_of_birth <= current_date),
  school text not null default '' check (char_length(school) <= 80),
  class_name text not null default '' check (char_length(class_name) <= 30),
  allergies text[] not null default '{}' check (cardinality(allergies) <= 20),
  diet text not null default '' check (char_length(diet) <= 200),
  emergency_contacts jsonb not null default '[]' check (jsonb_typeof(emergency_contacts) = 'array'),
  daily_notes_enabled boolean not null default true,
  avatar_emoji text not null default '🧒' check (char_length(avatar_emoji) between 1 and 8),
  created_at timestamptz not null default now(),
  unique (id, household_id)
);
create index child_profiles_household_idx on public.child_profiles (household_id);

create table public.pickup_authorizations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  child_id uuid not null,
  name text not null check (char_length(name) between 1 and 60),
  relationship text not null check (char_length(relationship) between 1 and 40),
  phone text not null check (phone ~ '^\+?[0-9][0-9 -]{6,18}[0-9]$'),
  created_at timestamptz not null default now(),
  foreign key (child_id, household_id) references public.child_profiles (id, household_id) on delete cascade
);
create index pickup_authorizations_child_idx on public.pickup_authorizations (child_id);

-- ---------- MC2 timetable ----------
create table public.child_timetable (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  child_id uuid not null,
  kind text not null check (kind in ('schoolBus', 'dropOff', 'pickUp', 'tuition', 'cca', 'enrichment', 'pe')),
  label text not null default '' check (char_length(label) <= 60),
  label_lang text not null default 'en',
  days_of_week smallint[] not null check (cardinality(days_of_week) between 1 and 7 and days_of_week <@ array[0,1,2,3,4,5,6]::smallint[]),
  starts_at time not null,
  place text not null default '' check (char_length(place) <= 80),
  task_id text,
  unique (household_id, id),
  foreign key (child_id, household_id) references public.child_profiles (id, household_id) on delete cascade
);
create index child_timetable_child_idx on public.child_timetable (child_id);

-- ---------- MC3 check-ins ----------
create table public.child_checkins (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  child_id uuid not null,
  kind text not null check (kind in ('pickedUp', 'droppedOff')),
  checked_in_at timestamptz not null default now(),
  checked_in_by uuid not null default auth.uid() references auth.users (id),
  timetable_id uuid,
  -- null = the carer who checked in did the pick-up herself; otherwise an allow-listed name (policy below)
  collected_by text check (char_length(collected_by) <= 60),
  foreign key (child_id, household_id) references public.child_profiles (id, household_id) on delete cascade,
  foreign key (household_id, timetable_id) references public.child_timetable (household_id, id) on delete set null (timetable_id)
);
create index child_checkins_child_idx on public.child_checkins (child_id, checked_in_at desc);

-- ---------- MC4 meals ----------
create table public.child_meals (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  child_id uuid not null,
  slot text not null check (slot in ('breakfast', 'lunchbox', 'snack', 'dinner')),
  days_of_week smallint[] not null check (cardinality(days_of_week) between 1 and 7 and days_of_week <@ array[0,1,2,3,4,5,6]::smallint[]),
  text text not null check (char_length(text) between 1 and 120),
  lang text not null default 'en',
  foreign key (child_id, household_id) references public.child_profiles (id, household_id) on delete cascade
);

-- ---------- MC5 routines ----------
create table public.child_routines (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  child_id uuid not null,
  kind text not null check (kind in ('bath', 'homework', 'screenTime', 'bedtime')),
  starts_at time not null,
  days_of_week smallint[] not null check (cardinality(days_of_week) between 1 and 7 and days_of_week <@ array[0,1,2,3,4,5,6]::smallint[]),
  minutes smallint check (minutes between 5 and 240),
  check (kind <> 'screenTime' or minutes is not null),
  foreign key (child_id, household_id) references public.child_profiles (id, household_id) on delete cascade
);

-- ---------- MC6 baby log ----------
create table public.baby_logs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  child_id uuid not null,
  kind text not null check (kind in ('feed', 'diaper', 'nap', 'temperature')),
  logged_by uuid not null default auth.uid() references auth.users (id),
  logged_at timestamptz not null default now(),
  ml smallint check (ml between 5 and 400),
  wet boolean,
  dirty boolean,
  nap_end_at timestamptz,
  celsius numeric(3, 1) check (celsius between 34 and 43),
  check (
    (kind = 'feed' and ml is not null) or
    (kind = 'diaper' and (coalesce(wet, false) or coalesce(dirty, false))) or
    (kind = 'nap' and (nap_end_at is null or nap_end_at >= logged_at)) or
    (kind = 'temperature' and celsius is not null)
  ),
  foreign key (child_id, household_id) references public.child_profiles (id, household_id) on delete cascade
);
create index baby_logs_child_idx on public.baby_logs (child_id, logged_at desc);

-- ---------- MC7 school items ----------
create table public.child_school_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  child_id uuid not null,
  kind text not null check (kind in ('libraryBook', 'form', 'item')),
  text text not null check (char_length(text) between 1 and 120),
  lang text not null default 'en',
  due_date date,
  needs_parent boolean not null default false,
  status text not null default 'open' check (status in ('open', 'requested', 'done')),
  foreign key (child_id, household_id) references public.child_profiles (id, household_id) on delete cascade
);

-- ---------- MC8 appointments ----------
create table public.child_appointments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  child_id uuid not null,
  kind text not null check (kind in ('doctor', 'vaccination', 'dental')),
  text text not null check (char_length(text) between 1 and 120),
  lang text not null default 'en',
  starts_at timestamptz not null,
  place text not null default '' check (char_length(place) <= 80),
  remind_days_before smallint not null default 1 check (remind_days_before between 0 and 14),
  done boolean not null default false,
  foreign key (child_id, household_id) references public.child_profiles (id, household_id) on delete cascade
);

-- Carers may only tick an appointment off; everything else stays employer-controlled.
create or replace function public.child_appointments_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if not public.is_employer(old.household_id)
     and (new.household_id, new.child_id, new.kind, new.text, new.lang, new.starts_at, new.place, new.remind_days_before)
         is distinct from (old.household_id, old.child_id, old.kind, old.text, old.lang, old.starts_at, old.place, old.remind_days_before) then
    raise exception 'only employers can change appointment details';
  end if;
  return new;
end $$;
create trigger child_appointments_guard before update on public.child_appointments
  for each row execute function public.child_appointments_guard();

-- ---------- MC9 daily notes ----------
create table public.child_daily_notes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  child_id uuid not null,
  note_date date not null default current_date,
  text text not null default '' check (char_length(text) <= 500),
  lang text not null default 'en',
  photo_path text check (char_length(photo_path) <= 300),
  sent_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  check (char_length(text) > 0 or photo_path is not null),
  foreign key (child_id, household_id) references public.child_profiles (id, household_id) on delete cascade
);
create index child_daily_notes_child_idx on public.child_daily_notes (child_id, created_at desc);

-- Security definer so the policies can read these without recursing through RLS; both answer only
-- for the caller's own households so outsiders can't probe a child's settings or pick-up list.
create or replace function public.child_daily_notes_enabled(p_child uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select daily_notes_enabled from public.child_profiles
    where id = p_child and public.is_member(household_id)), false)
$$;
create or replace function public.child_pickup_allowed(p_child uuid, p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pickup_authorizations
    where child_id = p_child and lower(name) = lower(trim(p_name)) and public.is_member(household_id))
$$;
revoke all on function public.child_daily_notes_enabled(uuid), public.child_pickup_allowed(uuid, text) from public, anon;
grant execute on function public.child_daily_notes_enabled(uuid), public.child_pickup_allowed(uuid, text) to authenticated;

-- ---------- RLS ----------
alter table public.child_profiles enable row level security;
alter table public.pickup_authorizations enable row level security;
alter table public.child_timetable enable row level security;
alter table public.child_checkins enable row level security;
alter table public.child_meals enable row level security;
alter table public.child_routines enable row level security;
alter table public.baby_logs enable row level security;
alter table public.child_school_items enable row level security;
alter table public.child_appointments enable row level security;
alter table public.child_daily_notes enable row level security;

grant select, insert, update, delete on
  public.child_profiles, public.pickup_authorizations, public.child_timetable, public.child_checkins, public.child_meals,
  public.child_routines, public.baby_logs, public.child_school_items, public.child_appointments, public.child_daily_notes
  to authenticated;

-- Every member (viewer included) reads their own household's child data.
create policy child_profiles_select on public.child_profiles for select to authenticated using (public.is_member(household_id));
create policy pickup_authorizations_select on public.pickup_authorizations for select to authenticated using (public.is_member(household_id));
create policy child_timetable_select on public.child_timetable for select to authenticated using (public.is_member(household_id));
create policy child_checkins_select on public.child_checkins for select to authenticated using (public.is_member(household_id));
create policy child_meals_select on public.child_meals for select to authenticated using (public.is_member(household_id));
create policy child_routines_select on public.child_routines for select to authenticated using (public.is_member(household_id));
create policy baby_logs_select on public.baby_logs for select to authenticated using (public.is_member(household_id));
create policy child_school_items_select on public.child_school_items for select to authenticated using (public.is_member(household_id));
create policy child_appointments_select on public.child_appointments for select to authenticated using (public.is_member(household_id));
create policy child_daily_notes_select on public.child_daily_notes for select to authenticated using (public.is_member(household_id));

-- Employer-configured: profiles, pick-up allow-list, timetable, routines, appointment details.
create policy child_profiles_write on public.child_profiles for all to authenticated
  using (public.is_employer(household_id)) with check (public.is_employer(household_id));
create policy pickup_authorizations_write on public.pickup_authorizations for all to authenticated
  using (public.is_employer(household_id)) with check (public.is_employer(household_id));
create policy child_timetable_write on public.child_timetable for all to authenticated
  using (public.is_employer(household_id)) with check (public.is_employer(household_id));
create policy child_routines_write on public.child_routines for all to authenticated
  using (public.is_employer(household_id)) with check (public.is_employer(household_id));
create policy child_appointments_insert on public.child_appointments for insert to authenticated
  with check (public.is_employer(household_id));
create policy child_appointments_update on public.child_appointments for update to authenticated
  using (public.care_child_can_log(household_id)) with check (public.care_child_can_log(household_id));
create policy child_appointments_delete on public.child_appointments for delete to authenticated
  using (public.is_employer(household_id));

-- Carer-logged: check-ins (as yourself, collector must be on the allow-list), baby log, meals, school items, notes.
create policy child_checkins_insert on public.child_checkins for insert to authenticated
  with check (
    public.care_child_can_log(household_id) and checked_in_by = auth.uid()
    -- Product policy (confirmed 2026-11-20): null collected_by = the carer in checked_in_by collected the child herself.
    and (collected_by is null or public.child_pickup_allowed(child_id, collected_by))
  );
create policy child_checkins_delete on public.child_checkins for delete to authenticated
  using (public.is_employer(household_id));

create policy baby_logs_insert on public.baby_logs for insert to authenticated
  with check (public.care_child_can_log(household_id) and logged_by = auth.uid());
create policy baby_logs_update on public.baby_logs for update to authenticated
  using (public.care_child_can_log(household_id) and (logged_by = auth.uid() or public.is_employer(household_id)))
  with check (public.care_child_can_log(household_id) and logged_by = auth.uid());
create policy baby_logs_delete on public.baby_logs for delete to authenticated
  using (public.is_employer(household_id) or logged_by = auth.uid());

create policy child_meals_write on public.child_meals for all to authenticated
  using (public.care_child_can_log(household_id)) with check (public.care_child_can_log(household_id));

create policy child_school_items_insert on public.child_school_items for insert to authenticated
  with check (public.care_child_can_log(household_id));
create policy child_school_items_update on public.child_school_items for update to authenticated
  using (public.care_child_can_log(household_id)) with check (public.care_child_can_log(household_id));
create policy child_school_items_delete on public.child_school_items for delete to authenticated
  using (public.is_employer(household_id));

create policy child_daily_notes_insert on public.child_daily_notes for insert to authenticated
  with check (
    public.care_child_can_log(household_id) and sent_by = auth.uid() and public.child_daily_notes_enabled(child_id)
  );
create policy child_daily_notes_delete on public.child_daily_notes for delete to authenticated
  using (public.is_employer(household_id) or sent_by = auth.uid());
