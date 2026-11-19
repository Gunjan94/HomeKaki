-- HomeKaki platform: J5 "translation unclear" feedback and K1 per-member notification preferences.
-- The K2 sync outbox is local-only (AsyncStorage) and has no table.

-- ---------- translation_feedback ----------
create table public.translation_feedback (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  author_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  original_text text not null check (char_length(original_text) between 1 and 2000),
  source_lang text not null check (char_length(source_lang) between 2 and 10),
  reader_lang text not null check (char_length(reader_lang) between 2 and 10),
  shown_text text check (char_length(shown_text) <= 2000),
  suggestion text check (char_length(suggestion) <= 2000),
  context text check (char_length(context) <= 80),
  status text not null default 'open' check (status in ('open', 'resolved')),
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  check (source_lang <> reader_lang)
);
create index translation_feedback_household_idx on public.translation_feedback (household_id, status, created_at desc);
create index translation_feedback_author_idx on public.translation_feedback (author_id);

alter table public.translation_feedback enable row level security;
grant select, insert, delete on public.translation_feedback to authenticated;
-- Resolving touches only the resolution columns; the report itself stays as the author wrote it.
grant update (status, resolved_by, resolved_at) on public.translation_feedback to authenticated;

-- Any member may report, only as herself, and only as a new open report.
create policy translation_feedback_insert on public.translation_feedback for insert to authenticated
  with check (
    public.is_member(household_id) and author_id = auth.uid()
    and status = 'open' and resolved_by is null and resolved_at is null
  );
-- Employers read every report in their household; everyone else reads only their own.
create policy translation_feedback_select on public.translation_feedback for select to authenticated
  using (public.is_employer(household_id) or (author_id = auth.uid() and public.is_member(household_id)));
-- Only employers resolve (update) or delete reports.
create policy translation_feedback_update on public.translation_feedback for update to authenticated
  using (public.is_employer(household_id))
  with check (
    public.is_employer(household_id)
    and ((status = 'resolved' and resolved_by = auth.uid())
         or (status = 'open' and resolved_by is null and resolved_at is null))
  );
create policy translation_feedback_delete on public.translation_feedback for delete to authenticated
  using (public.is_employer(household_id));

-- ---------- notification_prefs ----------
create table public.notification_prefs (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  enabled boolean not null default true,
  daily_digest boolean not null default true,
  digest_time time not null default '07:00',
  task_reminders boolean not null default true,
  reminder_lead_min smallint not null default 10 check (reminder_lead_min between 0 and 120),
  family_alerts boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

alter table public.notification_prefs enable row level security;
grant select, insert, update, delete on public.notification_prefs to authenticated;

-- Strictly per member: only that member (while still in the household) reads or writes her prefs.
create policy notification_prefs_select on public.notification_prefs for select to authenticated
  using (user_id = auth.uid() and public.is_member(household_id));
create policy notification_prefs_insert on public.notification_prefs for insert to authenticated
  with check (user_id = auth.uid() and public.is_member(household_id));
create policy notification_prefs_update on public.notification_prefs for update to authenticated
  using (user_id = auth.uid() and public.is_member(household_id))
  with check (user_id = auth.uid() and public.is_member(household_id));
create policy notification_prefs_delete on public.notification_prefs for delete to authenticated
  using (user_id = auth.uid());
