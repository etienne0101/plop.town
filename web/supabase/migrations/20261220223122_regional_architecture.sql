-- Only the design and its coverage travel. No account, save or town ID.
create table public.plop_styles (
 id uuid primary key default gen_random_uuid(),
 design jsonb not null check (
  octet_length(design::text) <= 131072 and
  jsonb_typeof(design->'parts') is not distinct from 'object' and
  jsonb_typeof(design->'name') is not distinct from 'string' and
  coalesce(jsonb_array_length(design #> '{areas,features}'),0) between 1 and 10
 ),
 state text not null default 'pending' check (state in ('pending','option','default')),
 official boolean not null default false,
 changed timestamptz not null default now(),
 check (official or state <> 'default')
);
alter table public.plop_styles enable row level security;
revoke all on public.plop_styles from public,anon,authenticated;
grant select,insert(design) on public.plop_styles to anon,authenticated;
grant insert(state,official),update(state),delete on public.plop_styles to authenticated;
create policy browse_styles on public.plop_styles for select to anon,authenticated
 using (state <> 'pending');
create policy suggest_style on public.plop_styles for insert to anon,authenticated
 with check (state='pending' and not official);
create policy curate_styles on public.plop_styles for all to authenticated
 using ((select plop_private.is_owner())) with check ((select plop_private.is_owner()));

-- Bound the anonymous inbox without granting contributors read access
-- to other proposals. Only the owner can bypass the queue.
create function plop_private.style_inbox() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 new.changed=clock_timestamp();
 if auth.uid() is not null and plop_private.is_owner() then return new; end if;
 if new.official or new.state<>'pending' then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(3294624);
 if (select count(*) from public.plop_styles where state='pending')>=100
    or (select count(*) from public.plop_styles where state='pending' and changed>now()-interval '1 minute')>=10
 then raise exception 'Style inbox busy'; end if;
 return new;
end $$;
revoke all on function plop_private.style_inbox() from public,anon,authenticated;
create trigger style_submission before insert or update on public.plop_styles
 for each row execute function plop_private.style_inbox();
