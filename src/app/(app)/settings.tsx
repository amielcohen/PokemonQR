import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { currentLanguage, setLanguage, type Language } from '@/i18n';
import { signOut, useAuth } from '@/lib/auth';
import { useUpdateProfile } from '@/lib/profile';
import { colors, spacing } from '@/theme';

export default function Settings() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const update = useUpdateProfile(session?.user.id);
  const lang = currentLanguage();

  const choose = async (next: Language) => {
    if (next === lang) return;
    // Save to the account first so the choice follows the user to other devices.
    await update.mutateAsync({ language: next }).catch(() => undefined);
    await setLanguage(next);
  };

  const option = (value: Language, label: string) => (
    <Pressable
      key={value}
      accessibilityRole="radio"
      accessibilityState={{ selected: lang === value }}
      onPress={() => choose(value)}
      style={[styles.option, lang === value && styles.optionSelected]}>
      <Text style={[styles.optionText, lang === value && styles.optionTextSelected]}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={styles.root}>
      <View style={styles.card}>
        <Text style={styles.label}>{t('settings.language')}</Text>
        <View style={styles.row}>
          {option('en', t('settings.english'))}
          {option('he', t('settings.hebrew'))}
        </View>
        <Text style={styles.note}>{t('settings.restartNote')}</Text>
      </View>
      <Pressable style={styles.signOut} onPress={() => signOut()}>
        <Text style={styles.signOutText}>{t('settings.signOut')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background, padding: spacing(2), gap: spacing(2) },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: spacing(2), gap: spacing(1.5) },
  label: { fontSize: 17, fontWeight: '700', color: colors.text, textAlign: 'left' },
  row: { flexDirection: 'row', gap: spacing(1) },
  option: { flex: 1, borderWidth: 2, borderColor: colors.border, borderRadius: 12, padding: spacing(1.5), alignItems: 'center' },
  optionSelected: { borderColor: colors.red, backgroundColor: '#FDECE8' },
  optionText: { color: colors.text, fontWeight: '600' },
  optionTextSelected: { color: colors.red },
  note: { color: colors.muted, fontSize: 13, textAlign: 'left' },
  signOut: { padding: spacing(2), alignItems: 'center' },
  signOutText: { color: colors.red, fontWeight: '700' },
});
