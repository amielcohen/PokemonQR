import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import { DateTimeField } from '@/components/date-time-field';
import { Button, Card, ErrorText, Muted } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import {
  effectiveStatus, formatRemaining, syncServerClock, useGame, useGameAction, useGameRealtime, useMembers,
  useRemaining, type Game, type Member,
} from '@/lib/games';
import { colors, spacing } from '@/theme';

function StatusBanner({ game }: { game: Game }) {
  const { t } = useTranslation();
  const remaining = useRemaining(game.status === 'active' ? game.ends_at : null);
  const status = effectiveStatus(game);
  return (
    <View style={[styles.banner, status === 'active' ? styles.bannerActive : status === 'ended' ? styles.bannerEnded : null]}>
      <Text style={styles.bannerStatus}>{t(`game.status.${status}`)}</Text>
      {status === 'active' && (
        <Text style={styles.bannerTimer}>
          {remaining === null ? t('game.noLimit') : `${t('game.timeLeft')}: ${formatRemaining(remaining)}`}
        </Text>
      )}
    </View>
  );
}

function Leaderboard({ members }: { members: Member[] }) {
  const { t } = useTranslation();
  const ranked = members
    .filter((m) => m.status === 'approved')
    .sort((a, b) => b.score - a.score || (a.score_reached_at ?? '').localeCompare(b.score_reached_at ?? ''));
  if (ranked.length === 0) return <Muted>{t('game.noPlayers')}</Muted>;
  return (
    <>
      {ranked.map((m, i) => (
        <View key={m.user_id} style={styles.row}>
          <Text style={styles.rank}>{i + 1}</Text>
          <Text style={styles.rowName}>{m.profiles?.display_name ?? '?'}</Text>
          <Text style={styles.rowMeta}>
            {t('game.species', { count: m.species_count })} · {t('game.points', { count: m.score })}
          </Text>
        </View>
      ))}
    </>
  );
}

function OrganizerView({ game, members }: { game: Game; members: Member[] }) {
  const { t } = useTranslation();
  const status = effectiveStatus(game);
  const open = useGameAction('open_game', game.id);
  const start = useGameAction('start_game', game.id);
  const end = useGameAction('end_game', game.id);
  const addTime = useGameAction('add_time', game.id);
  const setEnd = useGameAction('set_end_time', game.id);
  const closeAdm = useGameAction('set_admissions_closed', game.id);
  const decide = useGameAction('decide_admission', game.id);
  const remove = useGameAction('remove_member', game.id);
  const actions = [open, start, end, addTime, setEnd, closeAdm, decide, remove];
  const failed = actions.find((a) => a.isError);
  const pending = members.filter((m) => m.status === 'pending');

  const confirm = (message: string, onYes: () => void) =>
    Alert.alert('', message, [
      { text: t('game.cancel'), style: 'cancel' },
      { text: t('game.confirm'), style: 'destructive', onPress: onYes },
    ]);

  return (
    <>
      <Card title={t('game.shareCode')}>
        <Text style={styles.joinCode} selectable>{game.join_code}</Text>
        {status !== 'ended' && <Button variant="ghost" title={t('game.share')} onPress={() => Share.share({ message: game.join_code })} />}
      </Card>

      {failed ? <ErrorText>{errorMessage(failed.error)}</ErrorText> : null}

      <Card title={t('codes.title')}>
        <Button variant="secondary" title={t('codes.manage')} onPress={() => router.push(`/games/${game.id}/codes`)} />
        <Button variant="ghost" title={t('codes.scan')} onPress={() => router.push(`/games/${game.id}/scan`)} />
      </Card>

      <Card>
        {status === 'draft' && <Button title={t('game.openToPlayers')} busy={open.isPending} onPress={() => open.mutate({ p_game: game.id })} />}
        {(status === 'draft' || status === 'waiting') && (
          <>
            <Button title={t('game.start')} busy={start.isPending} onPress={() => start.mutate({ p_game: game.id })} />
            <Button variant="ghost" title={t('game.edit')} onPress={() => router.push(`/games/${game.id}/edit`)} />
          </>
        )}
        {status === 'active' && game.end_mode === 'countdown' && (
          <View style={styles.inline}>
            {[5, 15, 30].map((m) => (
              <View key={m} style={{ flex: 1 }}>
                <Button variant="secondary" title={t('game.addTime', { minutes: m })} busy={addTime.isPending}
                  onPress={() => addTime.mutate({ p_game: game.id, p_minutes: m })} />
              </View>
            ))}
          </View>
        )}
        {status === 'active' && game.end_mode === 'fixed' && (
          <DateTimeField label={t('game.changeEnd')} value={game.ends_at ? new Date(game.ends_at) : null}
            placeholder={t('game.pickDateTime')} onChange={(d) => setEnd.mutate({ p_game: game.id, p_ends_at: d.toISOString() })} />
        )}
        {status !== 'ended' && status !== 'draft' && (
          <Button variant="ghost" title={game.admissions_closed ? t('game.openAdmissions') : t('game.closeAdmissions')}
            onPress={() => closeAdm.mutate({ p_game: game.id, p_closed: !game.admissions_closed })} />
        )}
        {status !== 'ended' && status !== 'draft' && (
          <Button variant="danger" title={t('game.end')} busy={end.isPending}
            onPress={() => confirm(t('game.endConfirm'), () => end.mutate({ p_game: game.id }))} />
        )}
        {status === 'ended' && <Muted>{t('game.ended')}</Muted>}
      </Card>

      {pending.length > 0 && status !== 'ended' && (
        <Card title={t('game.pendingRequests')}>
          {pending.map((m) => (
            <View key={m.user_id} style={styles.row}>
              <Text style={styles.rowName}>{m.profiles?.display_name ?? '?'}</Text>
              <View style={styles.inline}>
                <Button title={t('game.approve')} onPress={() => decide.mutate({ p_game: game.id, p_user: m.user_id, p_approve: true })} />
                <Button variant="ghost" title={t('game.reject')} onPress={() => decide.mutate({ p_game: game.id, p_user: m.user_id, p_approve: false })} />
              </View>
            </View>
          ))}
        </Card>
      )}

      <Card title={t('game.players')}>
        <Leaderboard members={members} />
        {status !== 'ended' &&
          members.filter((m) => m.status === 'approved').map((m) => (
            <Button key={m.user_id} variant="ghost" title={`${t('game.remove')}: ${m.profiles?.display_name ?? '?'}`}
              onPress={() => confirm(t('game.removeConfirm'), () => remove.mutate({ p_game: game.id, p_user: m.user_id }))} />
          ))}
      </Card>
    </>
  );
}

