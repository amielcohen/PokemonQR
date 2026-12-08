-- Run by scripts/test-db.sh. Any failed assertion raises and stops the run.
\set ON_ERROR_STOP on

insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');

do $$ begin
  assert (select count(*) from public.species) = 151, 'catalog has 151 species';
  assert (select count(*) from public.profiles) = 2, 'trigger created profiles';
  assert exists (select from public.evolutions where from_species = 133 and to_species = 136 and item_id = 'fire_stone'), 'Eevee -> Flareon by Fire Stone';
  assert (select method from public.evolutions where from_species = 64) = 'trade', 'Kadabra evolves by trade';
end $$;

-- Act as user A.
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);

select public.update_profile('Ash', 'he');

do $$ begin
  assert (select count(*) from public.profiles) = 1, 'user sees only own profile';
  assert (select display_name from public.profiles) = 'Ash', 'display name saved';
  assert (select language from public.profiles) = 'he', 'language saved';
end $$;

-- Direct writes are refused.
do $$ begin
  update public.profiles set display_name = 'Hacker';
  assert (select display_name from public.profiles) = 'Ash', 'direct update has no effect';
exception when insufficient_privilege then null;
end $$;

do $$ begin
  perform public.update_profile('x', null);
  raise exception 'short name should be rejected';
exception when invalid_parameter_value then null;
end $$;

reset role;
\echo 'profiles/catalog tests passed'
