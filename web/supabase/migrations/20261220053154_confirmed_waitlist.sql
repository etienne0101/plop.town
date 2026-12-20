-- Pending codes do not confer account access. Only the Edge Function
-- can request or consume them. The owner still signs in with Supabase Auth.
create table plop_private.challenges(
 email text primary key check(length(email) between 5 and 254),
 proof text not null, sent timestamptz not null default now(), attempts int not null default 0
);
alter table plop_private.challenges enable row level security;
revoke all on plop_private.challenges from public,anon,authenticated;
grant select,insert,update,delete on plop_private.challenges to service_role;
create function public.plop_challenge(address text, digest text, checking boolean) returns text
 language plpgsql security invoker set search_path='' as $$
declare hit text;
begin
 if digest !~ '^[a-f0-9]{64}$' or address<>lower(btrim(address)) then return 'invalid'; end if;
 if exists(select from plop_private.owner where email=address) then
  if checking then return 'owner'; end if;
  update plop_private.owner set requested_at=now()
   where email=address and (requested_at is null or requested_at<now()-interval '1 minute');
  if found then return 'owner'; end if;
  return 'recent';
 end if;
 if checking then
  update plop_private.challenges set attempts=attempts+1
   where email=address and sent>now()-interval '10 minutes' and attempts<5
   returning proof into hit;
  if hit is null or hit<>digest then return 'invalid'; end if;
  delete from plop_private.challenges where email=address;
  insert into plop_private.waitlist(email) values(address) on conflict do nothing;
  return 'confirmed';
 end if;
 perform pg_advisory_xact_lock(3294623);
 delete from plop_private.challenges where sent<now()-interval '10 minutes';
 if (select count(*) from plop_private.challenges where sent>now()-interval '1 minute')>=20 then return 'busy'; end if;
 insert into plop_private.challenges(email,proof) values(address,digest)
 on conflict(email) do update set proof=excluded.proof,sent=now(),attempts=0
 where challenges.sent<=now()-interval '1 minute';
 if found then return 'send'; end if;
 return 'recent';
end $$;
revoke all on function public.plop_challenge(text,text,boolean) from public,anon,authenticated;
grant execute on function public.plop_challenge(text,text,boolean) to service_role;
-- Existing published recordings remain available. Every subsequent publish
-- or replacement requires explicit consent from the uploader.
alter table public.plop_sounds add constraint plop_sound_rights
 check (not published or (rules->'rights') is not distinct from 'true'::jsonb) not valid;
