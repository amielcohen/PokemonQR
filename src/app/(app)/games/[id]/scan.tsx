import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button, ErrorText, Muted } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { errorMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme';

type Lookup = { game_code_id: string | null; species_id: number | null; item_id: string | null };

/** Organizer scanner: read-only lookup that opens the code's management page. Never redeems. */
export default function OrganizerScan() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const [permission, requestPermission] = useCameraPermissions();
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  if (!permission) return <View style={styles.root} />;
  if (!permission.granted) {
    return (
      <View style={[styles.root, styles.center]}>
        <Muted>{t('scan.permission')}</Muted>
        <Button title={t('scan.allow')} onPress={requestPermission} />
      </View>
    );
  }

  const onScan = async (data: string) => {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    const { data: rows, error: err } = await supabase.rpc('organizer_lookup', { p_game: id, p_token: data });
    const row = (rows as Lookup[] | null)?.[0];
    if (err || !row) {
      setError(errorMessage(err));
      setTimeout(() => (busy.current = false), 1500);
      return;
    }
    if (!row.game_code_id) {
      setError(t('scan.notInGame'));
      setTimeout(() => (busy.current = false), 1500);
      return;
    }
    const key = row.species_id ? `s${row.species_id}` : `i-${row.item_id}`;
    router.replace({ pathname: '/games/[id]/codes/[reward]', params: { id, reward: key, code: row.game_code_id } });
  };

  return (
    <View style={styles.root}>
      <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => onScan(data)} />
      <View style={styles.overlay}>
        <View style={styles.frame} />
        <View style={styles.panel}>
          <Text style={styles.title}>{t('scan.organizerTitle')}</Text>
          <Text style={styles.hint}>{t('scan.organizerHint')}</Text>
          {error ? <ErrorText>{error}</ErrorText> : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  center: { alignItems: 'center', justifyContent: 'center', gap: spacing(2), padding: spacing(3), backgroundColor: colors.background },
  overlay: { flex: 1, justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing(6) },
  frame: { width: 240, height: 240, borderWidth: 4, borderColor: colors.yellow, borderRadius: 24, marginTop: spacing(8) },
  panel: { backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: 16, padding: spacing(2), marginHorizontal: spacing(2), gap: spacing(0.5), alignSelf: 'stretch' },
  title: { fontWeight: '800', fontSize: 17, color: colors.text, textAlign: 'left' },
  hint: { color: colors.muted, textAlign: 'left' },
});
