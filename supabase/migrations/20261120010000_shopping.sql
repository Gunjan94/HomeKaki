-- HomeKaki shopping (D1–D7) and petty-cash wallet (E1–E3).
-- Money is integer cents (SGD). Helpers add/check items and record spends; employers top up and approve.

create table public.pantry_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  name_lang text not null default 'en' check (char_length(name_lang) between 2 and 10),
  category text not null default 'other'
    check (category in ('vegetables', 'meatFish', 'dryGoods', 'household', 'baby', 'pet', 'pharmacy', 'other')),
  level text not null default 'full' check (level in ('full', 'low', 'out')),
  updated_by uuid references auth.users (id) default auth.uid(),
  updated_at timestamptz not null default now(),
  unique (household_id, id)
);
create index pantry_items_household_idx on public.pantry_items (household_id);

create table public.shopping_trips (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  shop text check (shop in ('fairprice', 'shengSiong', 'giant', 'wetMarket', 'mustafa', 'online')),
  item_names text[] not null default '{}' check (cardinality(item_names) <= 200),
  finished_by uuid not null default auth.uid() references auth.users (id),
  finished_at timestamptz not null default now(),
  unique (household_id, id)
);
create index shopping_trips_household_idx on public.shopping_trips (household_id, finished_at desc);

create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  name_lang text not null default 'en' check (char_length(name_lang) between 2 and 10),
  quantity text check (char_length(quantity) <= 20),
  unit text check (unit in ('pcs', 'kg', 'g', 'pack', 'bottle', 'can', 'bunch', 'tray', 'box', 'bag')),
  brand_note text check (char_length(brand_note) <= 200),
  photo_url text check (char_length(photo_url) <= 2000),
  category text not null default 'other'
    check (category in ('vegetables', 'meatFish', 'dryGoods', 'household', 'baby', 'pet', 'pharmacy', 'other')),
  shop text check (shop in ('fairprice', 'shengSiong', 'giant', 'wetMarket', 'mustafa', 'online')),
  diet text[] not null default '{}' check (diet <@ array['halal', 'vegetarian', 'noBeef', 'noPork']::text[]),
  checked boolean not null default false,
  checked_by uuid references auth.users (id),
  checked_at timestamptz,
  sub_question text check (char_length(sub_question) between 1 and 500),
  sub_question_lang text,
  sub_asked_by uuid references auth.users (id),
  sub_asked_at timestamptz,
  sub_answer text check (char_length(sub_answer) between 1 and 500),
  sub_answer_lang text,
  sub_answered_by uuid references auth.users (id),
  sub_answered_at timestamptz,
  source text not null default 'manual'
    check (source in ('request', 'careElderly', 'careChild', 'carePet', 'culture', 'manual', 'pantry')),
  pantry_item_id uuid,
  trip_id uuid,
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  -- composite keys keep links inside the same household
  foreign key (household_id, pantry_item_id) references public.pantry_items (household_id, id) on delete set null (pantry_item_id),
  foreign key (household_id, trip_id) references public.shopping_trips (household_id, id) on delete set null (trip_id)
);
create index shopping_items_household_idx on public.shopping_items (household_id, checked);

create table public.petty_cash_topups (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  amount_cents integer not null check (amount_cents > 0 and amount_cents <= 1000000),
  status text not null check (status in ('requested', 'completed', 'declined')),
  reason text check (char_length(reason) between 1 and 200),
  reason_lang text,
  requested_by uuid references auth.users (id),
  requested_at timestamptz,
  completed_by uuid references auth.users (id),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  check ((status = 'completed') = (completed_at is not null)),
  check (status = 'requested' or completed_by is not null)
);
create index petty_cash_topups_household_idx on public.petty_cash_topups (household_id, created_at);

create table public.petty_cash_spends (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  amount_cents integer not null check (amount_cents > 0 and amount_cents <= 1000000),
  note text not null check (char_length(note) between 1 and 200),
  note_lang text not null default 'en',
  receipt_url text check (char_length(receipt_url) <= 2000),
  trip_id uuid,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  spent_by uuid not null default auth.uid() references auth.users (id),
  spent_at timestamptz not null default now(),
  reviewed_by uuid references auth.users (id),
  reviewed_at timestamptz,
  check ((status = 'pending') = (reviewed_by is null)),
  foreign key (household_id, trip_id) references public.shopping_trips (household_id, id) on delete set null (trip_id)
);
create index petty_cash_spends_household_idx on public.petty_cash_spends (household_id, spent_at);

-- ---------- guards ----------
-- Stamp who checked / asked / answered (never trusting client-sent stamps), keep ownership columns
-- immutable, and only let family answer (D4).
create or replace function public.shopping_items_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.checked_by := case when new.checked then auth.uid() end;
    new.checked_at := case when new.checked then now() end;
    new.sub_asked_by := case when new.sub_question is not null then auth.uid() end;
    new.sub_asked_at := case when new.sub_question is not null then now() end;
    if new.sub_answer is not null and public.is_family(new.household_id) then
      new.sub_answered_by := auth.uid();
      new.sub_answered_at := now();
    else
      new.sub_answer := null;
      new.sub_answer_lang := null;
      new.sub_answered_by := null;
      new.sub_answered_at := null;
    end if;
    return new;
  end if;

  new.household_id := old.household_id;
  new.created_by := old.created_by;
  if new.checked is distinct from old.checked then
    new.checked_by := case when new.checked then auth.uid() end;
    new.checked_at := case when new.checked then now() end;
  else
    new.checked_by := old.checked_by;
    new.checked_at := old.checked_at;
  end if;
  if new.sub_question is distinct from old.sub_question then
    new.sub_asked_by := case when new.sub_question is not null then auth.uid() end;
    new.sub_asked_at := case when new.sub_question is not null then now() end;
    new.sub_answer := null;
    new.sub_answer_lang := null;
    new.sub_answered_by := null;
    new.sub_answered_at := null;
  else
    new.sub_asked_by := old.sub_asked_by;
    new.sub_asked_at := old.sub_asked_at;
    if new.sub_answer is distinct from old.sub_answer then
      if not public.is_family(old.household_id) then
        raise exception 'only family can answer a substitution question';
      end if;
      new.sub_answered_by := case when new.sub_answer is not null then auth.uid() end;
      new.sub_answered_at := case when new.sub_answer is not null then now() end;
    else
      new.sub_answered_by := old.sub_answered_by;
      new.sub_answered_at := old.sub_answered_at;
    end if;
  end if;
  return new;
