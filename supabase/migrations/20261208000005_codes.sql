-- QR codes (Phase 2).
-- qr_codes   = a printed card. Owned by the organizer, so it survives deleting a game and can be reused.
-- game_codes = that card's assignment in one game: reward, quota, enabled. Redemptions (Phase 3) hang off this.
-- game_code_notes = organizer-only private notes, kept apart so no player query can reach them.

create table public.qr_codes (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references auth.users (id) on delete cascade,
  token text not null unique,         -- random secret encoded in the QR; reveals nothing about the reward
  short_code text not null,           -- printed label for humans
  created_at timestamptz not null default now(),
  unique (organizer_id, short_code)
);

create table public.game_codes (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games (id) on delete cascade,
  qr_code_id uuid not null references public.qr_codes (id) on delete cascade,
  species_id integer references public.species (id),
  item_id text references public.items (id),
  max_redemptions integer check (max_redemptions is null or max_redemptions > 0), -- null = unlimited
  redemption_count integer not null default 0 check (redemption_count >= 0),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  unique (game_id, qr_code_id),
  check ((species_id is null) <> (item_id is null))
);
create index game_codes_game_idx on public.game_codes (game_id);

create table public.game_code_notes (
  game_code_id uuid primary key references public.game_codes (id) on delete cascade,
  note text not null check (char_length(note) <= 300),
  updated_at timestamptz not null default now()
);

alter table public.qr_codes enable row level security;
alter table public.game_codes enable row level security;
alter table public.game_code_notes enable row level security;

create policy "organizer reads own cards" on public.qr_codes
  for select to authenticated using (organizer_id = auth.uid());
create policy "organizer reads game codes" on public.game_codes
  for select to authenticated using (public.is_organizer(game_id));
create policy "organizer reads notes" on public.game_code_notes
  for select to authenticated using (
    exists (select 1 from public.game_codes c where c.id = game_code_id and public.is_organizer(c.game_id)));

-- ---------------------------------------------------------------- helpers

create function public.new_qr_token() returns text
language sql volatile as $$
  select replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')
$$;

create function public.new_short_code(p_organizer uuid) returns text
language plpgsql volatile as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := '';
    for i in 1..5 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.qr_codes where organizer_id = p_organizer and short_code = code);
  end loop;
  return code;
end $$;

-- Locks a game code and checks the caller organizes its game.
create function public.lock_own_game_code(p_game_code uuid) returns public.game_codes
language plpgsql security definer set search_path = '' as $$
declare c public.game_codes;
begin
  select * into c from public.game_codes where id = p_game_code for update;
  if not found or not public.is_organizer(c.game_id) then
    raise exception 'code_not_found' using errcode = 'P0002';
  end if;
  return c;
end $$;

-- ---------------------------------------------------------------- organizer actions

-- Bulk or single creation. p_batch: [{"species_id":25,"count":3,"max_redemptions":5}, {"item_id":"rare_candy","count":2}]
-- count may be 0; max_redemptions null or absent = unlimited. Returns the number of codes created.
create function public.generate_codes(p_game uuid, p_batch jsonb, p_skip_existing boolean default false) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  g public.games;
  entry jsonb;
  n integer;
  v_species integer;
  v_item text;
  v_max integer;
  v_qr uuid;
  total integer := 0;
begin
  g := public.lock_own_game(p_game);
  if g.status = 'ended' then raise exception 'game_ended' using errcode = '55000'; end if;
  if jsonb_typeof(p_batch) <> 'array' then raise exception 'invalid_argument' using errcode = '22023'; end if;

  for entry in select * from jsonb_array_elements(p_batch) loop
    n := coalesce((entry ->> 'count')::integer, 0);
    v_species := (entry ->> 'species_id')::integer;
    v_item := entry ->> 'item_id';
    v_max := (entry ->> 'max_redemptions')::integer;
    if n < 0 or n > 200 or (v_species is null) = (v_item is null) or (v_max is not null and v_max < 1) then
      raise exception 'invalid_argument' using errcode = '22023';
    end if;
    -- Bulk setup can leave rewards that already have codes untouched.
    if p_skip_existing and exists (select 1 from public.game_codes c where c.game_id = p_game
        and c.species_id is not distinct from v_species and c.item_id is not distinct from v_item) then
      n := 0;
    end if;
    for i in 1..n loop
      insert into public.qr_codes (organizer_id, token, short_code)
      values (g.organizer_id, public.new_qr_token(), public.new_short_code(g.organizer_id))
      returning id into v_qr;
      insert into public.game_codes (game_id, qr_code_id, species_id, item_id, max_redemptions)
      values (p_game, v_qr, v_species, v_item, v_max);
    end loop;
    total := total + n;
  end loop;
  if total > 2000 then raise exception 'too_many_codes' using errcode = '22023'; end if;
  return total;
