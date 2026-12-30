-- Hidden shops and products stay for old orders, but customers no longer see them.
alter table public.stores add column available boolean not null default true;
alter table public.products add column available boolean not null default true;
