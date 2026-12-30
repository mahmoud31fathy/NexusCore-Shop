-- A basket several people fill from their own phones. Whoever has its id, which is in the link, can join.
create table public.baskets (
  id text primary key,
  created_at timestamptz not null default now(),
  order_id integer references public.orders (id)
);
create index baskets_order on public.baskets (order_id);
create table public.basket_people (
  id integer generated always as identity primary key,
  basket_id text not null references public.baskets (id) on delete cascade,
  customer text not null,
  name text not null,
  host boolean not null,
  cart jsonb not null default '{}',
  unique (basket_id, customer)
);
create index basket_people_customer on public.basket_people (customer);
alter table public.baskets enable row level security;
alter table public.basket_people enable row level security;
revoke all on public.baskets, public.basket_people from anon, authenticated;
