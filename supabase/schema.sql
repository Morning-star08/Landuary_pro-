-- Laundry Management System schema for Supabase.
-- Run this file in the Supabase SQL editor before starting the Next.js app.

create extension if not exists pgcrypto;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type public.user_role as enum ('owner', 'staff');
  end if;
end $$;

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null unique,
  role public.user_role not null default 'staff',
  created_at timestamptz not null default now()
);

create table if not exists public.hotels (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text not null default '',
  contact text not null default '',
  bill_number_series integer not null default 1 check (bill_number_series > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.cloth_types (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.hotel_rates (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  cloth_type_id uuid not null references public.cloth_types(id) on delete cascade,
  rate numeric(10, 2) not null check (rate >= 0),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hotel_id, cloth_type_id)
);

alter table public.hotel_rates
add column if not exists is_active boolean not null default true;

alter table public.hotel_rates
add column if not exists sort_order integer not null default 0;

create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete restrict,
  bill_number integer not null check (bill_number > 0),
  date date not null default current_date,
  date_bs text,
  total_amount numeric(12, 2) not null default 0,
  is_paid boolean not null default false,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hotel_id, bill_number)
);

create table if not exists public.bill_items (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references public.bills(id) on delete cascade,
  cloth_type_id uuid not null references public.cloth_types(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  rate_at_time numeric(10, 2) not null check (rate_at_time >= 0),
  amount numeric(12, 2) generated always as (quantity * rate_at_time) stored,
  created_at timestamptz not null default now()
);

create index if not exists bills_hotel_date_idx on public.bills (hotel_id, date desc);
create index if not exists bill_items_bill_idx on public.bill_items (bill_id);

alter table public.bills
add column if not exists date_bs text;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists touch_hotel_rates_updated_at on public.hotel_rates;
create trigger touch_hotel_rates_updated_at
before update on public.hotel_rates
for each row execute function public.touch_updated_at();

drop trigger if exists touch_bills_updated_at on public.bills;
create trigger touch_bills_updated_at
before update on public.bills
for each row execute function public.touch_updated_at();

create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.users where id = auth.uid()
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_user_role() = 'owner'
$$;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    coalesce((new.raw_user_meta_data->>'role')::public.user_role, 'staff')
  )
  on conflict (id) do update
  set email = excluded.email,
      name = excluded.name;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

