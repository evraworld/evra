-- EVRA waitlist table
-- run in Supabase SQL editor

create table if not exists public.waitlist (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  role       text not null check (role in ('creator', 'brand')),
  name       text,
  email      text not null,
  x_handle   text,
  ig_handle  text,
  check (x_handle is not null or ig_handle is not null)
);

-- inserts go through the server route using the service role key,
-- so the table stays locked down for anon/public access
alter table public.waitlist enable row level security;

-- admin: approval flag + the next # a signup will get
alter table public.waitlist add column if not exists approved boolean not null default false;

-- reads the identity sequence so deleted rows don't skew the number
create or replace function public.waitlist_next_id() returns bigint
language sql security definer set search_path = public as $$
  select coalesce(pg_sequence_last_value(pg_get_serial_sequence('public.waitlist', 'id')), 0) + 1
$$;
revoke execute on function public.waitlist_next_id() from public, anon, authenticated;
