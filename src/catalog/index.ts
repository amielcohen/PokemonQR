import data from './catalog.json';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'very_rare' | 'legendary';
export type ItemId = 'rare_candy' | 'fire_stone' | 'water_stone' | 'thunder_stone' | 'leaf_stone' | 'moon_stone';
export type Species = { id: number; name: string; types: string[]; rarity: Rarity };
export type Item = { id: ItemId; name: string; kind: 'candy' | 'stone' };
export type Evolution = { from: number; to: number; method: 'candy' | 'stone' | 'trade'; item: ItemId | null };

/**
 * Fixed first-generation catalog. The same JSON seeds the database
 * (scripts/build-catalog-sql.mjs), so app and server always agree.
 * Rarity values are a DRAFT until confirmed (see rarityIsDraft).
 */
export const catalog = data as unknown as {
  version: number;
  rarityIsDraft: boolean;
  rarities: { id: Rarity; points: number }[];
  items: Item[];
  species: Species[];
  evolutions: Evolution[];
};

const byId = new Map(catalog.species.map((s) => [s.id, s]));

export const getSpecies = (id: number) => byId.get(id);
export const evolutionsFrom = (id: number) => catalog.evolutions.filter((e) => e.from === id);
export const pointsFor = (rarity: Rarity) => catalog.rarities.find((r) => r.id === rarity)?.points ?? 0;
