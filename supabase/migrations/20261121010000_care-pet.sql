-- Pet care (MP1–MP7). Employers (owner / co-employer) configure pets and schedules; anyone who
-- does care (owner, co-employer, family, helper) logs feeds, walks, health notes and ticks off
-- grooming / meds / vet visits; viewers read only. Child rows carry household_id and reference
-- the pet by (id, household_id) so a row can never point at another household's pet.

create or replace function public.is_pet_carer(hh uuid) returns boolean
language sql stable set search_path = public as $$ select public.has_role(hh, array['owner','coEmployer','family','helper']::public.member_role[]) $$;
grant execute on function public.is_pet_carer(uuid) to authenticated;

-- Non-employers may only change the "done" columns named in the trigger arguments.
create or replace function public.pet_guard_carer_update() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.is_employer(old.household_id) then return new; end if;
  if (to_jsonb(new) - tg_argv::text[]) is distinct from (to_jsonb(old) - tg_argv::text[]) then
    raise exception 'only employers can change % settings', tg_table_name using errcode = '42501';
  end if;
  return new;
end $$;

create table public.pet_profiles (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  pet_type text not null check (pet_type in ('dog', 'cat', 'bird', 'fish', 'hamster', 'rabbit', 'other')),
  breed text check (char_length(breed) <= 60),
  diet text check (char_length(diet) <= 300),
  allergies text[] not null default '{}' check (cardinality(allergies) <= 20),
  vet_clinic text check (char_length(vet_clinic) <= 100),
  vet_phone text check (vet_phone ~ '^\+?[0-9 -]{8,16}$'),
  microchip text check (microchip ~ '^([0-9]{9,10}|[0-9]{15})$'),
  lang text not null default 'en',
  created_at timestamptz not null default now(),
  unique (id, household_id)
);
create index pet_profiles_household_idx on public.pet_profiles (household_id);

create table public.pet_feeding_schedule (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  pet_id uuid not null,
  feed_time time not null,
  food text not null check (char_length(food) between 1 and 80),
  portion text not null check (char_length(portion) between 1 and 40),
  photo_path text check (char_length(photo_path) <= 500),
  lang text not null default 'en',
  unique (id, household_id),
  foreign key (pet_id, household_id) references public.pet_profiles (id, household_id) on delete cascade
);
create index pet_feeding_schedule_pet_idx on public.pet_feeding_schedule (pet_id);

create table public.pet_feed_logs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  schedule_id uuid not null,
  fed_on date not null default current_date,
  fed_at timestamptz not null default now(),
  by_user uuid not null default auth.uid() references auth.users (id),
  unique (schedule_id, fed_on),
  foreign key (schedule_id, household_id) references public.pet_feeding_schedule (id, household_id) on delete cascade
);

create table public.pet_care_logs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  pet_id uuid not null,
  duty text not null check (duty in ('walk', 'litter', 'cageClean', 'tankClean', 'waterChange')),
  slot text not null default 'any' check (slot = 'any' or slot ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  done_on date not null default current_date,
  done_at timestamptz not null default now(),
  by_user uuid not null default auth.uid() references auth.users (id),
  unique (pet_id, duty, slot, done_on),
  foreign key (pet_id, household_id) references public.pet_profiles (id, household_id) on delete cascade
);

create table public.pet_grooming (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  pet_id uuid not null,
  kind text not null check (kind in ('grooming', 'bath', 'nails')),
  every_weeks smallint not null check (every_weeks between 1 and 52),
  last_done date,
  created_on date not null default current_date,
  foreign key (pet_id, household_id) references public.pet_profiles (id, household_id) on delete cascade
);

create table public.pet_medications (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  pet_id uuid not null,
  kind text not null check (kind in ('medication', 'vaccination', 'licence')),
  name text not null check (char_length(name) between 1 and 80),
  dose text check (char_length(dose) <= 60),
  every_days smallint not null default 0 check (every_days between 0 and 1095),
  next_due date not null,
  last_done date,
  active boolean not null default true,
  lang text not null default 'en',
  foreign key (pet_id, household_id) references public.pet_profiles (id, household_id) on delete cascade
);
create index pet_medications_due_idx on public.pet_medications (household_id, next_due) where active;

create table public.pet_appointments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  pet_id uuid not null,
  appt_at timestamptz not null,
  clinic text not null check (char_length(clinic) between 1 and 100),
  reason text not null check (char_length(reason) between 1 and 200),
  lang text not null default 'en',
  done boolean not null default false,
  foreign key (pet_id, household_id) references public.pet_profiles (id, household_id) on delete cascade
);

create table public.pet_health_notes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  pet_id uuid not null,
  symptom text not null check (symptom in ('vomiting', 'notEating', 'injury', 'diarrhoea', 'lethargy', 'other')),
  note text not null default '' check (char_length(note) <= 500),
  lang text not null default 'en',
  created_at timestamptz not null default now(),
  by_user uuid not null default auth.uid() references auth.users (id),
  foreign key (pet_id, household_id) references public.pet_profiles (id, household_id) on delete cascade
);