end $$;

-- Change limit and/or enabled state, also during play. Lowering the limit below current use
-- simply blocks further scans (redeem checks count < limit); existing captures stay valid.
create function public.update_game_code(
  p_game_code uuid, p_max_redemptions integer, p_unlimited boolean, p_enabled boolean
) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.game_codes; g public.games;
begin
  c := public.lock_own_game_code(p_game_code);
  g := public.lock_own_game(c.game_id);
  if g.status = 'ended' then raise exception 'game_ended' using errcode = '55000'; end if;
  if not p_unlimited and (p_max_redemptions is null or p_max_redemptions < 1) then
    raise exception 'invalid_argument' using errcode = '22023';
  end if;
  update public.game_codes
     set max_redemptions = case when p_unlimited then null else p_max_redemptions end,
         enabled = coalesce(p_enabled, enabled)
   where id = p_game_code;
end $$;

-- Remove a code from this game. Only while nobody has redeemed it, so history is never lost.
create function public.delete_game_code(p_game_code uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.game_codes;
begin
  c := public.lock_own_game_code(p_game_code);
  if c.redemption_count > 0 then raise exception 'code_in_use' using errcode = '55000'; end if;
  delete from public.game_codes where id = p_game_code;
end $$;

create function public.set_code_note(p_game_code uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.lock_own_game_code(p_game_code);
  if p_note is null or btrim(p_note) = '' then
    delete from public.game_code_notes where game_code_id = p_game_code;
  else
    insert into public.game_code_notes (game_code_id, note) values (p_game_code, btrim(p_note))
    on conflict (game_code_id) do update set note = excluded.note, updated_at = now();
  end if;
end $$;

-- Organizer scan: read-only lookup. Never redeems, never changes quota or progress.
-- Works before, during and after the game, for disabled or exhausted codes.
create function public.organizer_lookup(p_game uuid, p_token text)
returns table (
  qr_code_id uuid, short_code text, game_code_id uuid, species_id integer, item_id text,
  max_redemptions integer, redemption_count integer, enabled boolean, note text
)
language plpgsql stable security definer set search_path = '' as $$
declare q public.qr_codes;
begin
  if not public.is_organizer(p_game) then raise exception 'game_not_found' using errcode = 'P0002'; end if;
  select * into q from public.qr_codes
   where token = public.parse_qr_token(p_token) and organizer_id = auth.uid();
  if not found then raise exception 'code_not_found' using errcode = 'P0002'; end if;
  return query
    select q.id, q.short_code, c.id, c.species_id, c.item_id, c.max_redemptions, c.redemption_count, c.enabled, n.note
      from (select 1) one
      left join public.game_codes c on c.qr_code_id = q.id and c.game_id = p_game
      left join public.game_code_notes n on n.game_code_id = c.id;
end $$;

-- QR payload is "PTH1:<token>"; accept the bare token too.
create function public.parse_qr_token(p_raw text) returns text
language sql immutable as $$
  select case when p_raw like 'PTH1:%' then substr(p_raw, 6) else btrim(p_raw) end
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'generate_codes(uuid, jsonb, boolean)', 'update_game_code(uuid, integer, boolean, boolean)',
    'delete_game_code(uuid)', 'set_code_note(uuid, text)', 'organizer_lookup(uuid, text)']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array['lock_own_game_code(uuid)', 'new_qr_token()', 'new_short_code(uuid)']
  loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
end $$;
