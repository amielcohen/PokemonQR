-- Game rooms: lifecycle, admission and membership (Phase 1).
-- All writes go through the functions below; clients only read.

create type public.game_status as enum ('draft', 'waiting', 'active', 'ended');
create type public.admission_mode as enum ('open', 'approval');
create type public.end_mode as enum ('countdown', 'fixed', 'unlimited');
create type public.member_status as enum ('pending', 'approved', 'rejected', 'removed');

create table public.games (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  description text check (description is null or char_length(description) <= 500),
  status public.game_status not null default 'draft',
  admission public.admission_mode not null default 'open',
  admissions_closed boolean not null default false,
  end_mode public.end_mode not null default 'unlimited',
  duration_minutes integer check (duration_minutes is null or duration_minutes between 1 and 10080),
  max_players integer check (max_players is null or max_players between 1 and 500),
  join_code text not null unique,
  starts_at timestamptz,
  ends_at timestamptz,          -- the single deadline for every end mode; null = no automatic end
  ended_at timestamptz,
  copied_from uuid references public.games (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_mode <> 'countdown' or duration_minutes is not null),
  check (end_mode <> 'unlimited' or ends_at is null)
);
create index games_organizer_idx on public.games (organizer_id);

create table public.game_members (
  game_id uuid not null references public.games (id) on delete cascade,
  -- references profiles (not auth.users) so the API can embed display names
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  status public.member_status not null,
  score integer not null default 0 check (score >= 0),
  species_count integer not null default 0 check (species_count between 0 and 151),
  score_reached_at timestamptz,   -- leaderboard tie-break: earlier wins
  joined_at timestamptz not null default now(),
  decided_at timestamptz,
  primary key (game_id, user_id)
);
create index game_members_user_idx on public.game_members (user_id);

-- ---------------------------------------------------------------- helpers

create function public.server_now() returns timestamptz
language sql stable as $$ select now() $$;

-- Ended if marked ended, or active past its deadline (no job needed to flip it).
create function public.effective_status(g public.games) returns public.game_status
language sql stable as $$
  select case
    when g.status = 'active' and g.ends_at is not null and g.ends_at <= now() then 'ended'::public.game_status
    else g.status end
$$;

create function public.is_organizer(p_game uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.games where id = p_game and organizer_id = auth.uid())
$$;

create function public.is_approved_member(p_game uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.game_members
                 where game_id = p_game and user_id = auth.uid() and status = 'approved')
$$;

create function public.require_user() returns uuid
language plpgsql stable as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return auth.uid();
end $$;

-- Locks the game row and checks the caller organizes it.
create function public.lock_own_game(p_game uuid) returns public.games
language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  select * into g from public.games where id = p_game for update;
  if not found or g.organizer_id is distinct from auth.uid() then
    raise exception 'game_not_found' using errcode = 'P0002';
  end if;
  -- Close out a game whose deadline passed, so callers see the true state.
  if public.effective_status(g) = 'ended' and g.status <> 'ended' then
    update public.games set status = 'ended', ended_at = g.ends_at, updated_at = now()
     where id = p_game returning * into g;
  end if;
  return g;
end $$;

create function public.new_join_code() returns text
language plpgsql volatile as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- no 0/O, 1/I
  code text;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.games where join_code = code);
  end loop;
  return code;
end $$;

-- ---------------------------------------------------------------- organizer actions

