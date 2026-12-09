-- Christmas Wish Tree: paste this whole file into the Supabase SQL Editor and click Run once.
-- It is safe to run again: it won't fail and won't delete existing wishes.

create extension if not exists pgcrypto with schema extensions;

-- 1. The wishes table
create table if not exists public.wishes (
  id uuid primary key default gen_random_uuid(),
  text text not null check (char_length(btrim(text)) between 1 and 80),
  name text not null default 'Anonymous' check (char_length(btrim(name)) between 1 and 16),
  color text not null default 'red' check (color in ('red', 'green', 'gold', 'snow')),
  token_hash text check (token_hash ~ '^[0-9a-f]{64}$'),  -- token that lets the author delete their own card (only its hash is stored)
  created_at timestamptz not null default now()
);
create index if not exists wishes_created_at_idx on public.wishes (created_at desc);

-- 2. Permissions: anyone can read and add wishes; nobody can edit or delete someone else's card
alter table public.wishes enable row level security;
grant select, insert on public.wishes to anon, authenticated;

drop policy if exists "anyone can read wishes" on public.wishes;
create policy "anyone can read wishes" on public.wishes
  for select to anon, authenticated using (true);

drop policy if exists "anyone can add a wish" on public.wishes;
create policy "anyone can add a wish" on public.wishes
  for insert to anon, authenticated with check (true);

-- 3. Abuse limits: the server sets the time; at most 20 cards a minute site-wide and 3000 on the tree
create or replace function public.wishes_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  new.text := btrim(new.text);
  new.name := btrim(new.name);
  if (select count(*) from public.wishes where created_at > now() - interval '1 minute') >= 20 then
    raise exception 'too_many_wishes';
  end if;
  if (select count(*) from public.wishes) >= 3000 then
    raise exception 'tree_full';
  end if;
  return new;
end $$;
drop trigger if exists wishes_guard on public.wishes;
create trigger wishes_guard before insert on public.wishes
  for each row execute function public.wishes_guard();

-- 4. Authors delete their own card with the token their browser saved when they wrote it
create or replace function public.delete_wish(p_id uuid, p_token text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  delete from public.wishes
   where id = p_id and token_hash is not null
     and token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function public.delete_wish(uuid, text) from public;
grant execute on function public.delete_wish(uuid, text) to anon, authenticated;

-- 5. Realtime: a new card shows up at once for everyone with the page open
do $$ begin
  alter publication supabase_realtime add table public.wishes;
exception when duplicate_object then null;
end $$;

-- To remove an unwanted card yourself: Table Editor → wishes → tick the row → Delete.
