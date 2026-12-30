-- One row per device signed in to an account. `token` is a hash, so reading this table signs nobody in.
create table public.sessions (
  token text primary key,
  customer text not null,
  email text not null,
  created_at timestamptz not null default now()
);
alter table public.sessions enable row level security;
revoke all on public.sessions from anon, authenticated;
