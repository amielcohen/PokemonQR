-- Fixed first-generation catalog. Rows are loaded by the next migration,
-- generated from src/catalog/catalog.json by scripts/build-catalog-sql.mjs.
-- Read-only for clients; changed only by migrations.

create type public.rarity as enum ('common', 'uncommon', 'rare', 'very_rare', 'legendary');
create type public.item_kind as enum ('candy', 'stone');
create type public.evolution_method as enum ('candy', 'stone', 'trade');

create table public.rarities (
  id public.rarity primary key,
  points integer not null check (points >= 0)
);

create table public.items (
  id text primary key,
  name text not null,
  kind public.item_kind not null
);

create table public.species (
  id integer primary key check (id between 1 and 151),
  name text not null unique,
  types text[] not null check (cardinality(types) between 1 and 2),
  rarity public.rarity not null references public.rarities (id)
);

create table public.evolutions (
  from_species integer not null references public.species (id),
  to_species integer not null references public.species (id),
  method public.evolution_method not null,
  item_id text references public.items (id),
  primary key (from_species, to_species),
  -- stones need a stone; candy and trade evolutions take no item row
  check ((method = 'stone') = (item_id is not null))
);

alter table public.rarities enable row level security;
alter table public.items enable row level security;
alter table public.species enable row level security;
alter table public.evolutions enable row level security;

create policy "catalog readable" on public.rarities for select to authenticated using (true);
create policy "catalog readable" on public.items for select to authenticated using (true);
create policy "catalog readable" on public.species for select to authenticated using (true);
create policy "catalog readable" on public.evolutions for select to authenticated using (true);
