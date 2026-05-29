-- Run this in Supabase SQL Editor if the app already has the old demo hotels/items.
-- It keeps existing bills safe and only adds/updates hotels, cloth items, and rates.

insert into public.hotels (name, address, contact, bill_number_series)
values
  ('Mount Kailash Resort Pvt. Ltd.', 'Lakeside', '', 1),
  ('Hotel Utsav', '', '', 1)
on conflict do nothing;

alter table public.hotel_rates
add column if not exists is_active boolean not null default true;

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

insert into public.hotel_rates (hotel_id, cloth_type_id, rate, is_active)
select h.id, c.id, item_rates.rate
  , true
from public.hotels h
cross join (
  values
    ('Bed Sheet', 22),
    ('Duvet Cover', 45),
    ('Pillow Cover', 15),
    ('Bath Towel', 22),
    ('Hand Towel', 12),
    ('Bath Mat', 15),
    ('Face Towel', 10),
    ('Cook Coat', 80),
    ('Bathrobe', 0),
    ('Swimming Towel', 25),
    ('Table Cloth', 60),
    ('Chair Cover', 15),
    ('Bar Freel Cotton Silk', 80),
    ('Bed Runner', 20),
    ('Room Curtain', 0),
    ('Mattress Cover', 150),
    ('Table Skirt', 0),
    ('Coat', 0),
    ('Sweater', 0),
    ('Chair Bow', 0),
    ('Duster / Apron / Cap / Tie', 0)
) as item_rates(name, rate)
join public.cloth_types c on c.name = item_rates.name
where h.name in ('Mount Kailash Resort Pvt. Ltd.', 'Hotel Utsav')
on conflict (hotel_id, cloth_type_id) do update
set rate = excluded.rate,
    is_active = true,
    updated_at = now();
