-- Provision the single owner separately. Never put an email in the public bundle.
create schema if not exists plop_private;
revoke all on schema plop_private from public;
create table plop_private.owner (
 singleton boolean primary key default true check (singleton),
 email text unique not null
);
alter table plop_private.owner enable row level security;
revoke all on plop_private.owner from public,anon,authenticated;

create function plop_private.is_owner() returns boolean language sql stable security definer
set search_path='' as $$
 select exists (
  select from auth.users u join plop_private.owner o on lower(u.email)=lower(o.email)
  join auth.sessions s on s.user_id=u.id
  where u.id=auth.uid() and u.email_confirmed_at is not null
  and s.id::text=auth.jwt()->>'session_id' and u.deleted_at is null
  and (u.banned_until is null or u.banned_until<now())
 )
$$;
revoke all on function plop_private.is_owner() from public,anon;
grant usage on schema plop_private to authenticated;
grant execute on function plop_private.is_owner() to authenticated;
create function public.plop_admin() returns boolean language sql stable security invoker
set search_path='' as $$ select plop_private.is_owner() $$;
revoke all on function public.plop_admin() from public,anon;
grant execute on function public.plop_admin() to authenticated;

create table public.plop_sounds (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(name) between 1 and 120),
 path text unique not null check(path ~ '^[a-f0-9-]{36}\.(mp3|wav|ogg|webm|m4a|flac)$'),
 rules jsonb not null check(jsonb_typeof(rules)='object' and octet_length(rules::text)<500000),
 published boolean not null default false
);
alter table public.plop_sounds enable row level security;
revoke all on public.plop_sounds from public,anon,authenticated;
grant select on public.plop_sounds to anon,authenticated;
grant insert,update,delete on public.plop_sounds to authenticated;
create policy listen on public.plop_sounds for select to anon,authenticated using (published);
create policy curate on public.plop_sounds for all to authenticated using ((select plop_private.is_owner())) with check ((select plop_private.is_owner()));
alter publication supabase_realtime add table public.plop_sounds;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('plop-sounds','plop-sounds',false,10485760,array['audio/mpeg','audio/mp4','audio/ogg','audio/webm','audio/wav','audio/x-wav','audio/flac']);
create policy stream_sound on storage.objects for select to anon,authenticated using (
 bucket_id='plop-sounds' and exists(select from public.plop_sounds where published and path=storage.objects.name)
);
create policy manage_sound on storage.objects for all to authenticated using (
 bucket_id='plop-sounds' and (select plop_private.is_owner())
) with check (bucket_id='plop-sounds' and (select plop_private.is_owner()));

-- The token is a revocable capability. Visitors cannot enumerate towns.
create table plop_private.visits (
 token uuid primary key default gen_random_uuid(),
 city uuid unique not null, revision uuid not null default gen_random_uuid(),
 snapshot text not null check(octet_length(snapshot) between 1 and 8388608)
);
alter table plop_private.visits enable row level security;
revoke all on plop_private.visits from public,anon,authenticated;
grant select,insert,update,delete on plop_private.visits to authenticated;
create policy share on plop_private.visits for all to authenticated using ((select plop_private.is_owner())) with check ((select plop_private.is_owner()));
create function public.plop_share(town uuid, payload text default null, stop boolean default false)
returns uuid language plpgsql security invoker set search_path='' as $$
declare link uuid;
begin
 if not plop_private.is_owner() then raise insufficient_privilege; end if;
 if stop then delete from plop_private.visits where city=town;
 elsif payload is null then select token into link from plop_private.visits where city=town;
 else
  insert into plop_private.visits(city,snapshot) values(town,payload)
  on conflict(city) do update set snapshot=excluded.snapshot,revision=gen_random_uuid()
  returning token into link;
 end if;
 return link;
end $$;
revoke all on function public.plop_share(uuid,text,boolean) from public,anon;
grant execute on function public.plop_share(uuid,text,boolean) to authenticated;

create function plop_private.visit(link uuid,seen uuid) returns jsonb language sql stable security definer
set search_path='' as $$
 select jsonb_build_object('revision',revision,'snapshot',case when revision is distinct from seen then snapshot end)
 from plop_private.visits where token=link
$$;
grant usage on schema plop_private to anon;
revoke all on function plop_private.visit(uuid,uuid) from public;
grant execute on function plop_private.visit(uuid,uuid) to anon,authenticated;
create function public.plop_visit(link uuid,seen uuid default null) returns jsonb language sql stable security invoker
set search_path='' as $$ select plop_private.visit(link,seen) $$;
revoke all on function public.plop_visit(uuid,uuid) from public;
grant execute on function public.plop_visit(uuid,uuid) to anon,authenticated;

create function public.plop_refresh(town uuid,payload text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if not plop_private.is_owner() then raise insufficient_privilege; end if;
 update plop_private.visits set snapshot=payload, revision=gen_random_uuid()
 where city=town and snapshot is distinct from payload;
 return exists(select from plop_private.visits where city=town);
end $$;
revoke all on function public.plop_refresh(uuid,text) from public,anon;
grant execute on function public.plop_refresh(uuid,text) to authenticated;
