import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/lib/auth';
import { useProfile } from '@/lib/profile';
import { colors, spacing } from '@/theme';

function Section({ title }: { title: string }) {
  const { t } = useTranslation();
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.empty}>{t('home.empty')}</Text>
    </View>
  );
}

export default function Home() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const { data: profile } = useProfile(session?.user.id);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <Text style={styles.greeting}>{t('home.greeting', { name: profile?.display_name ?? '' })}</Text>
        <Link href="/settings" asChild>
          <Pressable accessibilityRole="button" hitSlop={12}>
            <Text style={styles.link}>{t('settings.title')}</Text>
          </Pressable>
        </Link>
      </View>

      {/* Game rooms arrive in Phase 1. */}
      <View style={styles.actions}>
        <View style={[styles.action, styles.disabled]}>
          <Text style={styles.actionText}>{t('home.createGame')}</Text>
        </View>
        <View style={[styles.action, styles.actionAlt, styles.disabled]}>
          <Text style={styles.actionText}>{t('home.joinGame')}</Text>
        </View>
      </View>
      <Text style={styles.empty}>{t('home.comingSoon')}</Text>

      <Section title={t('home.joinedGames')} />
      <Section title={t('home.managedGames')} />
      <Section title={t('home.history')} />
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
  action: { flex: 1, backgroundColor: colors.red, borderRadius: 14, padding: spacing(2), alignItems: 'center' },
  actionAlt: { backgroundColor: colors.navy },
  actionText: { color: '#fff', fontWeight: '700' },
  disabled: { opacity: 0.45 },
  section: { backgroundColor: colors.card, borderRadius: 16, padding: spacing(2), gap: spacing(1) },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: colors.text, textAlign: 'left' },
  empty: { color: colors.muted, textAlign: 'left' },
});
