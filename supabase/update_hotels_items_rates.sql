-- Run this in Supabase SQL Editor if the app already has the old demo hotels/items.
-- It keeps existing bills safe and only adds/updates hotels, cloth items, and rates.

insert into public.hotels (name, address, contact, bill_number_series)
values
  ('Mount Kailash Resort Pvt. Ltd.', 'Lakeside', '', 1),
  ('Hotel Utsav', '', '', 1)
on conflict do nothing;

alter table public.hotel_rates
add column if not exists is_active boolean not null default true;

alter table public.hotel_rates
add column if not exists sort_order integer not null default 0;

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

insert into public.hotel_rates (hotel_id, cloth_type_id, rate, is_active, sort_order)
select h.id, c.id, item_rates.rate, true, item_rates.sort_order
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
