-- Counts repeated requests, so nobody can guess keys, flood the shops or send endless emails. `who` is a hash, never an address.
create table public.attempts (
  who text primary key,
  count integer not null,
  until timestamptz not null
);
create index attempts_until on public.attempts (until);
alter table public.attempts enable row level security;
revoke all on public.attempts from anon, authenticated;