create trigger pet_grooming_carer_update before update on public.pet_grooming
  for each row execute function public.pet_guard_carer_update('last_done');
create trigger pet_medications_carer_update before update on public.pet_medications
  for each row execute function public.pet_guard_carer_update('last_done', 'next_due', 'active');
create trigger pet_appointments_carer_update before update on public.pet_appointments
  for each row execute function public.pet_guard_carer_update('done');

-- ---------- RLS ----------
alter table public.pet_profiles enable row level security;
alter table public.pet_feeding_schedule enable row level security;
alter table public.pet_feed_logs enable row level security;
alter table public.pet_care_logs enable row level security;
alter table public.pet_grooming enable row level security;
alter table public.pet_medications enable row level security;
alter table public.pet_appointments enable row level security;
alter table public.pet_health_notes enable row level security;

grant select, insert, update, delete on
  public.pet_profiles, public.pet_feeding_schedule, public.pet_feed_logs, public.pet_care_logs,
  public.pet_grooming, public.pet_medications, public.pet_appointments, public.pet_health_notes
  to authenticated;

-- Configuration: members read, employers write.
create policy pet_profiles_select on public.pet_profiles for select to authenticated using (public.is_member(household_id));
create policy pet_profiles_insert on public.pet_profiles for insert to authenticated with check (public.is_employer(household_id));
create policy pet_profiles_update on public.pet_profiles for update to authenticated
  using (public.is_employer(household_id)) with check (public.is_employer(household_id));
create policy pet_profiles_delete on public.pet_profiles for delete to authenticated using (public.is_employer(household_id));

create policy pet_feeding_select on public.pet_feeding_schedule for select to authenticated using (public.is_member(household_id));
create policy pet_feeding_insert on public.pet_feeding_schedule for insert to authenticated with check (public.is_employer(household_id));
create policy pet_feeding_update on public.pet_feeding_schedule for update to authenticated
  using (public.is_employer(household_id)) with check (public.is_employer(household_id));
create policy pet_feeding_delete on public.pet_feeding_schedule for delete to authenticated using (public.is_employer(household_id));

-- Schedules carers tick off: employers configure; carers may update (trigger limits them to the done columns).
create policy pet_grooming_select on public.pet_grooming for select to authenticated using (public.is_member(household_id));
create policy pet_grooming_insert on public.pet_grooming for insert to authenticated with check (public.is_employer(household_id));
create policy pet_grooming_update on public.pet_grooming for update to authenticated
  using (public.is_pet_carer(household_id)) with check (public.is_pet_carer(household_id));
create policy pet_grooming_delete on public.pet_grooming for delete to authenticated using (public.is_employer(household_id));

create policy pet_medications_select on public.pet_medications for select to authenticated using (public.is_member(household_id));
create policy pet_medications_insert on public.pet_medications for insert to authenticated with check (public.is_employer(household_id));
create policy pet_medications_update on public.pet_medications for update to authenticated
  using (public.is_pet_carer(household_id)) with check (public.is_pet_carer(household_id));
create policy pet_medications_delete on public.pet_medications for delete to authenticated using (public.is_employer(household_id));

create policy pet_appointments_select on public.pet_appointments for select to authenticated using (public.is_member(household_id));
create policy pet_appointments_insert on public.pet_appointments for insert to authenticated with check (public.is_employer(household_id));
create policy pet_appointments_update on public.pet_appointments for update to authenticated
  using (public.is_pet_carer(household_id)) with check (public.is_pet_carer(household_id));
create policy pet_appointments_delete on public.pet_appointments for delete to authenticated using (public.is_employer(household_id));

-- Logs: carers write their own rows; members read; employers or the author may delete (undo).
create policy pet_feed_logs_select on public.pet_feed_logs for select to authenticated using (public.is_member(household_id));
create policy pet_feed_logs_insert on public.pet_feed_logs for insert to authenticated
  with check (public.is_pet_carer(household_id) and by_user = auth.uid());
create policy pet_feed_logs_delete on public.pet_feed_logs for delete to authenticated
  using (public.is_employer(household_id) or (by_user = auth.uid() and public.is_pet_carer(household_id)));

create policy pet_care_logs_select on public.pet_care_logs for select to authenticated using (public.is_member(household_id));
create policy pet_care_logs_insert on public.pet_care_logs for insert to authenticated
  with check (public.is_pet_carer(household_id) and by_user = auth.uid());
create policy pet_care_logs_delete on public.pet_care_logs for delete to authenticated
  using (public.is_employer(household_id) or (by_user = auth.uid() and public.is_pet_carer(household_id)));

create policy pet_health_notes_select on public.pet_health_notes for select to authenticated using (public.is_member(household_id));
create policy pet_health_notes_insert on public.pet_health_notes for insert to authenticated
  with check (public.is_pet_carer(household_id) and by_user = auth.uid());
create policy pet_health_notes_delete on public.pet_health_notes for delete to authenticated using (public.is_employer(household_id));
