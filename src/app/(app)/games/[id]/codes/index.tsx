import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { catalog } from '@/catalog';
import { RewardArt } from '@/components/reward-art';
import { Button } from '@/components/ui';
import { statsByReward, useGameCodes, type RewardKey } from '@/lib/codes';
import { colors, spacing } from '@/theme';

type Tile = { key: RewardKey; name: string; number?: number; speciesId?: number; itemId?: string };
type Filter = 'all' | 'with' | 'without';

export default function CodesCatalog() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const codes = useGameCodes(id);
  const [tab, setTab] = useState<'pokemon' | 'items'>('pokemon');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const stats = useMemo(() => statsByReward(codes.data ?? []), [codes.data]);
  const tiles: Tile[] = useMemo(() => {
    const all: Tile[] =
      tab === 'pokemon'
        ? catalog.species.map((s) => ({ key: `s${s.id}` as RewardKey, name: s.name, number: s.id, speciesId: s.id }))
        : catalog.items.map((i) => ({ key: `i-${i.id}` as RewardKey, name: i.name, itemId: i.id }));
    const q = query.trim().toLowerCase();
    return all.filter((tile) => {
      if (q && !tile.name.toLowerCase().includes(q) && String(tile.number ?? '') !== q.replace('#', '')) return false;
      const has = (stats.get(tile.key)?.codes ?? 0) > 0;
      return filter === 'all' || (filter === 'with' ? has : !has);
    });
  }, [tab, query, filter, stats]);

  if (codes.isPending) return <View style={styles.center}><ActivityIndicator color={colors.red} /></View>;

  return (
    <View style={styles.root}>
      <View style={styles.toolbar}>
        <View style={styles.inline}>
          <View style={{ flex: 1 }}><Button variant="secondary" title={t('codes.bulk')} onPress={() => router.push(`/games/${id}/codes/bulk`)} /></View>
          <View style={{ flex: 1 }}><Button variant="secondary" title={t('codes.print')} onPress={() => router.push(`/games/${id}/print`)} /></View>
          <View style={{ flex: 1 }}><Button title={t('codes.scan')} onPress={() => router.push(`/games/${id}/scan`)} /></View>
        </View>
        <View style={styles.inline}>
          {(['pokemon', 'items'] as const).map((v) => (
            <Pressable key={v} onPress={() => setTab(v)} style={[styles.chip, tab === v && styles.chipOn]}>
              <Text style={[styles.chipText, tab === v && styles.chipTextOn]}>{t(`codes.tab.${v}`)}</Text>
            </Pressable>
          ))}
          {(['all', 'with', 'without'] as const).map((v) => (
            <Pressable key={v} onPress={() => setFilter(v)} style={[styles.chip, filter === v && styles.chipOn]}>
              <Text style={[styles.chipText, filter === v && styles.chipTextOn]}>{t(`codes.filter.${v}`)}</Text>
            </Pressable>
          ))}
        </View>
        <TextInput value={query} onChangeText={setQuery} placeholder={t('codes.search')} style={styles.search}
          placeholderTextColor={colors.muted} autoCorrect={false} />
      </View>
      <FlatList
        data={tiles}
        keyExtractor={(x) => x.key}
        numColumns={3}
        contentContainerStyle={styles.grid}
        columnWrapperStyle={{ gap: spacing(1) }}
        renderItem={({ item }) => {
          const count = stats.get(item.key)?.codes ?? 0;
          return (
            <Pressable style={styles.tile} onPress={() => router.push(`/games/${id}/codes/${item.key}`)}>
              <RewardArt speciesId={item.speciesId} itemId={item.itemId} size={48} />
              {item.number ? <Text style={styles.number}>#{String(item.number).padStart(3, '0')}</Text> : null}
              <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
              <Text style={[styles.count, count === 0 && { color: colors.muted }]}>{t('codes.count', { count })}</Text>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  toolbar: { padding: spacing(2), gap: spacing(1.5) },
  inline: { flexDirection: 'row', gap: spacing(1), flexWrap: 'wrap' },
  chip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: '#fff' },
  chipOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  chipText: { color: colors.text, fontWeight: '600' },
  chipTextOn: { color: '#fff' },
  search: { backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: spacing(1.25), textAlign: 'auto', color: colors.text },
  grid: { paddingHorizontal: spacing(2), paddingBottom: spacing(4), gap: spacing(1) },
  tile: { flex: 1 / 3, backgroundColor: '#fff', borderRadius: 14, padding: spacing(1), alignItems: 'center', gap: 2 },
  number: { color: colors.muted, fontSize: 12 },
  name: { color: colors.text, fontWeight: '700', fontSize: 13 },
  count: { color: colors.red, fontWeight: '700', fontSize: 12 },
});
