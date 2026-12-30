-- People at work sign in with an email and their key as the password. A row from before this has no email and cannot sign in until it is added again.
alter table public.workers add column email text unique;
alter table public.workers add column admin boolean not null default false;
alter table public.workers add constraint admins_have_no_shop check (not (admin and store_id is not null));
