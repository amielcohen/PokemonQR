import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { catalog, type Rarity } from '@/catalog';
import { Button, Card, ErrorText, Field, Muted } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { useGameAction } from '@/lib/games';
import { colors, spacing } from '@/theme';

const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'very_rare', 'legendary'];
const asInt = (s: string) => (s.trim() ? Number.parseInt(s, 10) : NaN);

/**
 * Initial setup in one step: how many codes per species of each rarity (0 allowed) and per item,
 * each with a scan limit (empty = unlimited). Individual species can be changed afterwards.
 */
export default function BulkCodes() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const qc = useQueryClient();
  const generate = useGameAction<number>('generate_codes', id);
  const [perRarity, setPerRarity] = useState<Record<Rarity, { count: string; limit: string }>>({
    common: { count: '1', limit: '' }, uncommon: { count: '1', limit: '' }, rare: { count: '1', limit: '3' },
    very_rare: { count: '1', limit: '1' }, legendary: { count: '0', limit: '1' },
  });
  const [items, setItems] = useState<Record<string, { count: string; limit: string }>>(
    Object.fromEntries(catalog.items.map((i) => [i.id, { count: i.kind === 'candy' ? '5' : '2', limit: '' }])),
  );
  const [skipExisting, setSkipExisting] = useState(true);

  const batch = [
    ...catalog.species.map((s) => ({
      species_id: s.id,
      count: asInt(perRarity[s.rarity].count) || 0,
      max_redemptions: Number.isNaN(asInt(perRarity[s.rarity].limit)) ? null : asInt(perRarity[s.rarity].limit),
    })),
    ...catalog.items.map((i) => ({
      item_id: i.id,
      count: asInt(items[i.id].count) || 0,
      max_redemptions: Number.isNaN(asInt(items[i.id].limit)) ? null : asInt(items[i.id].limit),
    })),
  ];
  const total = batch.reduce((n, b) => n + b.count, 0);
  const valid = batch.every((b) => b.count >= 0 && b.count <= 200 && (b.max_redemptions === null || b.max_redemptions >= 1)) && total > 0 && total <= 2000;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Card title={t('codes.bulkPokemon')}>
        <Muted>{t('codes.bulkHint')}</Muted>
        {RARITIES.map((r) => (
          <View key={r} style={styles.row}>
            <Text style={styles.rowLabel}>{t(`rarity.${r}`)} ({catalog.species.filter((s) => s.rarity === r).length})</Text>
            <View style={styles.cell}><Field label={t('codes.perSpecies')} value={perRarity[r].count} keyboardType="number-pad" maxLength={3}
              onChangeText={(v) => setPerRarity({ ...perRarity, [r]: { ...perRarity[r], count: v } })} /></View>
            <View style={styles.cell}><Field label={t('codes.limitEach')} value={perRarity[r].limit} keyboardType="number-pad" maxLength={4}
              placeholder="∞" onChangeText={(v) => setPerRarity({ ...perRarity, [r]: { ...perRarity[r], limit: v } })} /></View>
          </View>
        ))}
      </Card>
      <Card title={t('codes.bulkItems')}>
        {catalog.items.map((i) => (
          <View key={i.id} style={styles.row}>
            <Text style={styles.rowLabel}>{i.name}</Text>
            <View style={styles.cell}><Field label={t('codes.howMany')} value={items[i.id].count} keyboardType="number-pad" maxLength={3}
              onChangeText={(v) => setItems({ ...items, [i.id]: { ...items[i.id], count: v } })} /></View>
            <View style={styles.cell}><Field label={t('codes.limitEach')} value={items[i.id].limit} keyboardType="number-pad" maxLength={4}
              placeholder="∞" onChangeText={(v) => setItems({ ...items, [i.id]: { ...items[i.id], limit: v } })} /></View>
          </View>
        ))}
      </Card>
      <Card>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>{t('codes.skipExisting')}</Text>
          <Switch value={skipExisting} onValueChange={setSkipExisting} />
        </View>
        <Muted>{t('codes.bulkTotal', { count: total })}</Muted>
        {generate.isError ? <ErrorText>{errorMessage(generate.error)}</ErrorText> : null}
        <Button title={t('codes.create')} disabled={!valid} busy={generate.isPending}
          onPress={() => generate.mutate({ p_game: id, p_batch: batch.filter((b) => b.count > 0), p_skip_existing: skipExisting }, {
            onSuccess: () => { qc.invalidateQueries({ queryKey: ['codes', id] }); router.back(); },
          })} />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing(2), gap: spacing(2) },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing(1) },
  rowLabel: { flex: 1.3, color: colors.text, fontWeight: '600', paddingBottom: spacing(1.5), textAlign: 'left' },
  cell: { flex: 1 },
});
