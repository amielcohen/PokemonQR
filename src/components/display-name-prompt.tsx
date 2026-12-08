import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/lib/auth';
import { useUpdateProfile } from '@/lib/profile';
import { colors, spacing } from '@/theme';

export default function DisplayNamePrompt() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const update = useUpdateProfile(session?.user.id);
  const suggested = (session?.user.user_metadata?.full_name as string | undefined)?.split(' ')[0] ?? '';
  const [name, setName] = useState(suggested);
  const trimmed = name.trim();
  const valid = trimmed.length >= 2 && trimmed.length <= 24;

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.card}>
        <Text style={styles.title}>{t('displayName.title')}</Text>
        <Text style={styles.hint}>{t('displayName.hint')}</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder={t('displayName.placeholder')}
          maxLength={24}
          style={styles.input}
          autoFocus
        />
        {!valid && trimmed.length > 0 && <Text style={styles.error}>{t('displayName.invalid')}</Text>}
        {update.isError && <Text style={styles.error}>{t('common.offline')}</Text>}
        <Pressable
          style={[styles.button, (!valid || update.isPending) && { opacity: 0.5 }]}
          disabled={!valid || update.isPending}
          onPress={() => update.mutate({ display_name: trimmed })}>
          <Text style={styles.buttonText}>{t('displayName.save')}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background, justifyContent: 'center', padding: spacing(3) },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: spacing(3), gap: spacing(1.5) },
  title: { fontSize: 22, fontWeight: '800', color: colors.text, textAlign: 'left' },
  hint: { color: colors.muted, textAlign: 'left' },
  input: {
    borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: spacing(1.5),
    paddingVertical: spacing(1.25), fontSize: 17, color: colors.text, textAlign: 'auto',
  },
  error: { color: colors.red },
  button: { backgroundColor: colors.red, borderRadius: 12, paddingVertical: spacing(1.75), alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
