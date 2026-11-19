-- HomeKaki rest days & leave (F1 weekly rest day, F4 proposals/swaps, F5 leave records).
-- Every household member can read; only the owner configures the rest day; the helper proposes
-- and records her leave; only employers (owner / co-employer) decide. Viewer is read-only.

create table public.rest_settings (
  household_id uuid primary key references public.households (id) on delete cascade,
  pattern_kind text not null check (pattern_kind in ('full', 'halfDays')),
  full_day smallint check (full_day between 0 and 6),
  half_a_day smallint check (half_a_day between 0 and 6),
  half_a_part text check (half_a_part in ('am', 'pm')),
  half_b_day smallint check (half_b_day between 0 and 6),
  half_b_part text check (half_b_part in ('am', 'pm')),
  updated_by uuid not null default auth.uid() references auth.users (id),
  updated_at timestamptz not null default now(),
  check (
    (pattern_kind = 'full' and full_day is not null and half_a_day is null and half_b_day is null)
    or (pattern_kind = 'halfDays' and full_day is null
        and half_a_day is not null and half_a_part is not null
        and half_b_day is not null and half_b_part is not null
        and half_a_day <> half_b_day)
  )
);

create table public.rest_proposals (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  rest_date date not null,
  swap_to date check (swap_to <> rest_date),
  note_text text check (char_length(note_text) <= 500),
  note_lang text check (char_length(note_lang) between 2 and 10),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'cancelled')),
  proposed_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  decided_by uuid references auth.users (id),
  decided_at timestamptz
);
create index rest_proposals_household_idx on public.rest_proposals (household_id, rest_date);

create table public.leave_records (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  leave_type text not null check (leave_type in ('annual', 'home', 'medical', 'unpaid')),
  from_date date not null,
  to_date date not null,
  note_text text check (char_length(note_text) <= 500),
  note_lang text check (char_length(note_lang) between 2 and 10),
  photo_path text check (char_length(photo_path) <= 2000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'cancelled')),
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  decided_by uuid references auth.users (id),
  decided_at timestamptz,
  check (to_date >= from_date and to_date - from_date < 90)
);
create index leave_records_household_idx on public.leave_records (household_id, from_date);

-- Policies can't compare OLD and NEW, so these guards keep the record itself immutable:
-- only the decision columns change after insert (and leave details only by an employer).
create or replace function public.rest_proposals_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if (new.household_id, new.rest_date, new.swap_to, new.note_text, new.note_lang, new.proposed_by, new.created_at)
     is distinct from
     (old.household_id, old.rest_date, old.swap_to, old.note_text, old.note_lang, old.proposed_by, old.created_at) then
    raise exception 'rest proposal details are immutable';
  end if;
  return new;
end $$;

-- Also stamps who decided (never trusting the client) and only lets status move forward:
-- pending → approved / declined / cancelled, approved → cancelled.
create or replace function public.leave_records_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.status in ('approved', 'declined') then
      new.decided_by := auth.uid();
      new.decided_at := now();
    end if;
    return new;
  end if;
  if (new.household_id, new.created_by, new.created_at) is distinct from (old.household_id, old.created_by, old.created_at) then
    raise exception 'leave record owner is immutable';
  end if;
  if not public.is_employer(old.household_id)
     and (new.leave_type, new.from_date, new.to_date, new.note_text, new.note_lang, new.photo_path)
         is distinct from (old.leave_type, old.from_date, old.to_date, old.note_text, old.note_lang, old.photo_path) then
    raise exception 'only employers can edit leave details';
  end if;
  if new.status is distinct from old.status
     and not (old.status = 'pending' or (old.status = 'approved' and new.status = 'cancelled')) then
    raise exception 'leave status cannot move from % to %', old.status, new.status;
  end if;
  if new.status is distinct from old.status and new.status in ('approved', 'declined') then
    new.decided_by := auth.uid();
    new.decided_at := now();
  else
    new.decided_by := old.decided_by;
    new.decided_at := old.decided_at;
  end if;
  return new;
end $$;

create trigger rest_proposals_guard before update on public.rest_proposals
  for each row execute function public.rest_proposals_guard();
create trigger leave_records_guard before insert or update on public.leave_records
  for each row execute function public.leave_records_guard();

-- ---------- RLS ----------
alter table public.rest_settings enable row level security;
alter table public.rest_proposals enable row level security;
alter table public.leave_records enable row level security;

grant select, insert, update on public.rest_settings to authenticated;
grant select, insert, update on public.rest_proposals to authenticated;
grant select, insert, update on public.leave_records to authenticated;

-- rest_settings: members read; owner configures (permissions.ts `rest.configure`).
create policy rest_settings_select on public.rest_settings for select to authenticated
  using (public.is_member(household_id));
create policy rest_settings_insert on public.rest_settings for insert to authenticated
  with check (public.has_role(household_id, array['owner']::public.member_role[]) and updated_by = auth.uid());
create policy rest_settings_update on public.rest_settings for update to authenticated
  using (public.has_role(household_id, array['owner']::public.member_role[]))
  with check (public.has_role(household_id, array['owner']::public.member_role[]) and updated_by = auth.uid());

-- rest_proposals: members read; helper proposes (pending) and may withdraw her own; employers decide.
create policy rest_proposals_select on public.rest_proposals for select to authenticated
  using (public.is_member(household_id));
create policy rest_proposals_insert on public.rest_proposals for insert to authenticated
  with check (public.is_helper(household_id) and proposed_by = auth.uid()
              and status = 'pending' and decided_by is null and decided_at is null);
create policy rest_proposals_decide on public.rest_proposals for update to authenticated
  using (public.is_employer(household_id) and status = 'pending')
  with check (public.is_employer(household_id) and status in ('approved', 'declined') and decided_by = auth.uid());
create policy rest_proposals_withdraw on public.rest_proposals for update to authenticated
  using (public.is_helper(household_id) and proposed_by = auth.uid() and status = 'pending')
  with check (proposed_by = auth.uid() and status = 'cancelled' and decided_by is null);

-- leave_records: members read; helper records her own leave as pending; employers record
-- (pending or approved) and decide; the helper may withdraw her own pending record.
create policy leave_records_select on public.leave_records for select to authenticated
  using (public.is_member(household_id));
create policy leave_records_insert_helper on public.leave_records for insert to authenticated
  with check (public.is_helper(household_id) and created_by = auth.uid()
              and status = 'pending' and decided_by is null and decided_at is null);
create policy leave_records_insert_employer on public.leave_records for insert to authenticated
  with check (public.is_employer(household_id) and created_by = auth.uid()
              and status in ('pending', 'approved') and (decided_by is null or decided_by = auth.uid()));
create policy leave_records_update_employer on public.leave_records for update to authenticated
  using (public.is_employer(household_id))
  with check (public.is_employer(household_id) and (status not in ('approved', 'declined') or decided_by is not null));
create policy leave_records_withdraw on public.leave_records for update to authenticated
  using (public.is_helper(household_id) and created_by = auth.uid() and status = 'pending')
  with check (created_by = auth.uid() and status = 'cancelled' and decided_by is null);
