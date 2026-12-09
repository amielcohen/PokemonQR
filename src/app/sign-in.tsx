import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { signInAsTester, signInWithGoogle, testLoginEnabled } from '@/lib/auth';
import { colors, spacing } from '@/theme';

export default function SignIn() {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const run = async (signIn: () => Promise<unknown>) => {
    setBusy(true);
    setError(false);
    try {
      await signIn();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.hero}>
        <View style={styles.ball}>
          <View style={styles.ballBand} />
          <View style={styles.ballButton} />
        </View>
        <Text style={styles.app}>{t('appName')}</Text>
        <Text style={styles.title}>{t('signIn.title')}</Text>
        <Text style={styles.subtitle}>{t('signIn.subtitle')}</Text>
      </View>
      <View style={styles.footer}>
        {error && <Text style={styles.error}>{t('signIn.error')}</Text>}
        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}
          onPress={() => run(signInWithGoogle)}
          disabled={busy}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{t('signIn.google')}</Text>}
        </Pressable>
        {testLoginEnabled && (
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [styles.testButton, pressed && { opacity: 0.85 }]}
            onPress={() => run(signInAsTester)}
            disabled={busy}>
            <Text style={styles.testButtonText}>{t('signIn.test')}</Text>
          </Pressable>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.red, padding: spacing(3), justifyContent: 'space-between' },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing(2) },
  ball: {
    width: 120, height: 120, borderRadius: 60, backgroundColor: '#fff', overflow: 'hidden',
    borderWidth: 6, borderColor: colors.text, alignItems: 'center', justifyContent: 'center',
  },
  ballBand: { position: 'absolute', top: 0, start: 0, end: 0, height: 54, backgroundColor: colors.redDark, borderBottomWidth: 6, borderColor: colors.text },
  ballButton: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#fff', borderWidth: 6, borderColor: colors.text },
  app: { color: colors.yellow, fontSize: 16, fontWeight: '700', letterSpacing: 1 },
  title: { color: '#fff', fontSize: 30, fontWeight: '800', textAlign: 'center' },
  subtitle: { color: '#fff', fontSize: 16, textAlign: 'center', opacity: 0.9, maxWidth: 320 },
  footer: { gap: spacing(1.5) },
  error: { color: colors.yellow, textAlign: 'center' },
  button: { backgroundColor: colors.navy, borderRadius: 14, paddingVertical: spacing(2), alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  testButton: { borderWidth: 2, borderColor: '#fff', borderRadius: 14, paddingVertical: spacing(1.5), alignItems: 'center' },
  testButtonText: { color: '#fff', fontSize: 15, fontWeight: '600' },
});
