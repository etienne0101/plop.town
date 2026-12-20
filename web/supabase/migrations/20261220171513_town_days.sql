-- Completed days are immutable. Visiting or revoking a town never touches its history.
create table public.plop_town_days (
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 town uuid not null,
 day bigint not null check(day between 1 and 9007199254740991),
 population bigint check(population between 0 and 9007199254740991),
 activity jsonb check(jsonb_typeof(activity)='array' and jsonb_array_length(activity)=9
   and octet_length(activity::text)<=512),
 primary key(owner_id,town,day),
 check(population is not null or activity is not null)
);
alter table public.plop_town_days enable row level security;
revoke all on public.plop_town_days from public,anon,authenticated;
grant select,insert on public.plop_town_days to authenticated;
create policy read_own_days on public.plop_town_days for select to authenticated
 using (owner_id=(select auth.uid()) and (select plop_private.is_owner()));
create policy record_own_days on public.plop_town_days for insert to authenticated
 with check (owner_id=(select auth.uid()) and (select plop_private.is_owner()));
