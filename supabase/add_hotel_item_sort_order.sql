-- Run this once in Supabase SQL Editor for hotel-specific item sorting.
-- Sorting is stored per hotel in hotel_rates.sort_order.

alter table public.hotel_rates
add column if not exists sort_order integer not null default 0;

update public.hotel_rates
set sort_order = item_orders.sort_order
from public.cloth_types
join (
  values
    ('Bed Sheet', 10),
    ('Bed Cover', 20),
    ('Pillow Cover', 30),
    ('Bath Towel', 40),
    ('Hand Towel', 50),
    ('Bath Mat', 60),
    ('Face Towel', 70),
    ('Cook Coat', 80),
    ('Bathrobe', 90),
    ('Swimming Towel', 100),
    ('Table Cloth', 110),
    ('Chair Cover', 120),
    ('Bar Freel Cotton Silk', 130),
    ('Bed Runner', 140),
    ('Room Curtain', 150),
    ('Mattress Cover', 160),
    ('Table Skirt', 170),
    ('Coat', 180),
    ('Sweater', 190),
    ('Chair Bow', 200),
    ('Duster / Apron / Cap / Tie', 210)
) as item_orders(name, sort_order)
on public.cloth_types.name = item_orders.name
where public.hotel_rates.cloth_type_id = public.cloth_types.id
and public.hotel_rates.sort_order = 0;

