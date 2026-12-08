import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';

import { Button, Card, ErrorText, Muted, Segmented } from '@/components/ui';
import { useGameCodes } from '@/lib/codes';
import { printCodes, type PrintLayout } from '@/lib/print';
import { colors, spacing } from '@/theme';

type Scope = 'all' | 'pokemon' | 'items' | 'enabled';

export default function PrintCodes() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const codes = useGameCodes(id);
  const [layout, setLayout] = useState<PrintLayout>('mystery');
  const [scope, setScope] = useState<Scope>('all');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const selected = (codes.data ?? []).filter((c) =>
    scope === 'pokemon' ? c.species_id !== null : scope === 'items' ? c.item_id !== null : scope === 'enabled' ? c.enabled : true,
  );

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Card>
        <Segmented label={t('print.layout')} value={layout} onChange={setLayout} options={[
          { value: 'mystery', label: t('print.mystery') },
          { value: 'named', label: t('print.named') },
          { value: 'illustrated', label: t('print.illustrated') },
        ]} />
      </Card>
      <Card>
        <Segmented label={t('print.which')} value={scope} onChange={setScope} options={[
          { value: 'all', label: t('print.all') },
          { value: 'pokemon', label: t('print.pokemon') },
          { value: 'items', label: t('print.items') },
          { value: 'enabled', label: t('print.enabled') },
        ]} />
        <Muted>{t('print.summary', { count: selected.length, pages: Math.ceil(selected.length / 12) })}</Muted>
        <Muted>{t('print.notesNever')}</Muted>
      </Card>
      {failed ? <ErrorText>{t('errors.generic')}</ErrorText> : null}
      <Button title={t('print.create')} busy={busy} disabled={selected.length === 0} onPress={async () => {
        setBusy(true);
        setFailed(false);
        try {
          await printCodes(selected, layout);
        } catch {
          setFailed(true);
        } finally {
          setBusy(false);
        }
      }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing(2), gap: spacing(2) },
});
