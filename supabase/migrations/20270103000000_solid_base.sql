-- Places the app delivers to. The price of delivery is counted to the area's centre.
create table public.areas (
  id text primary key,
  position integer generated always as identity,
  name text not null,
  lat double precision not null,
  lng double precision not null,
  available boolean not null default true
);
insert into public.areas (id, name, lat, lng) values
  ('madinaty', 'مدينتي', 30.0955, 31.6390),
  ('shorouk', 'الشروق', 30.1190, 31.6060),
  ('badr', 'مدينة بدر', 30.1360, 31.7150),
  ('rehab', 'الرحاب', 30.0590, 31.4930),
  ('newcairo', 'التجمع الخامس', 30.0080, 31.4300);

-- The sample shops move to where the sample customers live. Real shops get their area from the admin page.
update public.stores set lat = round((lat + 0.0511)::numeric, 4), lng = round((lng + 0.4033)::numeric, 4) where lat between 30.03 and 30.06 and lng between 31.22 and 31.25;
alter table public.stores
  add column area_id text not null default 'madinaty' references public.areas (id),
  -- Minutes after midnight in Cairo. Both empty: always open. Closing before opening means after midnight.
  add column opens smallint check (opens between 0 and 1439),
  add column closes smallint check (closes between 0 and 1439),
  add check ((opens is null) = (closes is null) and opens <> closes);

alter table public.products
  -- Empty: not counted, sold until someone says it ran out.
  add column stock integer check (stock >= 0),
  -- The shop's own code for it, so its system and this app mean the same thing.
  add column sku text,
  add unique (store_id, sku);

alter table public.profiles add column area_id text references public.areas (id);
alter table public.baskets add column area_id text references public.areas (id);
alter table public.orders
  add column area_id text references public.areas (id),
  add column rider bigint references public.workers (id) on delete set null;
create index orders_active_phone on public.orders (phone) where status = 'active';
create index orders_rider on public.orders (rider);

-- Everything that happened to an order and who did it. Rows are only ever added.
create table public.order_events (
  id bigint generated always as identity primary key,
  order_id integer not null references public.orders (id),
  at timestamptz not null default now(),
  role text not null,
  name text not null default '',
  what text not null,
  store_id text,
  detail text
);
create index order_events_order on public.order_events (order_id);

-- Who is signed in on the work pages. `proof` changes with the password, which ends the session.
create table public.staff_sessions (
  token text primary key,
  worker_id bigint references public.workers (id) on delete cascade,
  proof text not null,
  created_at timestamptz not null default now()
);
create index staff_sessions_worker on public.staff_sessions (worker_id);

-- Keys for the shops' own systems. Only hashes are kept.
create table public.store_keys (
  id bigint generated always as identity primary key,
  store_id text not null references public.stores (id),
  name text not null,
  key text not null unique,
  created_at timestamptz not null default now(),
  used_at timestamptz
);
create index store_keys_store on public.store_keys (store_id);

alter table public.areas enable row level security;
alter table public.order_events enable row level security;
alter table public.staff_sessions enable row level security;
alter table public.store_keys enable row level security;
revoke all on public.areas, public.order_events, public.staff_sessions, public.store_keys from anon, authenticated;
