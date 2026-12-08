\set ON_ERROR_STOP on
insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000b1'), ('00000000-0000-0000-0000-0000000000b2');

create function pg_temp.act_as(u text) returns void language sql as
  $$ select set_config('request.jwt.claim.sub', u, false) $$;
create function pg_temp.expect_error(stmt text, code text) returns void language plpgsql as $$
begin
  execute stmt;
  raise exception 'expected % from: %', code, stmt;
exception when others then
  if sqlerrm <> code then raise exception 'expected %, got % from: %', code, sqlerrm, stmt; end if;
end $$;

set role authenticated;
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b1');
select public.create_game('Codes test') as gid \gset

-- Bulk: 3 Pikachu (limit 2), 0 Mew, 2 Rare Candy unlimited.
select public.generate_codes(:'gid',
  '[{"species_id":25,"count":3,"max_redemptions":2},{"species_id":151,"count":0},{"item_id":"rare_candy","count":2}]') as n \gset
do $$ begin
  assert (select count(*) from public.game_codes) = 5, 'five codes created';
  assert (select count(*) from public.game_codes where species_id = 25 and max_redemptions = 2) = 3, 'pikachu limit 2';
  assert (select count(*) from public.game_codes where item_id = 'rare_candy' and max_redemptions is null) = 2, 'candy unlimited';
  assert (select count(distinct token) from public.qr_codes) = 5, 'unique tokens';
  assert (select min(length(token)) from public.qr_codes) = 64, 'long random tokens';
end $$;

select c.id as cid, q.token as token from public.game_codes c join public.qr_codes q on q.id = c.qr_code_id
 where c.species_id = 25 limit 1 \gset

select public.set_code_note(:'cid', 'Under the slide');
select public.update_game_code(:'cid', 1, false, false);

-- Organizer scan returns the assignment and note and changes nothing.
select * from public.organizer_lookup(:'gid', 'PTH1:' || :'token') \gset look_
do $$ begin
  assert (select redemption_count from public.game_codes where species_id = 25 and not enabled) = 0, 'lookup did not redeem';
end $$;
select :'look_note' = 'Under the slide' and :'look_species_id' = '25' and :'look_enabled' = 'f' as ok \gset
\if :ok
\else
  \echo 'FAIL: organizer lookup returned wrong data'
  select 1/0;
\endif

-- A different user (a player) sees no codes, no notes, cannot look up or edit.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b2');
do $$ begin
  assert (select count(*) from public.game_codes) = 0, 'player cannot read codes';
  assert (select count(*) from public.game_code_notes) = 0, 'player cannot read notes';
  assert (select count(*) from public.qr_codes) = 0, 'player cannot read tokens';
end $$;
select pg_temp.expect_error(format('select * from public.organizer_lookup(%L, %L)', :'gid', :'token'), 'game_not_found');
select pg_temp.expect_error(format('select public.set_code_note(%L, %L)', :'cid', 'x'), 'code_not_found');
select pg_temp.expect_error(format('select public.generate_codes(%L, %L)', :'gid', '[{"species_id":1,"count":1}]'), 'game_not_found');

-- Invalid batches are refused as a whole.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b1');
select pg_temp.expect_error(format('select public.generate_codes(%L, %L)', :'gid', '[{"species_id":1,"item_id":"rare_candy","count":1}]'), 'invalid_argument');
select pg_temp.expect_error(format('select public.generate_codes(%L, %L)', :'gid', '[{"species_id":1,"count":1,"max_redemptions":0}]'), 'invalid_argument');

-- Bulk with skip_existing leaves rewards that already have codes alone.
select public.generate_codes(:'gid', '[{"species_id":25,"count":2},{"species_id":1,"count":1}]', true) as added \gset
select :'added' = '1' as ok2 \gset
\if :ok2
\else
  \echo 'FAIL: skip_existing should only add Bulbasaur'
  select 1/0;
\endif
select c.id as cid2 from public.game_codes c where c.species_id = 1 limit 1 \gset
select public.delete_game_code(:'cid2');

-- Unused codes can be removed.
select public.delete_game_code(:'cid');
do $$ begin assert (select count(*) from public.game_codes) = 4, 'code removed'; end $$;
reset role;
\echo 'codes tests passed'
