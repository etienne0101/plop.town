-- Use one policy per command and role. Anonymous readers never call
-- the private owner check, which requires an authenticated session.
alter policy browse_styles on public.plop_styles to anon;
alter policy suggest_style on public.plop_styles to anon;
drop policy curate_styles on public.plop_styles;

create policy member_browse_styles on public.plop_styles for select to authenticated
 using (state <> 'pending' or (select plop_private.is_owner()));
create policy member_suggest_style on public.plop_styles for insert to authenticated
 with check ((state='pending' and not official) or (select plop_private.is_owner()));
create policy moderate_styles on public.plop_styles for update to authenticated
 using ((select plop_private.is_owner())) with check ((select plop_private.is_owner()));
create policy remove_styles on public.plop_styles for delete to authenticated
 using ((select plop_private.is_owner()));
