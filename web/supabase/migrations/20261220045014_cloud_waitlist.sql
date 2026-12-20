-- Registration creates no account. Only the access function can write.
create table plop_private.waitlist (
 email text primary key check (length(email) between 5 and 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
 joined_at timestamptz not null default now()
);
create index waitlist_by_date on plop_private.waitlist(joined_at desc,email);
alter table plop_private.waitlist enable row level security;
revoke all on plop_private.waitlist from public, anon, authenticated;
grant select on plop_private.waitlist to authenticated;
create policy owner_read on plop_private.waitlist for select to authenticated
 using ((select plop_private.is_owner()));

create function public.plop_waitlist() returns table(email text, joined_at timestamptz)
 language sql stable security invoker set search_path='' as $$
 select w.email,w.joined_at from plop_private.waitlist w order by w.joined_at desc,w.email
$$;
revoke all on function public.plop_waitlist() from public,anon;
grant execute on function public.plop_waitlist() to authenticated;

-- Never return the owner's identity to a public caller.
grant usage on schema plop_private to service_role;
grant select on plop_private.owner to service_role;
grant insert,select on plop_private.waitlist to service_role;
create function public.plop_register(address text) returns text language plpgsql
 security invoker set search_path='' as $$
declare normalized text := lower(btrim(address));
begin
 if exists(select from plop_private.owner where email=normalized) then return 'code'; end if;
 if (select count(*) from plop_private.waitlist where joined_at>now()-interval '1 minute')>=60
 then return 'busy'; end if;
 insert into plop_private.waitlist(email) values(normalized) on conflict do nothing;
 return 'wait';
end $$;
revoke all on function public.plop_register(text) from public,anon,authenticated;
grant execute on function public.plop_register(text) to service_role;
