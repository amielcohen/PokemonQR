import { useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { catalog, evolutionsFrom, getSpecies, pointsFor } from '@/catalog';
import { QrImage } from '@/components/qr-image';
import { RewardArt } from '@/components/reward-art';
import { Button, Card, ErrorText, Field, Muted } from '@/components/ui';
import { parseRewardKey, rewardKey, statsByReward, useGameCodes, type GameCode } from '@/lib/codes';
import { errorMessage } from '@/lib/errors';
import { useGameAction } from '@/lib/games';
import { printCodes } from '@/lib/print';
import { colors, spacing } from '@/theme';

function CodeRow({ code, gameId, highlighted }: { code: GameCode; gameId: string; highlighted: boolean }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ['codes', gameId] });
  const update = useGameAction('update_game_code', gameId);
  const note = useGameAction('set_code_note', gameId);
  const del = useGameAction('delete_game_code', gameId);
  const [limit, setLimit] = useState(code.max_redemptions ? String(code.max_redemptions) : '');
  const [noteText, setNoteText] = useState(code.game_code_notes?.note ?? '');
  const failed = [update, note, del].find((m) => m.isError);
  const limitNum = limit.trim() ? Number.parseInt(limit, 10) : null;
  const limitChanged = limitNum !== code.max_redemptions;

  return (
    <View style={[styles.code, highlighted && styles.codeHighlighted]}>
      <View style={styles.codeTop}>
        <QrImage token={code.qr_codes.token} size={96} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.shortCode}>{code.qr_codes.short_code}</Text>
          <Text style={styles.meta}>
            {t('codes.used', { used: code.redemption_count })} ·{' '}
            {code.max_redemptions === null
              ? t('codes.unlimited')
              : t('codes.remaining', { count: Math.max(0, code.max_redemptions - code.redemption_count) })}
          </Text>
          <View style={styles.inline}>
            <Text style={styles.meta}>{t('codes.enabled')}</Text>
            <Switch value={code.enabled} onValueChange={(v) =>
              update.mutate({ p_game_code: code.id, p_max_redemptions: code.max_redemptions, p_unlimited: code.max_redemptions === null, p_enabled: v }, { onSuccess: refresh })} />
          </View>
        </View>
      </View>
      <View style={styles.inline}>
        <View style={{ flex: 1 }}>
          <Field label={t('codes.limit')} value={limit} onChangeText={setLimit} keyboardType="number-pad" placeholder={t('codes.unlimited')} maxLength={4} />
        </View>
        {limitChanged && (limitNum === null || limitNum >= 1) && (
          <Button title={t('game.save')} onPress={() =>
            update.mutate({ p_game_code: code.id, p_max_redemptions: limitNum, p_unlimited: limitNum === null, p_enabled: code.enabled }, { onSuccess: refresh })} />
        )}
      </View>
      <TextInput value={noteText} onChangeText={setNoteText} placeholder={t('codes.notePlaceholder')} maxLength={300}
        style={styles.note} placeholderTextColor={colors.muted}
        onEndEditing={() => noteText !== (code.game_code_notes?.note ?? '') && note.mutate({ p_game_code: code.id, p_note: noteText }, { onSuccess: refresh })} />
      {failed ? <ErrorText>{errorMessage(failed.error)}</ErrorText> : null}
      <View style={styles.inline}>
        <Button variant="ghost" title={t('codes.printOne')} onPress={() => printCodes([code], 'named')} />
        {code.redemption_count === 0 && (
          <Button variant="ghost" title={t('codes.delete')} onPress={() =>
            Alert.alert('', t('codes.deleteConfirm'), [
              { text: t('game.cancel'), style: 'cancel' },
              { text: t('game.confirm'), style: 'destructive', onPress: () => del.mutate({ p_game_code: code.id }, { onSuccess: refresh }) },
            ])} />
        )}
      </View>
    </View>
  );
}