create or replace function public.next_bill_number(target_hotel_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select greatest(
    coalesce((select max(b.bill_number) + 1 from public.bills b where b.hotel_id = target_hotel_id), 1),
    coalesce((select h.bill_number_series from public.hotels h where h.id = target_hotel_id), 1)
  )
$$;

create or replace function public.advance_bill_number_series()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.hotels
  set bill_number_series = greatest(bill_number_series, new.bill_number + 1)
  where id = new.hotel_id;

  return new;
end;
$$;

drop trigger if exists advance_bill_number_series_on_bill on public.bills;
create trigger advance_bill_number_series_on_bill
after insert on public.bills
for each row execute function public.advance_bill_number_series();

create or replace function public.recalculate_bill_total(target_bill_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.bills
  set total_amount = coalesce(
    (select sum(amount) from public.bill_items where bill_id = target_bill_id),
    0
  )
  where id = target_bill_id;
end;
$$;

create or replace function public.recalculate_bill_total_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    perform public.recalculate_bill_total(old.bill_id);
    return old;
  end if;

  perform public.recalculate_bill_total(new.bill_id);

  if tg_op = 'UPDATE' and old.bill_id <> new.bill_id then
    perform public.recalculate_bill_total(old.bill_id);
  end if;

  return new;
end;
$$;

drop trigger if exists recalculate_bill_total_on_items on public.bill_items;
create trigger recalculate_bill_total_on_items
after insert or update or delete on public.bill_items
for each row execute function public.recalculate_bill_total_trigger();

alter table public.users enable row level security;
alter table public.hotels enable row level security;
alter table public.cloth_types enable row level security;
alter table public.hotel_rates enable row level security;
alter table public.bills enable row level security;
alter table public.bill_items enable row level security;

drop policy if exists "owners manage users" on public.users;
create policy "owners manage users" on public.users
for all using (public.is_owner()) with check (public.is_owner());

drop policy if exists "users read own profile" on public.users;
create policy "users read own profile" on public.users
for select using (id = auth.uid());

drop policy if exists "owners manage hotels" on public.hotels;
create policy "owners manage hotels" on public.hotels
for all using (public.is_owner()) with check (public.is_owner());

drop policy if exists "staff read hotels" on public.hotels;
create policy "staff read hotels" on public.hotels
for select using (auth.uid() is not null);

drop policy if exists "owners manage cloth types" on public.cloth_types;
create policy "owners manage cloth types" on public.cloth_types
for all using (public.is_owner()) with check (public.is_owner());

drop policy if exists "staff read cloth types" on public.cloth_types;
create policy "staff read cloth types" on public.cloth_types
for select using (auth.uid() is not null);

drop policy if exists "owners manage hotel rates" on public.hotel_rates;
create policy "owners manage hotel rates" on public.hotel_rates
for all using (public.is_owner()) with check (public.is_owner());

drop policy if exists "staff read hotel rates" on public.hotel_rates;
create policy "staff read hotel rates" on public.hotel_rates
for select using (auth.uid() is not null);

drop policy if exists "owners manage bills" on public.bills;
create policy "owners manage bills" on public.bills
for all using (public.is_owner()) with check (public.is_owner());

drop policy if exists "staff read own bills" on public.bills;
create policy "staff read own bills" on public.bills
for select using (created_by = auth.uid());

drop policy if exists "staff create bills" on public.bills;
create policy "staff create bills" on public.bills
for insert with check (created_by = auth.uid() and public.current_user_role() = 'staff');

drop policy if exists "owners manage bill items" on public.bill_items;
create policy "owners manage bill items" on public.bill_items
for all using (public.is_owner()) with check (public.is_owner());

drop policy if exists "staff read own bill items" on public.bill_items;
create policy "staff read own bill items" on public.bill_items
for select using (
  exists (
    select 1 from public.bills
    where bills.id = bill_items.bill_id
    and bills.created_by = auth.uid()
  )
);

drop policy if exists "staff create own bill items" on public.bill_items;
create policy "staff create own bill items" on public.bill_items
for insert with check (
  public.current_user_role() = 'staff'
  and exists (
    select 1 from public.bills
    where bills.id = bill_items.bill_id
    and bills.created_by = auth.uid()
  )
);

insert into public.hotels (name, address, contact, bill_number_series)
values
  ('Mount Kailash Resort Pvt. Ltd.', 'Lakeside', '', 1),
  ('Hotel Utsav', '', '', 1)
on conflict do nothing;

insert into public.cloth_types (name)
values
  ('Bed Sheet'),
  ('Duvet Cover'),
  ('Pillow Cover'),
  ('Bath Towel'),
  ('Hand Towel'),
  ('Bath Mat'),
  ('Face Towel'),
  ('Cook Coat'),
  ('Bathrobe'),
  ('Swimming Towel'),
  ('Table Cloth'),
  ('Chair Cover'),
  ('Bar Freel Cotton Silk'),
  ('Bed Runner'),
  ('Room Curtain'),
  ('Mattress Cover'),
  ('Table Skirt'),
  ('Coat'),
  ('Sweater'),
  ('Chair Bow'),
  ('Duster / Apron / Cap / Tie')
on conflict (name) do nothing;

insert into public.hotel_rates (hotel_id, cloth_type_id, rate, sort_order)
select h.id, c.id, item_rates.rate, item_rates.sort_order
from public.hotels h
cross join (
  values
    ('Bed Sheet', 22, 10),
    ('Duvet Cover', 45, 20),
    ('Pillow Cover', 15, 30),
    ('Bath Towel', 22, 40),
    ('Hand Towel', 12, 50),
    ('Bath Mat', 15, 60),
    ('Face Towel', 10, 70),
    ('Cook Coat', 80, 80),
    ('Bathrobe', 0, 90),
    ('Swimming Towel', 25, 100),
    ('Table Cloth', 60, 110),
    ('Chair Cover', 15, 120),
    ('Bar Freel Cotton Silk', 80, 130),
    ('Bed Runner', 20, 140),
    ('Room Curtain', 0, 150),
    ('Mattress Cover', 150, 160),
    ('Table Skirt', 0, 170),
    ('Coat', 0, 180),
    ('Sweater', 0, 190),
    ('Chair Bow', 0, 200),
    ('Duster / Apron / Cap / Tie', 0, 210)
) as item_rates(name, rate, sort_order)
join public.cloth_types c on c.name = item_rates.name
where h.name in ('Mount Kailash Resort Pvt. Ltd.', 'Hotel Utsav')
on conflict (hotel_id, cloth_type_id) do update
set rate = excluded.rate,
    is_active = true,
    sort_order = excluded.sort_order,
    updated_at = now();
