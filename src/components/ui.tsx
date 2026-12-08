import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { colors, spacing } from '@/theme';

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  disabled?: boolean;
  busy?: boolean;
};

export function Button({ title, onPress, variant = 'primary', disabled, busy }: ButtonProps) {
  const bg = { primary: colors.red, secondary: colors.navy, danger: colors.redDark, ghost: 'transparent' }[variant];
  const fg = variant === 'ghost' ? colors.red : '#fff';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg },
        (disabled || busy) && { opacity: 0.5 },
        pressed && { opacity: 0.85 },
      ]}>
      {busy ? <ActivityIndicator color={fg} /> : <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function Card({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <View style={styles.card}>
      {title ? <Text style={styles.cardTitle}>{title}</Text> : null}
      {children}
    </View>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: spacing(0.5) }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.muted} {...props} style={[styles.input, props.style]} />
    </View>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <View style={{ gap: spacing(0.75) }}>
      <Text style={styles.label}>{label}</Text>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(o.value)}
            style={[styles.option, selected && styles.optionSelected]}>
            <View style={[styles.dot, selected && styles.dotSelected]} />
            <Text style={styles.optionText}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Muted({ children }: { children: ReactNode }) {
  return <Text style={styles.muted}>{children}</Text>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  return <Text style={styles.error}>{children}</Text>;
}

const styles = StyleSheet.create({
  button: { borderRadius: 12, paddingVertical: spacing(1.5), paddingHorizontal: spacing(2), alignItems: 'center' },
  buttonText: { fontWeight: '700', fontSize: 16 },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: spacing(2), gap: spacing(1.5) },
  cardTitle: { fontSize: 17, fontWeight: '700', color: colors.text, textAlign: 'left' },
  label: { color: colors.text, fontWeight: '600', textAlign: 'left' },
  input: {
    borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: spacing(1.5),
    paddingVertical: spacing(1.25), fontSize: 16, color: colors.text, textAlign: 'auto', backgroundColor: '#fff',
  },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: spacing(1.5), padding: spacing(1.5),
    borderRadius: 12, borderWidth: 1, borderColor: colors.border,
  },
  optionSelected: { borderColor: colors.red, backgroundColor: '#FDECE8' },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.muted },
  dotSelected: { borderColor: colors.red, backgroundColor: colors.red },
  optionText: { color: colors.text, flexShrink: 1 },
  muted: { color: colors.muted, textAlign: 'left' },
  error: { color: colors.redDark, textAlign: 'left' },
});