end $$;

create trigger shopping_items_guard before insert or update on public.shopping_items
  for each row execute function public.shopping_items_guard();

-- Everyone in the household sees the same running balance (E1).
create view public.petty_cash_balances with (security_invoker = true) as
select h.id as household_id,
  coalesce((select sum(t.amount_cents) from public.petty_cash_topups t where t.household_id = h.id and t.status = 'completed'), 0)
  - coalesce((select sum(s.amount_cents) from public.petty_cash_spends s where s.household_id = h.id), 0) as balance_cents
from public.households h;

-- ---------- RLS ----------
alter table public.pantry_items enable row level security;
alter table public.shopping_trips enable row level security;
alter table public.shopping_items enable row level security;
alter table public.petty_cash_topups enable row level security;
alter table public.petty_cash_spends enable row level security;

grant select, insert, update, delete on public.pantry_items to authenticated;
grant select, insert on public.shopping_trips to authenticated;
grant select, insert, update, delete on public.shopping_items to authenticated;
grant select, insert on public.petty_cash_topups to authenticated;
grant update (status, completed_by, completed_at) on public.petty_cash_topups to authenticated;
grant select, insert on public.petty_cash_spends to authenticated;
grant update (status, reviewed_by, reviewed_at) on public.petty_cash_spends to authenticated;
grant select on public.petty_cash_balances to authenticated;

-- Shopping list & pantry: every member reads; everyone except viewers edits (shopping.edit / checkOff).
create policy shopping_items_select on public.shopping_items for select to authenticated using (public.is_member(household_id));
create policy shopping_items_insert on public.shopping_items for insert to authenticated
  with check (created_by = auth.uid()
    and public.has_role(household_id, array['owner', 'coEmployer', 'family', 'helper']::public.member_role[]));
create policy shopping_items_update on public.shopping_items for update to authenticated
  using (public.has_role(household_id, array['owner', 'coEmployer', 'family', 'helper']::public.member_role[]))
  with check (public.has_role(household_id, array['owner', 'coEmployer', 'family', 'helper']::public.member_role[]));
create policy shopping_items_delete on public.shopping_items for delete to authenticated
  using (public.has_role(household_id, array['owner', 'coEmployer', 'family', 'helper']::public.member_role[]));

create policy pantry_items_select on public.pantry_items for select to authenticated using (public.is_member(household_id));
create policy pantry_items_insert on public.pantry_items for insert to authenticated
  with check (public.has_role(household_id, array['owner', 'coEmployer', 'family', 'helper']::public.member_role[]));
create policy pantry_items_update on public.pantry_items for update to authenticated
  using (public.has_role(household_id, array['owner', 'coEmployer', 'family', 'helper']::public.member_role[]))
  with check (public.has_role(household_id, array['owner', 'coEmployer', 'family', 'helper']::public.member_role[]));
create policy pantry_items_delete on public.pantry_items for delete to authenticated
  using (public.has_role(household_id, array['owner', 'coEmployer', 'family', 'helper']::public.member_role[]));

create policy shopping_trips_select on public.shopping_trips for select to authenticated using (public.is_member(household_id));
create policy shopping_trips_insert on public.shopping_trips for insert to authenticated
  with check (finished_by = auth.uid()
    and public.has_role(household_id, array['owner', 'coEmployer', 'family', 'helper']::public.member_role[]));

-- Top-ups: employers add cash (completed) and settle requests; the helper may only request.
create policy topups_select on public.petty_cash_topups for select to authenticated using (public.is_member(household_id));
create policy topups_insert on public.petty_cash_topups for insert to authenticated
  with check (
    (public.is_employer(household_id) and status = 'completed' and completed_by = auth.uid()
      and (requested_by is null or requested_by = auth.uid()))
    or (public.is_helper(household_id) and status = 'requested' and requested_by = auth.uid() and completed_by is null)
  );
create policy topups_settle on public.petty_cash_topups for update to authenticated
  using (public.is_employer(household_id) and status = 'requested')
  with check (public.is_employer(household_id) and status in ('completed', 'declined') and completed_by = auth.uid());

-- Spends: only the helper records (always pending); only employers approve or reject (E3).
create policy spends_select on public.petty_cash_spends for select to authenticated using (public.is_member(household_id));
create policy spends_insert on public.petty_cash_spends for insert to authenticated
  with check (public.is_helper(household_id) and spent_by = auth.uid() and status = 'pending');
create policy spends_review on public.petty_cash_spends for update to authenticated
  using (public.is_employer(household_id) and status = 'pending')
  with check (public.is_employer(household_id) and status in ('approved', 'rejected') and reviewed_by = auth.uid());
