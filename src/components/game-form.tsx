import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';

import { DateTimeField } from '@/components/date-time-field';
import { Button, Card, ErrorText, Field, Segmented } from '@/components/ui';
import type { Admission, EndMode, Game } from '@/lib/games';
import { colors, spacing } from '@/theme';

export type GameFormValues = {
  p_name: string;
  p_description: string | null;
  p_admission: Admission;
  p_end_mode: EndMode;
  p_duration_minutes: number | null;
  p_ends_at: string | null;
  p_max_players: number | null;
};

export function GameForm({ initial, onSubmit, busy, error }: {
  initial?: Game;
  onSubmit: (v: GameFormValues) => void;
  busy: boolean;
  error?: string | null;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [admission, setAdmission] = useState<Admission>(initial?.admission ?? 'open');
  const [endMode, setEndMode] = useState<EndMode>(initial?.end_mode ?? 'countdown');
  const [duration, setDuration] = useState(String(initial?.duration_minutes ?? 60));
  const [endsAt, setEndsAt] = useState<Date | null>(initial?.ends_at ? new Date(initial.ends_at) : null);
  const [maxPlayers, setMaxPlayers] = useState(initial?.max_players ? String(initial.max_players) : '');

  const durationNum = Number.parseInt(duration, 10);
  const maxNum = maxPlayers.trim() ? Number.parseInt(maxPlayers, 10) : null;
  const valid =
    name.trim().length > 0 &&
    (endMode !== 'countdown' || (durationNum >= 1 && durationNum <= 10080)) &&
    (endMode !== 'fixed' || endsAt !== null) &&
    (maxNum === null || (maxNum >= 1 && maxNum <= 500));

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Card>
        <Field label={t('game.name')} value={name} onChangeText={setName} maxLength={60} />
        <Field label={t('game.description')} value={description} onChangeText={setDescription} maxLength={500} multiline />
        <Field label={t('game.maxPlayers')} value={maxPlayers} onChangeText={setMaxPlayers} keyboardType="number-pad" maxLength={3} />
      </Card>
      <Card>
        <Segmented
          label={t('game.admission')}
          value={admission}
          onChange={setAdmission}
          options={[
            { value: 'open', label: t('game.admissionOpen') },
            { value: 'approval', label: t('game.admissionApproval') },
          ]}
        />
      </Card>
      <Card>
        <Segmented
          label={t('game.endMode')}
          value={endMode}
          onChange={setEndMode}
          options={[
            { value: 'countdown', label: t('game.endCountdown') },
            { value: 'fixed', label: t('game.endFixed') },
            { value: 'unlimited', label: t('game.endUnlimited') },
          ]}
        />
        {endMode === 'countdown' && (
          <Field label={t('game.durationMinutes')} value={duration} onChangeText={setDuration} keyboardType="number-pad" maxLength={5} />
        )}
        {endMode === 'fixed' && (
          <DateTimeField label={t('game.endsAt')} value={endsAt} onChange={setEndsAt} placeholder={t('game.pickDateTime')} />
        )}
      </Card>
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button
        title={initial ? t('game.save') : t('game.create')}
        disabled={!valid}
        busy={busy}
        onPress={() =>
          onSubmit({
            p_name: name.trim(),
            p_description: description.trim() || null,
            p_admission: admission,
            p_end_mode: endMode,
            p_duration_minutes: endMode === 'countdown' ? durationNum : null,
            p_ends_at: endMode === 'fixed' && endsAt ? endsAt.toISOString() : null,
            p_max_players: maxNum,
          })
        }
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({ content: { padding: spacing(2), gap: spacing(2) } });
