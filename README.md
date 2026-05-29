# EVER GREEN LAUNDRY SERVICE

A full-stack laundry management system for laundry businesses serving hotel clients.

Business address: Pokhara-7, Ratnachowk

## Stack

- Next.js 14 App Router
- Tailwind CSS
- Supabase Auth, PostgreSQL, RLS
- Vercel-ready frontend

## Local Setup

1. Install dependencies:

```bash
npm install
```

2. Create `.env.local` from `.env.example`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

3. In Supabase, open SQL Editor and run:

```text
supabase/schema.sql
```

4. Create your first owner account in Supabase Auth. If the profile is created as staff, run:

```sql
update public.users
set role = 'owner', name = 'Owner Name'
where email = 'owner@example.com';
```

5. Start the app:

```bash
npm run dev
```

## Implemented Features

- Shared login for owner and staff
- Role-based dashboards and owner-only route protection
- Owner hotel management with per-hotel next bill number series
- Owner cloth master list
- Owner per-hotel cloth rates
- Staff mobile-friendly daily bill entry
- Auto-suggested per-hotel bill number with manual override
- Rate snapshot stored on bill items through `rate_at_time`
- Bill totals recalculated in Postgres triggers
- Owner bill filters, paid/unpaid updates, delete, and bill editing
- Printable landscape invoice
- Printable monthly hotel report with daily summary and full itemized breakdown
- Owner staff account creation/removal using Supabase service role API routes

## Supabase Notes

- RLS is enabled on every application table.
- Owners can manage all data.
- Staff can read hotels, cloth types, and rates, then create their own bills and bill items.
- Staff cannot update rates, hotels, cloth types, or paid status.
- The service role key is used only server-side in `/api/staff`.

## Deployment

Deploy the app to Vercel and add the same environment variables there. Keep `SUPABASE_SERVICE_ROLE_KEY` secret and server-side only.
