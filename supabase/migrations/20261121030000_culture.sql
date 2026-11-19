-- HomeKaki culture packs (I1–I5, I7).
-- festival_dates: shared reference data (I7), readable by anyone who belongs to a household; written only by
--   the service role during the yearly data update. Mirrors src/features/culture/data/festivals.ts.
-- culture_packs_enabled / culture_pack_items: per-household choices and edits. Everyone in the household reads;
--   only employers configure (matches can(role, 'culture.configure')).

create table public.festival_dates (
  festival_id text not null check (festival_id ~ '^[a-zA-Z0-9]{2,40}$'),
  pack_id text not null check (pack_id in ('chinese', 'malayMuslim', 'indianHindu', 'christian')),
  date date not null,
  end_date date check (end_date >= date),
  confidence text not null check (confidence in ('confirmed', 'approximate')),
  primary key (festival_id, date)
);
create index festival_dates_date_idx on public.festival_dates (date);

create table public.culture_packs_enabled (
  household_id uuid not null references public.households (id) on delete cascade,
  pack_id text not null check (pack_id in ('chinese', 'malayMuslim', 'indianHindu', 'christian')),
  enabled boolean not null,
  updated_by uuid not null default auth.uid() references auth.users (id),
  updated_at timestamptz not null default now(),
  primary key (household_id, pack_id)
);

-- Overrides on pack templates; null columns mean "use the template".
create table public.culture_pack_items (
  household_id uuid not null references public.households (id) on delete cascade,
  item_id text not null check (item_id ~ '^[a-z]{2}-[a-z0-9-]{1,60}$'),
  enabled boolean,
  title text check (char_length(btrim(title)) between 1 and 80),
  title_lang text check (char_length(title_lang) between 2 and 10),
  days_before smallint check (days_before between 0 and 60),
  updated_by uuid not null default auth.uid() references auth.users (id),
  updated_at timestamptz not null default now(),
  primary key (household_id, item_id),
  check ((title is null) = (title_lang is null))
);

alter table public.festival_dates enable row level security;
alter table public.culture_packs_enabled enable row level security;
alter table public.culture_pack_items enable row level security;

grant select on public.festival_dates to authenticated;
grant select, insert, update, delete on public.culture_packs_enabled to authenticated;
grant select, insert, update, delete on public.culture_pack_items to authenticated;

create policy festival_dates_select on public.festival_dates for select to authenticated
  using (exists (select 1 from public.households h where public.is_member(h.id)));

create policy culture_packs_select on public.culture_packs_enabled for select to authenticated
  using (public.is_member(household_id));
create policy culture_packs_insert on public.culture_packs_enabled for insert to authenticated
  with check (public.has_role(household_id, array['owner', 'coEmployer']::public.member_role[]) and updated_by = auth.uid());
create policy culture_packs_update on public.culture_packs_enabled for update to authenticated
  using (public.has_role(household_id, array['owner', 'coEmployer']::public.member_role[]))
  with check (public.has_role(household_id, array['owner', 'coEmployer']::public.member_role[]) and updated_by = auth.uid());
create policy culture_packs_delete on public.culture_packs_enabled for delete to authenticated
  using (public.has_role(household_id, array['owner', 'coEmployer']::public.member_role[]));

create policy culture_items_select on public.culture_pack_items for select to authenticated
  using (public.is_member(household_id));
create policy culture_items_insert on public.culture_pack_items for insert to authenticated
  with check (public.has_role(household_id, array['owner', 'coEmployer']::public.member_role[]) and updated_by = auth.uid());
create policy culture_items_update on public.culture_pack_items for update to authenticated
  using (public.has_role(household_id, array['owner', 'coEmployer']::public.member_role[]))
  with check (public.has_role(household_id, array['owner', 'coEmployer']::public.member_role[]) and updated_by = auth.uid());
create policy culture_items_delete on public.culture_pack_items for delete to authenticated
  using (public.has_role(household_id, array['owner', 'coEmployer']::public.member_role[]));

