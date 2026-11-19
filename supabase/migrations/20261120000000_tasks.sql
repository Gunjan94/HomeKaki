-- HomeKaki tasks engine (B1–B12) and helper requests (C1–C3).
-- Family (owner / co-employer / family) plans tasks; the helper answers them, comments and raises requests;
-- viewers read only. Child rows carry household_id and a composite FK to their task, so a row can never
-- point at another household's task. Photos are Supabase Storage paths under the household's own folder.

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  lang text not null default 'en',
  icon text not null default '📝' check (char_length(icon) <= 16),
  -- TaskRepeat: {"kind":"once","dateKey":…} | daily | weekdays | {"kind":"weekly","daysOfWeek":[…]} | {"kind":"monthly","dayOfMonth":n}
  repeat jsonb not null check (repeat ->> 'kind' in ('once', 'daily', 'weekdays', 'weekly', 'monthly')),
  start_date date not null default current_date,
  time_of_day time,
  duration_min smallint not null default 30 check (duration_min between 5 and 480),
  steps jsonb not null default '[]' check (jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) <= 20),
  photo_url text check (photo_url is null or (char_length(photo_url) <= 2000
    and starts_with(photo_url, household_id::text || '/') and position('..' in photo_url) = 0)),
  proof_required boolean not null default false,
  urgent boolean not null default false,
  assignee_id uuid references auth.users (id) on delete set null,
  template_id text,
  source text not null default 'manual' check (source in ('manual', 'starter', 'culture', 'careElderly', 'careChild', 'carePet')),
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  unique (id, household_id)
);
create index tasks_household_idx on public.tasks (household_id);

-- B11 reschedule / skip of a single occurrence.
create table public.task_exceptions (
  task_id uuid not null,
  household_id uuid not null,
  original_date date not null,
  kind text not null check (kind in ('skip', 'move')),
  to_date date,
  created_by uuid not null default auth.uid() references auth.users (id),
  primary key (task_id, original_date),
  foreign key (task_id, household_id) references public.tasks (id, household_id) on delete cascade,
  check ((kind = 'move') = (to_date is not null))
);

-- B6/B7 helper responses, one per occurrence.
create table public.task_completions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null,
  household_id uuid not null,
  occurrence_date date not null,
  status text not null check (status in ('done', 'cantDo', 'needHelp', 'needItem')),
  reason text check (char_length(reason) <= 300),
  reason_lang text,
  item_name text check (char_length(item_name) <= 80),
  proof_url text check (proof_url is null or (char_length(proof_url) <= 2000
    and starts_with(proof_url, household_id::text || '/') and position('..' in proof_url) = 0)),
  completed_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  unique (task_id, occurrence_date),
  foreign key (task_id, household_id) references public.tasks (id, household_id) on delete cascade,
  check (status <> 'cantDo' or coalesce(char_length(trim(reason)), 0) > 0),
  check (status <> 'needItem' or coalesce(char_length(trim(item_name)), 0) > 0)
);

-- B4 per-occurrence step progress.
create table public.task_step_checks (
  task_id uuid not null,
  household_id uuid not null,
  occurrence_date date not null,
  step_id text not null,
  checked_by uuid not null default auth.uid() references auth.users (id),
  primary key (task_id, occurrence_date, step_id),
  foreign key (task_id, household_id) references public.tasks (id, household_id) on delete cascade
);

-- B8 comment thread; text is stored with its language and translated on read.
create table public.task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null,
  household_id uuid not null,
  body text not null check (char_length(body) between 1 and 500),
  lang text not null,
  author_id uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  foreign key (task_id, household_id) references public.tasks (id, household_id) on delete cascade
);
create index task_comments_task_idx on public.task_comments (task_id, created_at);

-- C1–C3 helper requests.
create table public.helper_requests (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  kind text not null check (kind in ('groceries', 'itemLow', 'needMoney', 'applianceBroken', 'question')),
  body text not null check (char_length(body) between 1 and 300),
  lang text not null,
  amount_cents integer check (amount_cents > 0),
  status text not null default 'new' check (status in ('new', 'seen', 'approved', 'done')),
  resolutions jsonb not null default '[]' check (jsonb_typeof(resolutions) = 'array' and jsonb_array_length(resolutions) <= 50),
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind <> 'needMoney' or amount_cents is not null)
);
create index helper_requests_household_idx on public.helper_requests (household_id, created_at desc);

