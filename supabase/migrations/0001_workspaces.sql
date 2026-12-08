-- audiovibe studio: kullanıcının projeleri ve çalışmaları.
-- Supabase → SQL Editor'e yapıştırıp "Run" ile bir kez çalıştırılır.

create table if not exists public.workspaces (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('project', 'work')),
  name text not null check (char_length(name) <= 200),
  notes text not null default '' check (char_length(notes) <= 20000),
  data jsonb not null default '{}'::jsonb,
  format_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists workspaces_user_updated on public.workspaces (user_id, updated_at desc);

alter table public.workspaces enable row level security;

-- Herkes yalnızca kendi satırlarını görür ve değiştirir.
drop policy if exists "own rows: select" on public.workspaces;
drop policy if exists "own rows: insert" on public.workspaces;
drop policy if exists "own rows: update" on public.workspaces;
drop policy if exists "own rows: delete" on public.workspaces;
create policy "own rows: select" on public.workspaces for select to authenticated using ((select auth.uid()) = user_id);
create policy "own rows: insert" on public.workspaces for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own rows: update" on public.workspaces for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows: delete" on public.workspaces for delete to authenticated using ((select auth.uid()) = user_id);

-- (0002'de de var) Girişli kullanıcıya tabloyu kullanma izni; satırları RLS süzer.
grant select, insert, update, delete on table public.workspaces to authenticated;
revoke all on table public.workspaces from anon;
