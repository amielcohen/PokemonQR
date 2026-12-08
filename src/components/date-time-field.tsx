import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '@/theme';

/** Date then time, using the platform's native pickers. */
export function DateTimeField({ label, value, onChange, placeholder }: {
  label: string;
  value: Date | null;
  onChange: (d: Date) => void;
  placeholder: string;
}) {
  const [step, setStep] = useState<'idle' | 'date' | 'time'>('idle');
  const [draft, setDraft] = useState<Date>(() => value ?? new Date(Date.now() + 60 * 60 * 1000));

  return (
    <View style={{ gap: spacing(0.5) }}>
      <Text style={styles.label}>{label}</Text>
      <Pressable style={styles.box} onPress={() => setStep('date')} accessibilityRole="button">
        <Text style={{ color: value ? colors.text : colors.muted }}>{value ? value.toLocaleString() : placeholder}</Text>
      </Pressable>
      {step !== 'idle' && (
        <DateTimePicker
          value={draft}
          mode={step}
          minimumDate={new Date()}
          is24Hour
          onValueChange={(_e, d) => {
            if (step === 'date') {
              const next = new Date(draft);
              next.setFullYear(d.getFullYear(), d.getMonth(), d.getDate());
              setDraft(next);
              setStep('time');
            } else {
              const next = new Date(draft);
              next.setHours(d.getHours(), d.getMinutes(), 0, 0);
              setDraft(next);
              setStep('idle');
              onChange(next);
            }
          }}
          onDismiss={() => setStep('idle')}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { color: colors.text, fontWeight: '600', textAlign: 'left' },
  box: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: spacing(1.5), backgroundColor: '#fff' },
});
