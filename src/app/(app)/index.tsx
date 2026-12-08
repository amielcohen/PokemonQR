import { Link, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Muted } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { effectiveStatus, useMyGames, type Game } from '@/lib/games';
import { useProfile } from '@/lib/profile';
import { colors, spacing } from '@/theme';

function GameRow({ game, note }: { game: Game; note?: string }) {
  const { t } = useTranslation();
  return (
    <Pressable style={styles.gameRow} onPress={() => router.push(`/games/${game.id}`)} accessibilityRole="button">
      <Text style={styles.gameName}>{game.name}</Text>
      <Text style={styles.gameMeta}>{note ?? t(`game.status.${effectiveStatus(game)}`)}</Text>
    </Pressable>
  );
}

export default function Home() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const { data: profile } = useProfile(session?.user.id);
  const games = useMyGames(session?.user.id);

  const organized = games.data?.organized ?? [];
  const joined = games.data?.joined ?? [];
  const live = (g: Game) => effectiveStatus(g) !== 'ended';
  const history = [...organized, ...joined].filter((g) => !live(g));

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={games.isRefetching} onRefresh={() => { games.refetch(); }} />}>
      <View style={styles.headerRow}>
        <Text style={styles.greeting}>{t('home.greeting', { name: profile?.display_name ?? '' })}</Text>
        <Link href="/settings" asChild>
          <Pressable accessibilityRole="button" hitSlop={12}>
            <Text style={styles.link}>{t('settings.title')}</Text>
          </Pressable>
        </Link>
      </View>

      <View style={styles.actions}>
        <View style={{ flex: 1 }}><Button title={t('home.joinGame')} onPress={() => router.push('/join')} /></View>
        <View style={{ flex: 1 }}><Button variant="secondary" title={t('home.createGame')} onPress={() => router.push('/games/new')} /></View>
      </View>

      <Card title={t('home.joinedGames')}>
        {joined.filter(live).length === 0 ? <Muted>{t('home.empty')}</Muted> :
          joined.filter(live).map((g) => (
            <GameRow key={g.id} game={g} note={g.myStatus === 'pending' ? t('game.pendingRequests') : undefined} />
          ))}
      </Card>
      <Card title={t('home.managedGames')}>
        {organized.filter(live).length === 0 ? <Muted>{t('home.empty')}</Muted> :
          organized.filter(live).map((g) => <GameRow key={g.id} game={g} />)}
      </Card>
      <Card title={t('home.history')}>
        {history.length === 0 ? <Muted>{t('home.empty')}</Muted> : history.map((g) => <GameRow key={g.id} game={g} />)}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing(2), gap: spacing(2) },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  greeting: { fontSize: 24, fontWeight: '800', color: colors.text },
  link: { color: colors.red, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: spacing(1.5) },
  gameRow: { paddingVertical: spacing(1), borderTopWidth: 1, borderColor: colors.border, gap: 2 },
  gameName: { fontSize: 16, fontWeight: '700', color: colors.text, textAlign: 'left' },
  gameMeta: { color: colors.muted, textAlign: 'left' },
});
