import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Card, ErrorText, Field, Muted } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { useGameAction } from '@/lib/games';
import { colors, spacing } from '@/theme';

export default function Join() {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const join = useGameAction<{ game_id: string; status: string }[]>('join_game');
  const clean = code.replace(/\s/g, '').toUpperCase();

  return (
    <View style={styles.root}>
      <Card>
        <Field
          label={t('game.joinCode')}
          value={code}
          onChangeText={setCode}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={8}
          style={styles.code}
          autoFocus
        />
        <Muted>{t('game.joinHint')}</Muted>
        {join.isError ? <ErrorText>{errorMessage(join.error)}</ErrorText> : null}
        <Button
          title={t('game.join')}
          disabled={clean.length !== 6}
          busy={join.isPending}
          onPress={() =>
            join.mutate({ p_join_code: clean }, { onSuccess: (rows) => router.replace(`/games/${rows[0].game_id}`) })
          }
        />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background, padding: spacing(2) },
  code: { fontSize: 28, letterSpacing: 6, textAlign: 'center', fontWeight: '700' },
});
