-- ════════════════════════════════════════════════════════════════════════════
-- Core tables — profiles and game_results, which sign-in, saving a result,
-- streaks, Home and the Archive all depend on. Run this first on a fresh
-- project: schema.sql and octagon.sql join profiles.
--
-- Until 2026-10-27 these lived only in the live DB. This file was rebuilt
-- that day from the live catalog (columns, defaults, constraints, indexes,
-- policies, grants; `supabase db dump` needs Docker) and includes what was
-- applied the same day: user_id NOT NULL, the CHECKs, the profile trigger,
-- the UPDATE policy on game_results dropped, and policies made TO
-- authenticated with auth.uid() wrapped in (select …). Before that the
-- policies were TO public and called auth.uid() directly.
--
-- Since 2026-11-17 the database creates each profile with its account
-- (handle_new_user, on auth.users), and players can only read their own:
-- before, the client inserted it (AuthProvider.jsx createProfile) under
-- insert/update policies, so a player could rename themselves after another
-- member in the standings.
--
-- From 2026-12-28 game_results.completed, score and swaps_used are NOT NULL,
-- as saveResult.js always sends them. On a database created before that:
--   alter table game_results
--     alter column completed  set not null,
--     alter column score      set not null,
--     alter column swaps_used set not null;
-- ════════════════════════════════════════════════════════════════════════════

-- ── profiles: one row per account ───────────────────────────────────────────
-- Created with the account from Google's metadata (handle_new_user, below);
-- no client writes it. Pool members see each other's display_name and
-- avatar_url through get_pool_members (octagon.sql), and the avatar goes
-- straight into an <img src>.
create table profiles (
  id           uuid primary key references auth.users on delete cascade,
  email        text,
  display_name text,           -- Google's full name, else the email
  avatar_url   text,
  created_at   timestamptz default timezone('utc', now()),
  constraint profiles_display_name_check check (char_length(display_name) <= 100),
  constraint profiles_email_check check (char_length(email) <= 320),
  -- Google's avatar host only: any other URL would let a member log the IP
  -- and timing of everyone who opens the standings.
  constraint profiles_avatar_url_check check (char_length(avatar_url) <= 1000
    and avatar_url ~ '^https://lh[0-9]+\.googleusercontent\.com/')
);

-- Cleans a row before the checks see it: an over-long name is cut, and an
-- avatar off Google's host is dropped (the UI shows the initial instead).
-- Rejecting the row would fail the sign-up that creates it.
create or replace function sanitize_profile() returns trigger
language plpgsql set search_path = public as $$
begin
  new.display_name := left(new.display_name, 100);
  if new.avatar_url !~ '^https://lh[0-9]+\.googleusercontent\.com/'
     or char_length(new.avatar_url) > 1000 then
    new.avatar_url := null;
  end if;
  return new;
end $$;
-- Triggers fire without EXECUTE, so nobody needs to call it.
revoke execute on function sanitize_profile() from public, anon, authenticated, service_role;
create or replace trigger profiles_sanitize
  before insert or update on profiles
  for each row execute function sanitize_profile();

-- Creates the profile with the account, from Google's metadata: the full
-- name, else the email; the avatar. It runs inside the sign-up transaction,
-- so no account exists without its profile (game_results references it). An
-- error here would block every sign-up, so nothing in it can fail on data:
-- profiles_sanitize cleans the row first, and an existing row is left alone.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, display_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''),
             nullif(new.raw_user_meta_data ->> 'name', ''),
             new.email),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'))
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function handle_new_user() from public, anon, authenticated, service_role;
create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ── game_results: one row per player, game and day ──────────────────────────
-- saveResult.js inserts a row only if it's absent (ON CONFLICT DO NOTHING),
-- so the day's first result stands; with no update policy below, nothing can
-- turn a win into a loss later. What score and swaps_used mean differs per
-- game (CLAUDE.md); the bounds only reject garbage. Mines and Scramble
-- scores are seconds, and Nums lets a player go over budget, so swaps_used
-- has no tight cap.
create table game_results (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles on delete cascade,
  game        text not null,
  puzzle_date date not null,
  completed   boolean not null default false,
  score       integer not null default 0,
  swaps_used  integer not null default 0,
  created_at  timestamptz default timezone('utc', now()),
  unique (user_id, game, puzzle_date),
  -- A new game's key goes here too (games.test.js checks this copy).
  constraint game_results_game_check check (game in
    ('scramble', 'weave', 'words', 'link', 'mines', 'nums', 'faceoff', 'gridiron', 'knockout')),
  constraint game_results_score_check check (score between 0 and 1000000),
  constraint game_results_swaps_used_check check (swaps_used between 0 and 100000),
  -- Launch day to tomorrow (UTC+14 is a day ahead of the server's UTC). A row
  -- that passes once always passes, so a restore re-validates cleanly.
  constraint game_results_puzzle_date_check check
    (puzzle_date between date '2026-05-16' and current_date + 1)
);

-- ── RLS: own rows only ──────────────────────────────────────────────────────
-- auth.uid() is wrapped in (select …) so Postgres evaluates it once per
-- statement instead of once per row.
alter table profiles     enable row level security;
alter table game_results enable row level security;

create policy "Users can view own profile" on profiles for select to authenticated
  using ((select auth.uid()) = id);
-- No insert, update or delete policy: handle_new_user writes profiles, so no
-- player can take another member's name in the standings.

create policy "Users can view own results" on game_results for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can insert own results" on game_results for insert to authenticated
  with check ((select auth.uid()) = user_id);
-- No update or delete policy: a saved result is final. Deleting an account
-- still removes its rows, through the foreign-key cascades.

-- Supabase's default table grants; the policies above are what limit them.
grant all on table profiles, game_results to anon, authenticated, service_role;
