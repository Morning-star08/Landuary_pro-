alter table public.hotel_rates
add column if not exists is_active boolean not null default true;

update public.hotel_rates
set is_active = true
where is_active is null;

