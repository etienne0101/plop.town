-- Private manual checkpoints. Each revision can have only one successor,
-- including the empty head. A stale client cannot replace the latest save.
create table public.plop_game_saves (
 owner_id uuid not null references auth.users(id) on delete cascade,
 revision uuid not null,
 parent uuid check (parent <> revision),
 position bigint generated always as identity,
 saved_at timestamptz not null default clock_timestamp(),
 payload text not null check (octet_length(payload) between 1 and 16777216),
 primary key (owner_id,revision),
 foreign key (owner_id,parent) references public.plop_game_saves(owner_id,revision),
 unique nulls not distinct (owner_id,parent)
);
create index plop_game_versions on public.plop_game_saves(owner_id,position desc);
alter table public.plop_game_saves enable row level security;
revoke all on public.plop_game_saves from public,anon,authenticated;
grant select,insert(owner_id,revision,parent,payload) on public.plop_game_saves to authenticated;
create policy load_own_game on public.plop_game_saves for select to authenticated
 using (owner_id=(select auth.uid()) and (select plop_private.is_owner()));
create policy save_own_game on public.plop_game_saves for insert to authenticated
 with check (owner_id=(select auth.uid()) and (select plop_private.is_owner()));

-- The single beta owner must still be able to revoke a visit after
-- restoring a checkpoint that predates its town ID. Existing RLS applies.
create function public.plop_active_visits() returns table(city uuid,link uuid)
language sql stable security invoker set search_path='' as $$
 select v.city,v.token from plop_private.visits v where (select plop_private.is_owner())
$$;
revoke all on function public.plop_active_visits() from public,anon;
grant execute on function public.plop_active_visits() to authenticated;
