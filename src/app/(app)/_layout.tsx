import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import DisplayNamePrompt from '@/components/display-name-prompt';
import { currentLanguage, setLanguage } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { useProfile } from '@/lib/profile';
import { colors } from '@/theme';

export default function AppLayout() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const profile = useProfile(session?.user.id);
  const savedLanguage = profile.data?.language;

  // Language is per account: apply the saved choice when signing in on a new device.
  useEffect(() => {
    if (savedLanguage && savedLanguage !== currentLanguage()) setLanguage(savedLanguage);
  }, [savedLanguage]);

  if (profile.isPending) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.red} />
      </View>
    );
  }
  if (profile.isError) {
    return (
      <View style={styles.center}>
        <Text style={styles.text}>{t('common.offline')}</Text>
        <Pressable onPress={() => profile.refetch()}>
          <Text style={styles.link}>{t('common.retry')}</Text>
        </Pressable>
      </View>
    );
  }
  // First login: the profile row exists (created by a database trigger) but has no display name yet.
  if (!profile.data?.display_name) return <DisplayNamePrompt />;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.red },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700' },
      }}>
      <Stack.Screen name="index" options={{ title: t('appName') }} />
      <Stack.Screen name="settings" options={{ title: t('settings.title') }} />
      <Stack.Screen name="join" options={{ title: t('game.join') }} />
      <Stack.Screen name="games/new" options={{ title: t('game.create') }} />
      <Stack.Screen name="games/[id]/index" options={{ title: '' }} />
      <Stack.Screen name="games/[id]/edit" options={{ title: t('game.edit') }} />
      <Stack.Screen name="games/[id]/codes/index" options={{ title: t('codes.title') }} />
      <Stack.Screen name="games/[id]/codes/[reward]" options={{ title: '' }} />
      <Stack.Screen name="games/[id]/codes/bulk" options={{ title: t('codes.bulk') }} />
      <Stack.Screen name="games/[id]/print" options={{ title: t('codes.print') }} />
      <Stack.Screen name="games/[id]/scan" options={{ title: t('codes.scan') }} />
    </Stack>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.background, padding: 24 },
  text: { color: colors.text, textAlign: 'center' },
  link: { color: colors.red, fontWeight: '700' },
});
