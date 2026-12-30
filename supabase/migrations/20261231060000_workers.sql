-- One row per person who handles orders. `store_id` is their shop, empty for riders. `key` is a hash, so reading this table signs nobody in.
create table public.workers (
  id bigint generated always as identity primary key,
  name text not null,
  store_id text references public.stores (id),
  key text not null unique,
  created_at timestamptz not null default now()
);
alter table public.workers enable row level security;
revoke all on public.workers from anon, authenticated;