create function public.create_game(
  p_name text,
  p_admission public.admission_mode default 'open',
  p_end_mode public.end_mode default 'unlimited',
  p_duration_minutes integer default null,
  p_ends_at timestamptz default null,
  p_description text default null,
  p_max_players integer default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform public.require_user();
  if p_end_mode = 'fixed' and (p_ends_at is null or p_ends_at <= now()) then
    raise exception 'invalid_end_time' using errcode = '22023';
  end if;
  insert into public.games (organizer_id, name, description, admission, end_mode,
                            duration_minutes, ends_at, max_players, join_code)
  values (auth.uid(), btrim(p_name), nullif(btrim(p_description), ''), p_admission, p_end_mode,
          case when p_end_mode = 'countdown' then p_duration_minutes end,
          case when p_end_mode = 'fixed' then p_ends_at end,
          p_max_players, public.new_join_code())
  returning id into v_id;
  return v_id;
end $$;

-- Settings editable before the game starts.
create function public.update_game(
  p_game uuid,
  p_name text,
  p_admission public.admission_mode,
  p_end_mode public.end_mode,
  p_duration_minutes integer default null,
  p_ends_at timestamptz default null,
  p_description text default null,
  p_max_players integer default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  g := public.lock_own_game(p_game);
  if g.status not in ('draft', 'waiting') then
    raise exception 'game_already_started' using errcode = '55000';
  end if;
  if p_end_mode = 'fixed' and (p_ends_at is null or p_ends_at <= now()) then
    raise exception 'invalid_end_time' using errcode = '22023';
  end if;
  update public.games set
    name = btrim(p_name),
    description = nullif(btrim(p_description), ''),
    admission = p_admission,
    end_mode = p_end_mode,
    duration_minutes = case when p_end_mode = 'countdown' then p_duration_minutes end,
    ends_at = case when p_end_mode = 'fixed' then p_ends_at end,
    max_players = p_max_players,
    updated_at = now()
  where id = p_game;
end $$;

create function public.open_game(p_game uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  g := public.lock_own_game(p_game);
  if g.status <> 'draft' then raise exception 'invalid_status' using errcode = '55000'; end if;
  update public.games set status = 'waiting', updated_at = now() where id = p_game;
end $$;

create function public.start_game(p_game uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  g := public.lock_own_game(p_game);
  if g.status not in ('draft', 'waiting') then raise exception 'invalid_status' using errcode = '55000'; end if;
  if g.end_mode = 'fixed' and g.ends_at <= now() then
    raise exception 'invalid_end_time' using errcode = '22023';
  end if;
  update public.games set
    status = 'active',
    starts_at = now(),
    ends_at = case when end_mode = 'countdown' then now() + make_interval(mins => duration_minutes) else ends_at end,
    updated_at = now()
  where id = p_game;
end $$;

create function public.end_game(p_game uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  g := public.lock_own_game(p_game);
  if g.status = 'ended' then return; end if;
  update public.games set status = 'ended', ended_at = now(), updated_at = now() where id = p_game;
end $$;

-- Countdown: add time while active.
create function public.add_time(p_game uuid, p_minutes integer) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  g := public.lock_own_game(p_game);
  if g.status <> 'active' then raise exception 'game_not_active' using errcode = '55000'; end if;
  if g.end_mode <> 'countdown' or p_minutes is null or p_minutes not between 1 and 1440 then
    raise exception 'invalid_argument' using errcode = '22023';
  end if;
  update public.games set ends_at = ends_at + make_interval(mins => p_minutes), updated_at = now()
   where id = p_game returning ends_at into g.ends_at;
  return g.ends_at;
end $$;

-- Fixed end time: edit while active (must stay in the future).
create function public.set_end_time(p_game uuid, p_ends_at timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  g := public.lock_own_game(p_game);
  if g.status <> 'active' then raise exception 'game_not_active' using errcode = '55000'; end if;
  if g.end_mode <> 'fixed' or p_ends_at is null or p_ends_at <= now() then
    raise exception 'invalid_end_time' using errcode = '22023';
  end if;
  update public.games set ends_at = p_ends_at, updated_at = now() where id = p_game;
end $$;

create function public.set_admissions_closed(p_game uuid, p_closed boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.lock_own_game(p_game);
  update public.games set admissions_closed = p_closed, updated_at = now() where id = p_game;
end $$;

create function public.decide_admission(p_game uuid, p_user uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  g := public.lock_own_game(p_game);
  if g.status = 'ended' then raise exception 'game_ended' using errcode = '55000'; end if;
  update public.game_members
     set status = case when p_approve then 'approved' else 'rejected' end::public.member_status,
         decided_at = now()
   where game_id = p_game and user_id = p_user and status = 'pending';
  if not found then raise exception 'request_not_found' using errcode = 'P0002'; end if;
end $$;

-- Removed players keep their history; they can no longer act or rejoin.
create function public.remove_member(p_game uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.lock_own_game(p_game);
  update public.game_members set status = 'removed', decided_at = now()
   where game_id = p_game and user_id = p_user and status in ('pending', 'approved');
  if not found then raise exception 'member_not_found' using errcode = 'P0002'; end if;
end $$;

-- ---------------------------------------------------------------- player actions

-- Returns the game id and the resulting membership status.
create function public.join_game(p_join_code text)
returns table (game_id uuid, status public.member_status)
language plpgsql security definer set search_path = '' as $$
declare
  g public.games;
  v_uid uuid := public.require_user();
  v_existing public.member_status;
  v_count integer;
  v_status public.member_status;
begin
  select * into g from public.games where join_code = upper(btrim(p_join_code)) for update;
  if not found then raise exception 'invalid_join_code' using errcode = 'P0002'; end if;
  if g.organizer_id = v_uid then raise exception 'organizer_cannot_play' using errcode = '42501'; end if;

  select m.status into v_existing from public.game_members m where m.game_id = g.id and m.user_id = v_uid;
  if v_existing in ('approved', 'pending') then
    return query select g.id, v_existing; return;
  end if;
  if v_existing in ('rejected', 'removed') then raise exception 'not_allowed' using errcode = '42501'; end if;

  if g.status = 'draft' then raise exception 'game_not_open' using errcode = '55000'; end if;
  if public.effective_status(g) = 'ended' then raise exception 'game_ended' using errcode = '55000'; end if;
  if g.admissions_closed then raise exception 'admissions_closed' using errcode = '55000'; end if;
  if g.max_players is not null then
    select count(*) into v_count from public.game_members m
     where m.game_id = g.id and m.status in ('approved', 'pending');
    if v_count >= g.max_players then raise exception 'game_full' using errcode = '55000'; end if;
  end if;

  insert into public.profiles (user_id) values (v_uid) on conflict do nothing;
  v_status := case when g.admission = 'open' then 'approved' else 'pending' end;
  insert into public.game_members (game_id, user_id, status, decided_at)
  values (g.id, v_uid, v_status, case when v_status = 'approved' then now() end);
  return query select g.id, v_status;
end $$;

-- ---------------------------------------------------------------- read access

alter table public.games enable row level security;
alter table public.game_members enable row level security;

create policy "organizer reads own games" on public.games
  for select to authenticated using (organizer_id = auth.uid());
create policy "members read their games" on public.games
  for select to authenticated using (
    exists (select 1 from public.game_members m
            where m.game_id = games.id and m.user_id = auth.uid() and m.status in ('pending', 'approved')));

create policy "read own membership" on public.game_members
  for select to authenticated using (user_id = auth.uid());
create policy "organizer reads members" on public.game_members
  for select to authenticated using (public.is_organizer(game_id));
-- Approved players see approved co-players (leaderboard). Inventories live elsewhere.
create policy "players read co-players" on public.game_members
  for select to authenticated using (status = 'approved' and public.is_approved_member(game_id));

-- Display names of people who share a game with the caller.
create policy "read co-player profiles" on public.profiles
  for select to authenticated using (
    exists (select 1 from public.game_members a
            join public.game_members b on b.game_id = a.game_id
            where a.user_id = auth.uid() and b.user_id = profiles.user_id)
    or exists (select 1 from public.games g join public.game_members m on m.game_id = g.id
               where g.organizer_id = auth.uid() and m.user_id = profiles.user_id));

-- ---------------------------------------------------------------- grants

do $$
declare f text;
begin
  foreach f in array array[
    'server_now()', 'create_game(text, public.admission_mode, public.end_mode, integer, timestamptz, text, integer)',
    'update_game(uuid, text, public.admission_mode, public.end_mode, integer, timestamptz, text, integer)',
    'open_game(uuid)', 'start_game(uuid)', 'end_game(uuid)', 'add_time(uuid, integer)',
    'set_end_time(uuid, timestamptz)', 'set_admissions_closed(uuid, boolean)',
    'decide_admission(uuid, uuid, boolean)', 'remove_member(uuid, uuid)', 'join_game(text)']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array['lock_own_game(uuid)', 'new_join_code()']
  loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
end $$;

-- Live updates: game row changes (deadline, status) and membership changes.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.games, public.game_members;
  end if;
end $$;
