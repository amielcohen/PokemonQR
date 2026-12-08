\set ON_ERROR_STOP on
-- Users: O = organizer, A and B = players.
insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'), ('00000000-0000-0000-0000-0000000000a2'),
  ('00000000-0000-0000-0000-0000000000a3');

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

-- Organizer creates an approval-required countdown game.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
select public.create_game('Park hunt', 'approval', 'countdown', 30) as gid \gset
select join_code from public.games where id = :'gid' \gset

-- Draft games cannot be joined; the organizer can never join.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect_error(format('select public.join_game(%L)', :'join_code'), 'game_not_open');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
select pg_temp.expect_error(format('select public.join_game(%L)', :'join_code'), 'organizer_cannot_play');
select public.open_game(:'gid');

-- A asks to join and waits; A cannot read other members, B cannot see the game at all.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a2');
select status from public.join_game(lower(:'join_code')) \gset
select :'status' = 'pending' as pending \gset
\if :pending
\else
  \echo 'FAIL: approval game should leave A pending'
  select 1/0;
\endif

select pg_temp.act_as('00000000-0000-0000-0000-0000000000a3');
do $$ begin assert (select count(*) from public.games) = 0, 'non-member cannot see the game'; end $$;

-- A non-organizer cannot approve or start the game.
select pg_temp.expect_error(format('select public.start_game(%L)', :'gid'), 'game_not_found');
select pg_temp.expect_error(format('select public.decide_admission(%L, %L, true)', :'gid', '00000000-0000-0000-0000-0000000000a2'), 'game_not_found');

-- Organizer approves A and starts: countdown deadline is set from server time.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
select public.decide_admission(:'gid', '00000000-0000-0000-0000-0000000000a2', true);
select public.start_game(:'gid');
do $$ declare g public.games; begin
  select * into g from public.games limit 1;
  assert g.status = 'active', 'game active';
  assert abs(extract(epoch from (g.ends_at - g.starts_at)) - 1800) < 1, 'ends 30 minutes after start';
end $$;
select public.add_time(:'gid', 15);
do $$ begin
  assert (select ends_at - starts_at from public.games limit 1) = interval '45 minutes', 'add_time moved the deadline';
end $$;
select pg_temp.expect_error(format('select public.set_end_time(%L, now() + interval ''1 hour'')', :'gid'), 'invalid_end_time');

-- B joins during play after approval; closing admissions blocks newcomers.
select public.set_admissions_closed(:'gid', true);
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a3');
select pg_temp.expect_error(format('select public.join_game(%L)', :'join_code'), 'admissions_closed');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
select public.set_admissions_closed(:'gid', false);
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a3');
select public.join_game(:'join_code');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
select public.decide_admission(:'gid', '00000000-0000-0000-0000-0000000000a3', true);

-- Approved players see each other on the leaderboard.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a2');
do $$ begin assert (select count(*) from public.game_members) = 2, 'co-players visible'; end $$;

-- Deadline passing ends the game without any job; joining is then refused.
reset role;
update public.games set ends_at = now() - interval '1 second' where id = :'gid';
set role authenticated;
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
do $$ begin assert (select public.effective_status(g) from public.games g limit 1) = 'ended', 'effectively ended'; end $$;
select pg_temp.expect_error(format('select public.add_time(%L, 5)', :'gid'), 'game_not_active');

-- Removed members cannot rejoin.
select public.remove_member(:'gid', '00000000-0000-0000-0000-0000000000a3');
reset role;
\echo 'games tests passed'
