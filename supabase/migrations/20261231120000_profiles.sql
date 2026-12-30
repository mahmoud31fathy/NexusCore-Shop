-- The details a signed-in customer saved, so every device starts with them.
create table public.profiles (
  customer text primary key,
  name text not null,
  phone text not null,
  address text not null
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