-- I7 reference data, 2026–2027 (Singapore). 'approximate' = awaiting MUIS / almanac confirmation.
insert into public.festival_dates (festival_id, pack_id, date, end_date, confidence) values
  ('lunarFirst', 'chinese', '2025-12-20', null, 'confirmed'),
  ('lunarFifteenth', 'chinese', '2026-01-03', null, 'confirmed'),
  ('pongal', 'indianHindu', '2026-01-14', null, 'approximate'),
  ('lunarFirst', 'chinese', '2026-01-19', null, 'confirmed'),
  ('thaipusam', 'indianHindu', '2026-02-01', null, 'approximate'),
  ('lunarFifteenth', 'chinese', '2026-02-02', null, 'confirmed'),
  ('cnyEve', 'chinese', '2026-02-16', null, 'confirmed'),
  ('cnyDay1', 'chinese', '2026-02-17', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2026-02-17', null, 'confirmed'),
  ('cnyDay2', 'chinese', '2026-02-18', null, 'confirmed'),
  ('ramadan', 'malayMuslim', '2026-02-19', '2026-03-20', 'approximate'),
  ('chapGohMei', 'chinese', '2026-03-03', null, 'confirmed'),
  ('lunarFifteenth', 'chinese', '2026-03-03', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2026-03-19', null, 'confirmed'),
  ('hariRayaPuasa', 'malayMuslim', '2026-03-21', null, 'confirmed'),
  ('lunarFifteenth', 'chinese', '2026-04-02', null, 'confirmed'),
  ('goodFriday', 'christian', '2026-04-03', null, 'confirmed'),
  ('qingMing', 'chinese', '2026-04-05', null, 'confirmed'),
  ('easter', 'christian', '2026-04-05', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2026-04-17', null, 'confirmed'),
  ('lunarFifteenth', 'chinese', '2026-05-01', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2026-05-17', null, 'confirmed'),
  ('hariRayaHaji', 'malayMuslim', '2026-05-27', null, 'confirmed'),
  ('lunarFifteenth', 'chinese', '2026-05-31', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2026-06-15', null, 'confirmed'),
  ('duanwu', 'chinese', '2026-06-19', null, 'confirmed'),
  ('lunarFifteenth', 'chinese', '2026-06-29', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2026-07-14', null, 'confirmed'),
  ('lunarFifteenth', 'chinese', '2026-07-28', null, 'confirmed'),
  ('hungryGhost', 'chinese', '2026-08-13', '2026-09-10', 'confirmed'),
  ('lunarFirst', 'chinese', '2026-08-13', null, 'confirmed'),
  ('lunarFifteenth', 'chinese', '2026-08-27', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2026-09-11', null, 'confirmed'),
  ('midAutumn', 'chinese', '2026-09-25', null, 'confirmed'),
  ('lunarFifteenth', 'chinese', '2026-09-25', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2026-10-10', null, 'confirmed'),
  ('navratri', 'indianHindu', '2026-10-11', '2026-10-19', 'approximate'),
  ('lunarFifteenth', 'chinese', '2026-10-24', null, 'confirmed'),
  ('deepavali', 'indianHindu', '2026-11-08', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2026-11-09', null, 'confirmed'),
  ('lunarFifteenth', 'chinese', '2026-11-23', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2026-12-09', null, 'confirmed'),
  ('dongzhi', 'chinese', '2026-12-22', null, 'confirmed'),
  ('lunarFifteenth', 'chinese', '2026-12-23', null, 'confirmed'),
  ('christmas', 'christian', '2026-12-25', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2027-01-08', null, 'confirmed'),
  ('pongal', 'indianHindu', '2027-01-15', null, 'approximate'),
  ('lunarFifteenth', 'chinese', '2027-01-22', null, 'confirmed'),
  ('thaipusam', 'indianHindu', '2027-01-22', null, 'approximate'),
  ('cnyEve', 'chinese', '2027-02-05', null, 'confirmed'),
  ('cnyDay1', 'chinese', '2027-02-06', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2027-02-06', null, 'confirmed'),
  ('cnyDay2', 'chinese', '2027-02-07', null, 'confirmed'),
  ('ramadan', 'malayMuslim', '2027-02-08', '2027-03-09', 'approximate'),
  ('chapGohMei', 'chinese', '2027-02-20', null, 'confirmed'),
  ('lunarFifteenth', 'chinese', '2027-02-20', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2027-03-08', null, 'confirmed'),
  ('hariRayaPuasa', 'malayMuslim', '2027-03-10', null, 'approximate'),
  ('lunarFifteenth', 'chinese', '2027-03-22', null, 'confirmed'),
  ('goodFriday', 'christian', '2027-03-26', null, 'confirmed'),
  ('easter', 'christian', '2027-03-28', null, 'confirmed'),
  ('qingMing', 'chinese', '2027-04-05', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2027-04-07', null, 'confirmed'),
  ('lunarFifteenth', 'chinese', '2027-04-21', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2027-05-06', null, 'confirmed'),
  ('hariRayaHaji', 'malayMuslim', '2027-05-17', null, 'approximate'),
  ('lunarFifteenth', 'chinese', '2027-05-20', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2027-06-05', null, 'confirmed'),
  ('duanwu', 'chinese', '2027-06-09', null, 'confirmed'),
  ('lunarFifteenth', 'chinese', '2027-06-19', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2027-07-04', null, 'confirmed'),
  ('lunarFifteenth', 'chinese', '2027-07-18', null, 'confirmed'),
  ('hungryGhost', 'chinese', '2027-08-02', '2027-08-31', 'confirmed'),
  ('lunarFirst', 'chinese', '2027-08-02', null, 'confirmed'),
  ('lunarFifteenth', 'chinese', '2027-08-16', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2027-09-01', null, 'confirmed'),
  ('midAutumn', 'chinese', '2027-09-15', null, 'confirmed'),
  ('lunarFifteenth', 'chinese', '2027-09-15', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2027-09-30', null, 'confirmed'),
  ('navratri', 'indianHindu', '2027-10-01', '2027-10-09', 'approximate'),
  ('lunarFifteenth', 'chinese', '2027-10-14', null, 'confirmed'),
  ('deepavali', 'indianHindu', '2027-10-28', null, 'approximate'),
  ('lunarFirst', 'chinese', '2027-10-29', null, 'confirmed'),
  ('lunarFifteenth', 'chinese', '2027-11-12', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2027-11-28', null, 'confirmed'),
  ('lunarFifteenth', 'chinese', '2027-12-12', null, 'confirmed'),
  ('dongzhi', 'chinese', '2027-12-22', null, 'confirmed'),
  ('christmas', 'christian', '2027-12-25', null, 'confirmed'),
  ('lunarFirst', 'chinese', '2027-12-28', null, 'confirmed'),
  ('lunarFifteenth', 'chinese', '2028-01-11', null, 'confirmed');
