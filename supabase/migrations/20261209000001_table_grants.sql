-- Signed-in users read tables directly through row-level security (writes go through
-- security definer functions). Newer Supabase projects no longer grant table privileges
-- to the API roles by default, so grant read access explicitly. RLS policies still decide
-- which rows each user sees. anon gets nothing.

grant usage on schema public to authenticated;

grant select on
  public.rarities,
  public.items,
  public.species,
  public.evolutions,
  public.profiles,
  public.games,
  public.game_members
to authenticated;
