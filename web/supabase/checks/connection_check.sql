create table public.todos(title text not null);
alter table public.todos enable row level security;
revoke all on public.todos from anon,authenticated,public;
grant select on public.todos to anon,authenticated;
create policy read_connection_check on public.todos for select to anon,authenticated using(true);
insert into public.todos(title) values ('Plop Town connection check');