-- C3: status only moves forward (new → seen → approved → done); the request itself is immutable for the family.
create or replace function public.helper_requests_guard() returns trigger
language plpgsql set search_path = public as $$
declare ord text[] := array['new', 'seen', 'approved', 'done'];
begin
  if array_position(ord, new.status) < array_position(ord, old.status) then
    raise exception 'request status cannot go backwards';
  end if;
  if new.kind <> old.kind or new.body <> old.body or new.lang <> old.lang or new.created_by <> old.created_by
     or new.household_id <> old.household_id or new.amount_cents is distinct from old.amount_cents then
    raise exception 'request content is read-only';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger helper_requests_guard before update on public.helper_requests
  for each row execute function public.helper_requests_guard();

-- ---------- RLS ----------
alter table public.tasks enable row level security;
alter table public.task_exceptions enable row level security;
alter table public.task_completions enable row level security;
alter table public.task_step_checks enable row level security;
alter table public.task_comments enable row level security;
alter table public.helper_requests enable row level security;

grant select, insert, update, delete on public.tasks, public.task_exceptions, public.task_completions,
  public.task_step_checks, public.task_comments, public.helper_requests to authenticated;

-- tasks: everyone in the household reads; only family plans (helper and viewer cannot create/edit).
create policy tasks_select on public.tasks for select to authenticated using (public.is_member(household_id));
create policy tasks_insert on public.tasks for insert to authenticated
  with check (public.is_family(household_id) and created_by = auth.uid());
create policy tasks_update on public.tasks for update to authenticated
  using (public.is_family(household_id)) with check (public.is_family(household_id));
create policy tasks_delete on public.tasks for delete to authenticated using (public.is_family(household_id));

create policy task_exceptions_select on public.task_exceptions for select to authenticated using (public.is_member(household_id));
create policy task_exceptions_write on public.task_exceptions for all to authenticated
  using (public.is_family(household_id)) with check (public.is_family(household_id));

-- completions: the helper answers (her own rows); everyone reads the live status.
create policy task_completions_select on public.task_completions for select to authenticated using (public.is_member(household_id));
create policy task_completions_insert on public.task_completions for insert to authenticated
  with check (public.is_helper(household_id) and completed_by = auth.uid());
create policy task_completions_update on public.task_completions for update to authenticated
  using (public.is_helper(household_id) and completed_by = auth.uid())
  with check (public.is_helper(household_id) and completed_by = auth.uid());
create policy task_completions_delete on public.task_completions for delete to authenticated
  using (public.is_helper(household_id) and completed_by = auth.uid());

create policy task_step_checks_select on public.task_step_checks for select to authenticated using (public.is_member(household_id));
create policy task_step_checks_write on public.task_step_checks for all to authenticated
  using (public.is_helper(household_id) and checked_by = auth.uid()) with check (public.is_helper(household_id) and checked_by = auth.uid());

-- comments: family and helper write as themselves; viewers read only; authors delete their own.
create policy task_comments_select on public.task_comments for select to authenticated using (public.is_member(household_id));
create policy task_comments_insert on public.task_comments for insert to authenticated
  with check ((public.is_family(household_id) or public.is_helper(household_id)) and author_id = auth.uid());
create policy task_comments_delete on public.task_comments for delete to authenticated using (author_id = auth.uid());

-- requests: helper raises (status 'new'), family resolves (status changes), helper can withdraw while still new.
create policy helper_requests_select on public.helper_requests for select to authenticated using (public.is_member(household_id));
create policy helper_requests_insert on public.helper_requests for insert to authenticated
  with check (public.is_helper(household_id) and created_by = auth.uid() and status = 'new');
create policy helper_requests_update on public.helper_requests for update to authenticated
  using (public.is_family(household_id)) with check (public.is_family(household_id));
create policy helper_requests_delete on public.helper_requests for delete to authenticated
  using (created_by = auth.uid() and status = 'new');
