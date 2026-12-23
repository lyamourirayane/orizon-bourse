-- Orizon Bourse : schéma complet. Rejouable sans risque.
--
-- Principe : le navigateur n'écrit JAMAIS un portefeuille, une ligue, un cours ou une actualité. Toutes ces écritures
-- passent par les routes /api du site, qui vérifient la session de l'utilisateur, relisent le cours et l'heure côté
-- serveur, appliquent les règles de lib/trading/engine.ts, puis écrivent avec la clé service_role.
-- La seule table que le navigateur lit et écrit est `user_state` (favoris, scores de quiz), limitée à sa propre ligne.

create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 40),
  role         text not null default 'member' check (role in ('member', 'admin')),
  created_at   timestamptz not null default now()
);

create table if not exists public.leagues (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(name) between 3 and 60),
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  start_capital numeric not null check (start_capital between 1000 and 100000000),
  created_by    uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  check (ends_at > starts_at)
);

-- Un portefeuille = un document `state` (voir WalletState) protégé par un numéro de version : deux écritures
-- concurrentes ne peuvent pas s'écraser, la seconde est rejouée sur l'état à jour.
create table if not exists public.portfolios (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  league_id     uuid references public.leagues (id) on delete cascade,
  start_capital numeric not null,
  state         jsonb not null,
  version       integer not null default 1,
  pending       integer generated always as (jsonb_array_length(state -> 'orders')) stored,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
-- NULL étant distinct de NULL, il faut deux index : un seul portefeuille principal, un seul par ligue.
create unique index if not exists portfolios_main_idx on public.portfolios (user_id) where league_id is null;
create unique index if not exists portfolios_league_idx on public.portfolios (user_id, league_id) where league_id is not null;
create index if not exists portfolios_by_league_idx on public.portfolios (league_id);
create index if not exists portfolios_pending_idx on public.portfolios (id) where pending > 0;

create table if not exists public.user_state (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  favourites text[] not null default '{}' check (cardinality(favourites) <= 100),
  scores     jsonb not null default '{}' check (jsonb_typeof(scores) = 'object' and pg_column_size(scores) < 8192),
  updated_at timestamptz not null default now()
);

create table if not exists public.quotes_daily (
  code   text not null,
  date   date not null,
  close  numeric not null check (close > 0),
  change numeric,
  primary key (code, date)
);
create index if not exists quotes_daily_date_idx on public.quotes_daily (date desc);

create table if not exists public.news_items (
  id           text primary key,
  source       text not null,
  url          text not null,
  title        text not null,
  excerpt      text not null default '',
  published_at timestamptz,
  keywords     text[] not null default '{}',
  translations jsonb not null default '{}',
  created_at   timestamptz not null default now()
);
create index if not exists news_items_date_idx on public.news_items (published_at desc nulls last);

create table if not exists public.news_insights (
  item_id    text primary key references public.news_items (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 4000),
  lang       text not null check (lang in ('fr', 'en', 'ar')),
  author     uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

-- Supabase accorde tout par défaut à anon et authenticated, TRUNCATE compris, que la RLS ne couvre pas :
-- on retire tout, puis on rend le strict nécessaire.
do $$
declare tbl text;
begin
  foreach tbl in array array['profiles', 'leagues', 'portfolios', 'user_state', 'quotes_daily', 'news_items', 'news_insights'] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('revoke all on public.%I from public, anon, authenticated', tbl);
    execute format('grant all on public.%I to service_role', tbl);
  end loop;
end $$;

grant select, insert, update on public.user_state to authenticated;
drop policy if exists "own state read" on public.user_state;
create policy "own state read" on public.user_state for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own state insert" on public.user_state;
create policy "own state insert" on public.user_state for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "own state update" on public.user_state;
create policy "own state update" on public.user_state for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Profil créé avec le compte. Le nom vient du formulaire : il est nettoyé et borné ici, pas seulement à l'écran.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare wanted text := btrim(regexp_replace(coalesce(new.raw_user_meta_data ->> 'display_name', ''), '[[:cntrl:][:space:]]+', ' ', 'g'));
begin
  if char_length(wanted) < 2 then
    wanted := 'Membre ' || upper(substr(replace(new.id::text, '-', ''), 1, 6));
  end if;
  insert into public.profiles (id, display_name) values (new.id, left(wanted, 40)) on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
