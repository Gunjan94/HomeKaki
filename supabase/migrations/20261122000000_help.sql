-- HomeKaki help (L2): optional extra emergency numbers per household.
-- Every member reads them (the helper needs them most); only employers write.

create table public.emergency_contacts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 60),
  phone text not null check (phone ~ '^\+?[0-9]{3,15}$'),
  note text check (char_length(note) <= 200),
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now()
);
create index emergency_contacts_household_idx on public.emergency_contacts (household_id);

alter table public.emergency_contacts enable row level security;
grant select, insert, update, delete on public.emergency_contacts to authenticated;

create policy emergency_contacts_select on public.emergency_contacts for select to authenticated
  using (public.is_member(household_id));
create policy emergency_contacts_insert on public.emergency_contacts for insert to authenticated
  with check (public.is_employer(household_id) and created_by = auth.uid());
create policy emergency_contacts_update on public.emergency_contacts for update to authenticated
  using (public.is_employer(household_id)) with check (public.is_employer(household_id));
create policy emergency_contacts_delete on public.emergency_contacts for delete to authenticated
  using (public.is_employer(household_id));
