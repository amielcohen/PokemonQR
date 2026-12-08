import { StyleSheet, Text, View } from 'react-native';

import { getSpecies } from '@/catalog';

// Placeholder art until artwork sourcing is decided: a type-coloured disc with the Pokédex number.
export const TYPE_COLORS: Record<string, string> = {
  normal: '#A8A77A', fire: '#EE8130', water: '#6390F0', electric: '#F7D02C', grass: '#7AC74C', ice: '#96D9D6',
  fighting: '#C22E28', poison: '#A33EA1', ground: '#E2BF65', flying: '#A98FF3', psychic: '#F95587', bug: '#A6B91A',
  rock: '#B6A136', ghost: '#735797', dragon: '#6F35FC',
};

export function RewardArt({ speciesId, itemId, size = 56, hidden = false }: {
  speciesId?: number | null;
  itemId?: string | null;
  size?: number;
  hidden?: boolean;
}) {
  const species = speciesId ? getSpecies(speciesId) : undefined;
  const bg = hidden ? '#2B2B33' : species ? TYPE_COLORS[species.types[0]] ?? '#999' : '#8C6BB1';
  const label = species ? String(species.id) : itemId === 'rare_candy' ? 'RC' : (itemId ?? '?').slice(0, 2).toUpperCase();
  return (
    <View style={[styles.disc, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}>
      <Text style={[styles.text, { fontSize: size * 0.32 }]}>{hidden ? '?' : label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  disc: { alignItems: 'center', justifyContent: 'center' },
  text: { color: '#fff', fontWeight: '800' },
});
