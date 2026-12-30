-- Amounts are integers in piastres. An order keeps its own copy of names and prices, so later changes never touch it.
create table public.stores (
  id text primary key,
  position integer generated always as identity,
  name text not null,
  kind text not null,
  category_id text not null,
  min_minutes integer not null check (min_minutes > 0),
  max_minutes integer not null check (max_minutes >= min_minutes),
  rating double precision not null check (rating between 0 and 5),
  hot boolean not null,
  lat double precision not null,
  lng double precision not null,
  featured text[] not null default '{}',
  featured_by text not null check (featured_by in ('best', 'manager'))
);
create table public.products (
  id text primary key,
  position integer generated always as identity,
  store_id text not null references public.stores (id),
  name text not null,
  about text not null,
  price_minor integer not null check (price_minor > 0),
  art text not null
);
create index products_store on public.products (store_id);

create table public.orders (
  id integer generated always as identity (start with 24817) primary key,
  customer text not null,
  request_id text not null,
  placed_at timestamptz not null,
  status text not null default 'active' check (status in ('active', 'delivered', 'cancelled')),
  name text not null,
  phone text not null,
  address text not null,
  code text not null,
  pricing jsonb not null,
  unique (customer, request_id)
);
create index orders_active on public.orders (id) where status = 'active';

create table public.order_lines (
  order_id integer not null references public.orders (id),
  position integer not null,
  product_id text not null,
  store_id text not null,
  name text not null,
  price_minor integer not null,
  qty integer not null check (qty > 0),
  primary key (order_id, product_id)
);
create table public.order_stops (
  order_id integer not null references public.orders (id),
  store_id text not null,
  status text not null default 'placed' check (status in ('placed', 'preparing', 'ready', 'picked_up', 'delivered')),
  primary key (order_id, store_id)
);

-- Only the app's server reads and writes. With row level security on and no policies, the public key opens nothing.
alter table public.stores enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_lines enable row level security;
alter table public.order_stops enable row level security;
revoke all on public.stores, public.products, public.orders, public.order_lines, public.order_stops from anon, authenticated;
