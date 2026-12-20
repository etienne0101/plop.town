alter table plop_private.owner add column requested_at timestamptz;
grant update(requested_at) on plop_private.owner to service_role;
create or replace function public.plop_register(address text) returns text language plpgsql
 security invoker set search_path='' as $$
declare normalized text := lower(btrim(address));
begin
 if exists(select from plop_private.owner where email=normalized) then
  update plop_private.owner set requested_at=now()
   where email=normalized and (requested_at is null or requested_at<now()-interval '1 minute');
  if found then return 'code'; end if;
  return 'wait';
 end if;
 if (select count(*) from plop_private.waitlist where joined_at>now()-interval '1 minute')>=60
 then return 'busy'; end if;
 insert into plop_private.waitlist(email) values(normalized) on conflict do nothing;
 return 'wait';
end $$;
