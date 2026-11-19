-- HomeKaki household feature: profile extras (A2), per-member settings (A5/J6), helper private
-- notes (O3) and data export / deletion requests (O2/O4).

-- ---------- household_profiles (A2 care profile + counts) ----------
create table public.household_profiles (
  household_id uuid primary key references public.households (id) on delete cascade,
  care jsonb not null default '{"elderly": false, "children": false, "pets": false}'::jsonb
    check (jsonb_typeof(care) = 'object' and care ?& array['elderly', 'children', 'pets']),
  elderly_count smallint not null default 0 check (elderly_count between 0 and 20),
  children_count smallint not null default 0 check (children_count between 0 and 20),
  pets_count smallint not null default 0 check (pets_count between 0 and 50),
  updated_at timestamptz not null default now()
);

alter table public.household_profiles enable row level security;
grant select, insert, update, delete on public.household_profiles to authenticated;

create policy household_profiles_select on public.household_profiles for select to authenticated
  using (public.is_member(household_id));
create policy household_profiles_insert on public.household_profiles for insert to authenticated
  with check (public.has_role(household_id, array['owner']::public.member_role[]));
create policy household_profiles_update on public.household_profiles for update to authenticated
  using (public.has_role(household_id, array['owner']::public.member_role[]))
  with check (public.has_role(household_id, array['owner']::public.member_role[]));
create policy household_profiles_delete on public.household_profiles for delete to authenticated
  using (public.has_role(household_id, array['owner']::public.member_role[]));

-- ---------- member_settings (each person's own preferences) ----------
create table public.member_settings (
  member_id uuid primary key references public.household_members (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  language text not null default 'en' check (language in ('en','zh-Hans','id','tl','my','ms','ta','si','hi','km')),
  large_text boolean not null default false,
  notification_prefs jsonb not null default '{}'::jsonb check (jsonb_typeof(notification_prefs) = 'object'),
  updated_at timestamptz not null default now()
);

-- Security definer so the policy doesn't depend on household_members RLS.
create or replace function public.is_own_member(p_member uuid, p_household uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.household_members
    where id = p_member and household_id = p_household and user_id = auth.uid()
  )
$$;
revoke all on function public.is_own_member(uuid, uuid) from public, anon;
grant execute on function public.is_own_member(uuid, uuid) to authenticated;

alter table public.member_settings enable row level security;
grant select, insert, update, delete on public.member_settings to authenticated;

create policy member_settings_own on public.member_settings for all to authenticated
  using (public.is_own_member(member_id, household_id))
  with check (public.is_own_member(member_id, household_id));

-- ---------- private_notes (O3: only the author, ever) ----------
create table public.private_notes (
  id uuid primary key default gen_random_uuid(),
  -- nullable + set null: a helper keeps her notes after she leaves the household
  household_id uuid references public.households (id) on delete set null,
  author_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  lang text not null default 'en',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index private_notes_author_idx on public.private_notes (author_id);

alter table public.private_notes enable row level security;
grant select, insert, update, delete on public.private_notes to authenticated;

-- Deliberately no employer/owner policy: nobody but the author can see a private note.
create policy private_notes_select on public.private_notes for select to authenticated
  using (author_id = auth.uid());
create policy private_notes_insert on public.private_notes for insert to authenticated
  with check (author_id = auth.uid() and household_id is not null and public.is_helper(household_id));
create policy private_notes_update on public.private_notes for update to authenticated
  using (author_id = auth.uid())
  with check (author_id = auth.uid() and (household_id is null or public.is_member(household_id)));
create policy private_notes_delete on public.private_notes for delete to authenticated
  using (author_id = auth.uid());

-- ---------- data_export_requests (O2 export/delete, O4 helper leave history) ----------
create table public.data_export_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  household_id uuid references public.households (id) on delete set null,
  kind text not null check (kind in ('export', 'delete_account', 'helper_leave_history')),
  -- for helper_leave_history: the helper whose history is exported (delivered to her)
  subject_member_id uuid references public.household_members (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'processing', 'ready', 'done', 'cancelled')),
  requested_at timestamptz not null default now(),
  completed_at timestamptz,
  check (kind = 'helper_leave_history' or subject_member_id is null)
);
create index data_export_requests_user_idx on public.data_export_requests (user_id);

create or replace function public.is_helper_member(p_member uuid, p_household uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.household_members
    where id = p_member and household_id = p_household and role = 'helper'
  ) and public.is_member(p_household)
$$;
revoke all on function public.is_helper_member(uuid, uuid) from public, anon;
grant execute on function public.is_helper_member(uuid, uuid) to authenticated;

alter table public.data_export_requests enable row level security;
-- No update grant: requests are processed by the service role.
grant select, insert, delete on public.data_export_requests to authenticated;

create policy export_requests_select on public.data_export_requests for select to authenticated
  using (
    user_id = auth.uid()
    or (kind = 'helper_leave_history' and public.is_own_member(subject_member_id, household_id))
  );
create policy export_requests_insert on public.data_export_requests for insert to authenticated
  with check (
    user_id = auth.uid() and status = 'pending'
    and (household_id is null or public.is_member(household_id))
    -- a household-wide export holds everyone's data, so only employers may file one;
    -- deleting an account is personal and never household-scoped
    and (kind <> 'export' or household_id is null or public.is_employer(household_id))
    and (kind <> 'delete_account' or household_id is null)
    and (
      kind <> 'helper_leave_history'
      or (
        subject_member_id is not null
        and public.is_helper_member(subject_member_id, household_id)
        and (public.is_employer(household_id) or public.is_own_member(subject_member_id, household_id))
      )
    )
  );
create policy export_requests_delete on public.data_export_requests for delete to authenticated
  using (user_id = auth.uid() and status = 'pending');
