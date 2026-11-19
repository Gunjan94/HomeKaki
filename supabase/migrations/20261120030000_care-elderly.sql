-- HomeKaki care-elderly (ME1-ME9): elderly profiles, medicines + doses, meals/fluids,
-- health readings, appointments, daily wellbeing checks.
-- Employers (owner/coEmployer) configure; owner/coEmployer/family/helper log; viewer reads.
-- Child rows carry household_id and a composite FK to the profile so a row can never
-- point at another household's elder. Photos are Supabase Storage paths under the household's own folder.

create or replace function public.can_log_care(hh uuid) returns boolean
language sql stable set search_path = public as $$
  select public.has_role(hh, array['owner','coEmployer','family','helper']::public.member_role[])
$$;
grant execute on function public.can_log_care(uuid) to authenticated;

-- Lets an elder be linked to a member of the same household only (composite FK below).
alter table public.household_members add constraint household_members_household_id_id_key unique (household_id, id);

create table public.elderly_profiles (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  member_id uuid,
  name text not null check (char_length(name) between 1 and 60),
  birth_year smallint check (birth_year between 1900 and 2100),
  conditions text[] not null default '{}' check (cardinality(conditions) <= 20),
  allergies text[] not null default '{}' check (cardinality(allergies) <= 20),
  diet text[] not null default '{}' check (cardinality(diet) <= 20),
  mobility_notes text check (char_length(mobility_notes) <= 500),
  doctor_name text check (char_length(doctor_name) <= 80),
  clinic text check (char_length(clinic) <= 120),
  emergency_contact_name text check (char_length(emergency_contact_name) <= 60),
  emergency_contact_phone text check (char_length(emergency_contact_phone) <= 30),
  thresholds jsonb not null default '{}'::jsonb check (jsonb_typeof(thresholds) = 'object'),
  care_enabled boolean not null default true,
  photo_url text check (photo_url is null or (char_length(photo_url) <= 2000
    and starts_with(photo_url, household_id::text || '/') and position('..' in photo_url) = 0)),
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, id),
  foreign key (household_id, member_id) references public.household_members (household_id, id) on delete set null (member_id)
);

create table public.medications (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  elderly_id uuid not null,
  name text not null check (char_length(name) between 1 and 80),
  dose text not null default '' check (char_length(dose) <= 80),
  times time[] not null default '{}',
  with_food boolean not null default false,
  stock integer not null default 0 check (stock >= 0),
  units_per_dose integer not null default 1 check (units_per_dose > 0),
  low_at integer not null default 5 check (low_at >= 0),
  restock_requested_at timestamptz,
  photo_url text check (photo_url is null or (char_length(photo_url) <= 2000
    and starts_with(photo_url, household_id::text || '/') and position('..' in photo_url) = 0)),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (household_id, id),
  foreign key (household_id, elderly_id) references public.elderly_profiles (household_id, id) on delete cascade
);

create table public.medication_doses (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  medication_id uuid not null,
  scheduled_for timestamptz not null,
  given_at timestamptz not null default now(),
  given_by uuid not null default auth.uid() references auth.users (id),
  note text check (char_length(note) <= 300),
  unique (medication_id, scheduled_for),
  foreign key (household_id, medication_id) references public.medications (household_id, id) on delete cascade
);

create table public.meal_fluid_logs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  elderly_id uuid not null,
  kind text not null check (kind in ('meal', 'fluid')),
  description text not null default '' check (char_length(description) <= 300),
  amount_ml integer check (amount_ml between 0 and 5000),
  portion text check (portion in ('none', 'some', 'half', 'most', 'all')),
  tags text[] not null default '{}',
  logged_at timestamptz not null default now(),
  logged_by uuid not null default auth.uid() references auth.users (id),
  foreign key (household_id, elderly_id) references public.elderly_profiles (household_id, id) on delete cascade
);

create table public.health_readings (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  elderly_id uuid not null,
  kind text not null check (kind in ('bp', 'glucose', 'weight', 'temperature', 'spo2', 'pulse')),
  value numeric not null,
  value2 numeric,
  note text check (char_length(note) <= 300),
  measured_at timestamptz not null default now(),
  logged_by uuid not null default auth.uid() references auth.users (id),
  -- plausible ranges (bp mmHg, glucose mmol/L, weight kg, temperature °C, spo2 %, pulse bpm); value2 is diastolic bp
  check (coalesce(case kind
    when 'bp' then value between 50 and 260 and value2 between 30 and 160
    when 'glucose' then value between 1 and 35 and value2 is null
    when 'weight' then value between 20 and 250 and value2 is null
    when 'temperature' then value between 30 and 45 and value2 is null
    when 'spo2' then value between 50 and 100 and value2 is null
    when 'pulse' then value between 20 and 250 and value2 is null
  end, false)),
  foreign key (household_id, elderly_id) references public.elderly_profiles (household_id, id) on delete cascade
);

