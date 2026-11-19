-- HomeKaki core: households, members, roles, invites. Every other table is household-scoped
-- and uses the helper functions below in its RLS policies.

-- gen_random_uuid() is built into Postgres 13+ (no pgcrypto needed).

create type public.member_role as enum ('owner', 'coEmployer', 'family', 'helper', 'viewer');

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  home_type text not null default 'hdb' check (home_type in ('hdb', 'condo', 'landed')),
  cultures text[] not null default '{}',
  address text check (char_length(address) <= 300),
  rest_day_of_week smallint check (rest_day_of_week between 0 and 6),
  quiet_start time not null default '22:00',
  quiet_end time not null default '06:30',
  created_at timestamptz not null default now()
);

create table public.household_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  role public.member_role not null,
  language text not null default 'en',
  large_text boolean not null default false,
  avatar_emoji text not null default '🙂',
  created_at timestamptz not null default now(),
  unique (household_id, user_id)
);
create index household_members_user_idx on public.household_members (user_id);

create table public.household_invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  role public.member_role not null check (role <> 'owner'),
  display_name text not null check (char_length(display_name) between 1 and 60),
  created_by uuid not null references auth.users (id),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_by uuid references auth.users (id),
  accepted_at timestamptz
);

-- ---------- helper functions (security definer so policies don't recurse) ----------
create or replace function public.member_role_in(hh uuid) returns public.member_role
language sql stable security definer set search_path = public as $$
  select role from public.household_members where household_id = hh and user_id = auth.uid()
$$;

create or replace function public.is_member(hh uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.household_members where household_id = hh and user_id = auth.uid())
$$;

create or replace function public.has_role(hh uuid, roles public.member_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.member_role_in(hh) = any (roles), false)
$$;

create or replace function public.is_family(hh uuid) returns boolean
language sql stable as $$ select public.has_role(hh, array['owner','coEmployer','family']::public.member_role[]) $$;

create or replace function public.is_employer(hh uuid) returns boolean
language sql stable as $$ select public.has_role(hh, array['owner','coEmployer']::public.member_role[]) $$;

create or replace function public.is_helper(hh uuid) returns boolean
language sql stable as $$ select public.has_role(hh, array['helper']::public.member_role[]) $$;

-- Create a household and make the caller its owner (atomic).
create or replace function public.create_household(p_name text, p_display_name text, p_language text default 'en')
returns uuid language plpgsql security definer set search_path = public as $$
declare hh uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  insert into public.households (name) values (p_name) returning id into hh;
  insert into public.household_members (household_id, user_id, display_name, role, language)
    values (hh, auth.uid(), p_display_name, 'owner', p_language);
  return hh;
end $$;

-- Accept an invite token: joins the caller to the household with the invited role.
create or replace function public.accept_invite(p_token text, p_language text default 'en')
returns uuid language plpgsql security definer set search_path = public as $$
declare inv public.household_invites;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into inv from public.household_invites
    where token = p_token and accepted_at is null and expires_at > now() for update;
  if not found then raise exception 'invite invalid or expired'; end if;
  insert into public.household_members (household_id, user_id, display_name, role, language)
    values (inv.household_id, auth.uid(), inv.display_name, inv.role, p_language)
    on conflict (household_id, user_id) do nothing;
  update public.household_invites set accepted_by = auth.uid(), accepted_at = now() where id = inv.id;
  return inv.household_id;
end $$;

revoke all on function public.create_household(text, text, text) from public, anon;
revoke all on function public.accept_invite(text, text) from public, anon;
grant execute on function public.create_household(text, text, text) to authenticated;
grant execute on function public.accept_invite(text, text) to authenticated;
grant execute on function public.member_role_in(uuid), public.is_member(uuid), public.has_role(uuid, public.member_role[]),
  public.is_family(uuid), public.is_employer(uuid), public.is_helper(uuid) to authenticated;

-- ---------- RLS ----------
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_invites enable row level security;

grant select, update on public.households to authenticated;
grant select, insert, update, delete on public.household_members to authenticated;
grant select, insert, delete on public.household_invites to authenticated;

create policy households_select on public.households for select to authenticated using (public.is_member(id));
create policy households_update on public.households for update to authenticated
  using (public.has_role(id, array['owner']::public.member_role[]))
  with check (public.has_role(id, array['owner']::public.member_role[]));

create policy members_select on public.household_members for select to authenticated using (public.is_member(household_id));
-- Members can update their own language / large-text; owner can update anyone (role changes owner-only).
create policy members_update_self on public.household_members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and role = public.member_role_in(household_id));
create policy members_update_owner on public.household_members for update to authenticated
  using (public.has_role(household_id, array['owner']::public.member_role[]))
  with check (public.has_role(household_id, array['owner']::public.member_role[]));
-- Owner removes anyone except themselves; any member may leave (except the owner).
create policy members_delete on public.household_members for delete to authenticated
  using (role <> 'owner' and (public.has_role(household_id, array['owner']::public.member_role[]) or user_id = auth.uid()));

create policy invites_select on public.household_invites for select to authenticated using (public.is_employer(household_id));
create policy invites_insert on public.household_invites for insert to authenticated
  with check (public.is_employer(household_id) and created_by = auth.uid());
create policy invites_delete on public.household_invites for delete to authenticated using (public.is_employer(household_id));
