-- Run this once in Supabase SQL Editor to store Nepali B.S. dates on bills.
-- Existing bills will still work; the app can display B.S. dates from A.D. dates.

alter table public.bills
add column if not exists date_bs text;

