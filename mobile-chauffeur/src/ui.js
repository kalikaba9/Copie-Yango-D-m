import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

// Couleurs de la maquette (application chauffeur, fond sombre).
export const colors = {
  bg: '#121A16',
  surface: '#1E2924',
  border: '#3A4741',
  text: '#F2F5F3',
  muted: '#A9B6AF',
  accent: '#3DDC84',
  onAccent: '#0A1F14',
  danger: '#FF8A7A',
  star: '#F2B705',
};

export function Title({ children, style }) {
  return <Text style={[styles.title, style]}>{children}</Text>;
}

export function Muted({ children, style }) {
  return <Text style={[styles.muted, style]}>{children}</Text>;
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

// Gros bouton, facile à toucher en voiture (72 px).
export function BigButton({ label, onPress, variant = 'primary', disabled, busy, style }) {
  const isPrimary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled || busy) }}
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.button,
        isPrimary ? styles.buttonPrimary : styles.buttonSecondary,
        (disabled || busy) && styles.buttonDisabled,
        pressed && styles.buttonPressed,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={isPrimary ? colors.onAccent : colors.text} />
      ) : (
        <Text
          style={[
            styles.buttonLabel,
            { color: isPrimary ? colors.onAccent : variant === 'danger' ? colors.danger : colors.text },
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function Field({ label, style, ...inputProps }) {
  return (
    <View style={[styles.field, style]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholderTextColor="#6F7C75"
        accessibilityLabel={label}
        style={styles.input}
        {...inputProps}
      />
    </View>
  );
}

export function ErrorBanner({ message, onClose }) {
  if (!message) return null;
  return (
    <Pressable accessibilityRole="alert" onPress={onClose} style={styles.error}>
      <Text style={styles.errorText}>{message}</Text>
    </Pressable>
  );
}

export function Stars({ value, onChange, size = 44 }) {
  return (
    <View style={styles.stars}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable
          key={n}
          accessibilityRole="button"
          accessibilityLabel={`${n} étoile${n > 1 ? 's' : ''}`}
          onPress={() => onChange(n)}
          style={styles.star}
        >
          <Text style={{ fontSize: size, color: n <= value ? colors.star : colors.border }}>★</Text>
        </Pressable>
      ))}
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  padded: { flex: 1, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 24, gap: 20 },
  title: { color: colors.text, fontSize: 28, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 15 },
  card: { backgroundColor: colors.surface, borderRadius: 18, padding: 18, gap: 8 },
  button: {
    minHeight: 72,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  buttonPrimary: { backgroundColor: colors.accent },
  buttonSecondary: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border },
  buttonDisabled: { opacity: 0.5 },
  buttonPressed: { opacity: 0.85 },
  buttonLabel: { fontSize: 20, fontWeight: '700' },
  field: { gap: 8 },
  fieldLabel: { color: colors.text, fontSize: 15, fontWeight: '600' },
  input: {
    minHeight: 56,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 18,
    paddingHorizontal: 16,
  },
  error: { backgroundColor: '#3B1F1B', borderRadius: 14, padding: 14 },
  errorText: { color: '#FFD3CC', fontSize: 15 },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 4 },
  star: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
