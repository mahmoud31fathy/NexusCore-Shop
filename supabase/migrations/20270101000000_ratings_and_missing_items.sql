-- One rating per shop in each delivered order. A shop's rating is the average of these.
alter table public.order_stops add column stars smallint check (stars between 1 and 5);
create index order_stops_rated on public.order_stops (store_id) where stars is not null;
-- What the customer wants when something ran out, and the items that did.
alter table public.orders add column if_missing text not null default 'remove' check (if_missing in ('remove', 'replace', 'call'));
alter table public.order_lines add column gone boolean not null default false;