export default function RewardCodes() {
  const { id, reward, code: highlight } = useLocalSearchParams<{ id: string; reward: string; code?: string }>();
  const { t } = useTranslation();
  const target = parseRewardKey(reward);
  const codes = useGameCodes(id);
  const generate = useGameAction<number>('generate_codes', id);
  const qc = useQueryClient();
  const [count, setCount] = useState('1');
  const [limit, setLimit] = useState('');

  if (!target) return <View style={styles.root}><ErrorText>{t('errors.generic')}</ErrorText></View>;

  const species = 'species_id' in target ? getSpecies(target.species_id) : undefined;
  const item = 'item_id' in target ? catalog.items.find((i) => i.id === target.item_id) : undefined;
  const mine = (codes.data ?? []).filter((c) => rewardKey(c) === reward);
  const stats = statsByReward(mine).get(reward as never);
  const countNum = Number.parseInt(count, 10);
  const limitNum = limit.trim() ? Number.parseInt(limit, 10) : null;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: species?.name ?? item?.name ?? '' }} />
      <Card>
        <View style={styles.inline}>
          <RewardArt speciesId={species?.id} itemId={item?.id} size={72} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.title}>{species ? `#${String(species.id).padStart(3, '0')} ${species.name}` : item?.name}</Text>
            {species && (
              <>
                <Muted>{species.types.map((x) => t(`types.${x}`)).join(' / ')}</Muted>
                <Muted>{t(`rarity.${species.rarity}`)} · {t('game.points', { count: pointsFor(species.rarity) })}</Muted>
                {evolutionsFrom(species.id).map((e) => (
                  <Muted key={e.to}>→ {getSpecies(e.to)?.name} ({e.method === 'trade' ? t('codes.byTrade') : e.item ? catalog.items.find((i) => i.id === e.item)?.name : 'Rare Candy'})</Muted>
                ))}
              </>
            )}
          </View>
        </View>
        <View style={styles.statsRow}>
          <Stat label={t('codes.statCodes')} value={String(stats?.codes ?? 0)} />
          <Stat label={t('codes.statUsed')} value={String(stats?.used ?? 0)} />
          <Stat label={t('codes.statRemaining')} value={stats ? (stats.remaining === null ? '∞' : String(stats.remaining)) : '0'} />
        </View>
      </Card>

      <Card title={t('codes.addCodes')}>
        <View style={styles.inline}>
          <View style={{ flex: 1 }}><Field label={t('codes.howMany')} value={count} onChangeText={setCount} keyboardType="number-pad" maxLength={3} /></View>
          <View style={{ flex: 1 }}><Field label={t('codes.limitEach')} value={limit} onChangeText={setLimit} keyboardType="number-pad" placeholder={t('codes.unlimited')} maxLength={4} /></View>
        </View>
        {generate.isError ? <ErrorText>{errorMessage(generate.error)}</ErrorText> : null}
        <Button title={t('codes.create')} busy={generate.isPending}
          disabled={!(countNum >= 1 && countNum <= 200) || (limitNum !== null && !(limitNum >= 1))}
          onPress={() => generate.mutate(
            { p_game: id, p_batch: [{ ...target, count: countNum, max_redemptions: limitNum }] },
            { onSuccess: () => qc.invalidateQueries({ queryKey: ['codes', id] }) })} />
      </Card>

      {mine.length > 0 && (
        <Card title={t('codes.list')}>
          <Button variant="secondary" title={t('codes.printAll')} onPress={() => printCodes(mine, 'named')} />
          {mine.map((c) => <CodeRow key={c.id} code={c} gameId={id} highlighted={c.id === highlight} />)}
        </Card>
      )}
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing(2), gap: spacing(2) },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing(1.5) },
  title: { fontSize: 20, fontWeight: '800', color: colors.text, textAlign: 'left' },
  statsRow: { flexDirection: 'row', gap: spacing(1) },
  stat: { flex: 1, backgroundColor: colors.background, borderRadius: 12, padding: spacing(1), alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '800', color: colors.navy },
  statLabel: { fontSize: 12, color: colors.muted },
  code: { borderTopWidth: 1, borderColor: colors.border, paddingTop: spacing(1.5), gap: spacing(1) },
  codeHighlighted: { backgroundColor: '#FFF6D6', borderRadius: 12, padding: spacing(1) },
  codeTop: { flexDirection: 'row', gap: spacing(1.5) },
  shortCode: { fontFamily: 'monospace', fontSize: 18, fontWeight: '700', color: colors.text, textAlign: 'left' },
  meta: { color: colors.muted, textAlign: 'left' },
  note: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: spacing(1), color: colors.text, textAlign: 'auto', backgroundColor: '#FFFDF5' },
});