function PlayerView({ game, members, myStatus }: { game: Game; members: Member[]; myStatus?: string }) {
  const { t } = useTranslation();
  const status = effectiveStatus(game);
  if (myStatus === 'pending') return <Card><Muted>{t('game.pendingMine')}</Muted></Card>;
  return (
    <>
      <Card>
        <Muted>
          {status === 'waiting' ? t('game.waitingStart') : status === 'ended' ? t('game.ended') : t('game.playComingSoon')}
        </Muted>
      </Card>
      <Card title={t('game.players')}>
        <Leaderboard members={members} />
      </Card>
    </>
  );
}

export default function GameScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const game = useGame(id);
  const members = useMembers(id);
  useGameRealtime(id);
  useEffect(() => {
    syncServerClock();
  }, []);

  if (game.isPending || members.isPending) {
    return <View style={styles.center}><ActivityIndicator color={colors.red} /></View>;
  }
  if (game.isError || !game.data) {
    return <View style={styles.center}><ErrorText>{errorMessage(game.error)}</ErrorText></View>;
  }

  const g = game.data;
  const isOrganizer = g.organizer_id === session?.user.id;
  const myStatus = members.data?.find((m) => m.user_id === session?.user.id)?.status;

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: g.name }} />
      <StatusBanner game={g} />
      {isOrganizer ? (
        <OrganizerView game={g} members={members.data ?? []} />
      ) : (
        <PlayerView game={g} members={members.data ?? []} myStatus={myStatus} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background, padding: spacing(3) },
  content: { padding: spacing(2), gap: spacing(2) },
  banner: { borderRadius: 16, padding: spacing(2), backgroundColor: colors.navy, gap: spacing(0.5) },
  bannerActive: { backgroundColor: colors.red },
  bannerEnded: { backgroundColor: colors.muted },
  bannerStatus: { color: '#fff', fontWeight: '800', fontSize: 20, textAlign: 'left' },
  bannerTimer: { color: colors.yellow, fontWeight: '700', fontSize: 18, textAlign: 'left', fontVariant: ['tabular-nums'] },
  joinCode: { fontSize: 36, fontWeight: '800', letterSpacing: 8, textAlign: 'center', color: colors.navy },
  inline: { flexDirection: 'row', gap: spacing(1), alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing(1.5), justifyContent: 'space-between' },
  rank: { width: 24, fontWeight: '800', color: colors.red },
  rowName: { flex: 1, color: colors.text, fontWeight: '600', textAlign: 'left' },
  rowMeta: { color: colors.muted },
});