create table public.care_appointments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  elderly_id uuid not null,
  title text not null check (char_length(title) between 1 and 120),
  place text check (char_length(place) <= 200),
  starts_at timestamptz not null,
  checklist jsonb not null default '[]'::jsonb check (jsonb_typeof(checklist) = 'array' and jsonb_array_length(checklist) <= 30),
  attended_at timestamptz,
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  foreign key (household_id, elderly_id) references public.elderly_profiles (household_id, id) on delete cascade
);

create table public.wellbeing_checks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  elderly_id uuid not null,
  day date not null,
  mood smallint check (mood between 1 and 3),
  sleep smallint check (sleep between 1 and 3),
  appetite smallint check (appetite between 1 and 3),
  incident text check (incident in ('fall', 'confusion', 'pain', 'other')),
  note text check (char_length(note) <= 500),
  logged_by uuid not null default auth.uid() references auth.users (id),
  logged_at timestamptz not null default now(),
  unique (elderly_id, day),
  foreign key (household_id, elderly_id) references public.elderly_profiles (household_id, id) on delete cascade
);

create index medications_elderly_idx on public.medications (elderly_id);
create index medication_doses_med_idx on public.medication_doses (medication_id, scheduled_for);
create index meal_fluid_logs_elderly_idx on public.meal_fluid_logs (elderly_id, logged_at desc);
create index health_readings_elderly_idx on public.health_readings (elderly_id, kind, measured_at desc);
create index care_appointments_elderly_idx on public.care_appointments (elderly_id, starts_at);

-- ---------- functions for loggers (helpers must not get blanket update on config tables) ----------

-- ME9: record a dose as given and decrement stock atomically.
create or replace function public.record_dose_given(p_medication uuid, p_scheduled_for timestamptz, p_note text default null)
returns public.medication_doses language plpgsql security definer set search_path = public as $$
declare med public.medications; d public.medication_doses;
begin
  select * into med from public.medications where id = p_medication for update;
  if not found or not med.active or not public.can_log_care(med.household_id) then raise exception 'not allowed'; end if;
  insert into public.medication_doses (household_id, medication_id, scheduled_for, given_by, note)
    values (med.household_id, med.id, p_scheduled_for, auth.uid(), p_note) returning * into d;
  update public.medications set stock = greatest(stock - units_per_dose, 0) where id = med.id;
  return d;
end $$;

-- ME9: flag a medicine as running low (helper "Report low").
create or replace function public.request_medication_restock(p_medication uuid)
returns void language plpgsql security definer set search_path = public as $$
declare hh uuid;
begin
  select household_id into hh from public.medications where id = p_medication;
  if hh is null or not public.can_log_care(hh) then raise exception 'not allowed'; end if;
  update public.medications set restock_requested_at = now() where id = p_medication;
end $$;

-- ME6: tick the appointment checklist / mark attended without touching title/time.
create or replace function public.update_appointment_progress(p_appointment uuid, p_checklist jsonb, p_attended boolean default null)
returns void language plpgsql security definer set search_path = public as $$
declare hh uuid;
begin
  select household_id into hh from public.care_appointments where id = p_appointment;
  if hh is null or not public.can_log_care(hh) then raise exception 'not allowed'; end if;
  if jsonb_typeof(p_checklist) <> 'array' then raise exception 'checklist must be an array'; end if;
  update public.care_appointments
    set checklist = p_checklist,
        attended_at = case when p_attended is null then attended_at when p_attended then coalesce(attended_at, now()) else null end
    where id = p_appointment;
end $$;

revoke all on function public.record_dose_given(uuid, timestamptz, text) from public, anon;
revoke all on function public.request_medication_restock(uuid) from public, anon;
revoke all on function public.update_appointment_progress(uuid, jsonb, boolean) from public, anon;
grant execute on function public.record_dose_given(uuid, timestamptz, text) to authenticated;
grant execute on function public.request_medication_restock(uuid) to authenticated;
grant execute on function public.update_appointment_progress(uuid, jsonb, boolean) to authenticated;

