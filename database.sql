-- Run once in Supabase > SQL Editor, after replacing the two Discord user IDs.
create table public.members(discord_id text primary key);
alter table public.members enable row level security; -- no policies: the app cannot read or change it
insert into public.members values ('YOUR_DISCORD_ID'),('FRIEND_DISCORD_ID');

create function public.is_allowed() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.identities i join public.members m on m.discord_id=i.provider_id
  where i.user_id=auth.uid() and i.provider='discord') $$;

create table public.items(
 scope text not null, collection text not null, id bigint not null,
 data jsonb not null, deleted boolean not null default false,
 primary key(scope,collection,id), check (pg_column_size(data)<50000));
alter table public.items enable row level security;
revoke all on public.items from anon;
-- Members only, and private rows only for their owner. No hard deletes.
create policy read on public.items for select to authenticated using
 (public.is_allowed() and scope in('shared',auth.uid()::text));
create policy add on public.items for insert to authenticated with check
 (public.is_allowed() and scope in('shared',auth.uid()::text));
create policy change on public.items for update to authenticated using
 (public.is_allowed() and scope in('shared',auth.uid()::text))
 with check (scope in('shared',auth.uid()::text));
-- Explicit permissions (the rules above still apply).
grant select, insert, update on public.items to authenticated;
revoke execute on function public.is_allowed() from public, anon;
grant execute on function public.is_allowed() to authenticated;