-- ---------- RLS ----------
alter table public.elderly_profiles enable row level security;
alter table public.medications enable row level security;
alter table public.medication_doses enable row level security;
alter table public.meal_fluid_logs enable row level security;
alter table public.health_readings enable row level security;
alter table public.care_appointments enable row level security;
alter table public.wellbeing_checks enable row level security;

grant select, insert, update, delete on public.elderly_profiles, public.medications, public.care_appointments to authenticated;
-- No insert grant: doses are logged only through record_dose_given, which also decrements stock.
grant select, delete on public.medication_doses to authenticated;
grant select, insert, update, delete on public.meal_fluid_logs, public.health_readings, public.wellbeing_checks to authenticated;

-- Config tables: everyone in the household reads, only employers write.
create policy elderly_profiles_select on public.elderly_profiles for select to authenticated using (public.is_member(household_id));
create policy elderly_profiles_insert on public.elderly_profiles for insert to authenticated with check (public.is_employer(household_id));
create policy elderly_profiles_update on public.elderly_profiles for update to authenticated
  using (public.is_employer(household_id)) with check (public.is_employer(household_id));
create policy elderly_profiles_delete on public.elderly_profiles for delete to authenticated using (public.is_employer(household_id));

create policy medications_select on public.medications for select to authenticated using (public.is_member(household_id));
create policy medications_insert on public.medications for insert to authenticated with check (public.is_employer(household_id));
create policy medications_update on public.medications for update to authenticated
  using (public.is_employer(household_id)) with check (public.is_employer(household_id));
create policy medications_delete on public.medications for delete to authenticated using (public.is_employer(household_id));

create policy care_appointments_select on public.care_appointments for select to authenticated using (public.is_member(household_id));
create policy care_appointments_insert on public.care_appointments for insert to authenticated
  with check (public.is_employer(household_id) and created_by = auth.uid());
create policy care_appointments_update on public.care_appointments for update to authenticated
  using (public.is_employer(household_id)) with check (public.is_employer(household_id));
create policy care_appointments_delete on public.care_appointments for delete to authenticated using (public.is_employer(household_id));

-- Log tables: loggers insert as themselves; they may fix/undo their own entries; employers may remove any.
create policy medication_doses_select on public.medication_doses for select to authenticated using (public.is_member(household_id));
create policy medication_doses_delete on public.medication_doses for delete to authenticated
  using (public.can_log_care(household_id) and (given_by = auth.uid() or public.is_employer(household_id)));

create policy meal_fluid_logs_select on public.meal_fluid_logs for select to authenticated using (public.is_member(household_id));
create policy meal_fluid_logs_insert on public.meal_fluid_logs for insert to authenticated
  with check (public.can_log_care(household_id) and logged_by = auth.uid());
create policy meal_fluid_logs_update on public.meal_fluid_logs for update to authenticated
  using (public.can_log_care(household_id) and logged_by = auth.uid())
  with check (public.can_log_care(household_id) and logged_by = auth.uid());
create policy meal_fluid_logs_delete on public.meal_fluid_logs for delete to authenticated
  using (public.can_log_care(household_id) and (logged_by = auth.uid() or public.is_employer(household_id)));

create policy health_readings_select on public.health_readings for select to authenticated using (public.is_member(household_id));
create policy health_readings_insert on public.health_readings for insert to authenticated
  with check (public.can_log_care(household_id) and logged_by = auth.uid());
create policy health_readings_update on public.health_readings for update to authenticated
  using (public.can_log_care(household_id) and logged_by = auth.uid())
  with check (public.can_log_care(household_id) and logged_by = auth.uid());
create policy health_readings_delete on public.health_readings for delete to authenticated
  using (public.can_log_care(household_id) and (logged_by = auth.uid() or public.is_employer(household_id)));

create policy wellbeing_checks_select on public.wellbeing_checks for select to authenticated using (public.is_member(household_id));
create policy wellbeing_checks_insert on public.wellbeing_checks for insert to authenticated
  with check (public.can_log_care(household_id) and logged_by = auth.uid());
create policy wellbeing_checks_update on public.wellbeing_checks for update to authenticated
  using (public.can_log_care(household_id) and (logged_by = auth.uid() or public.is_employer(household_id))) with check (public.can_log_care(household_id) and logged_by = auth.uid());
create policy wellbeing_checks_delete on public.wellbeing_checks for delete to authenticated
  using (public.is_employer(household_id));
