import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

// Couleurs de la maquette passager (fond clair, vert Dem).
export const colors = {
  bg: '#F7F5F0',
  surface: '#FFFFFF',
  border: '#D9D5CC',
  text: '#16201B',
  muted: '#55615A',
  accent: '#0B6B40',
  onAccent: '#FFFFFF',
  danger: '#A3341C',
  star: '#F2B705',
  map: '#E8E4DA',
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
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <TextInput placeholderTextColor="#8A938E" accessibilityLabel={label || inputProps.placeholder} style={styles.input} {...inputProps} />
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

// Panneau blanc arrondi posé en bas de la carte.
export function Sheet({ children, style }) {
  return <View style={[styles.sheet, style]}>{children}</View>;
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  padded: { flex: 1, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 24, gap: 20 },
  title: { color: colors.text, fontSize: 28, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 15 },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 8 },
  button: { minHeight: 60, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  buttonPrimary: { backgroundColor: colors.accent },
  buttonSecondary: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border },
  buttonDisabled: { opacity: 0.5 },
  buttonPressed: { opacity: 0.85 },
  buttonLabel: { fontSize: 18, fontWeight: '700' },
  field: { gap: 8 },
  fieldLabel: { color: colors.text, fontSize: 15, fontWeight: '600' },
  input: {
    minHeight: 56,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 17,
    paddingHorizontal: 16,
  },
  error: { backgroundColor: '#FBE4DF', borderRadius: 14, padding: 14 },
  errorText: { color: '#7A2414', fontSize: 15 },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 4 },
  star: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -28,
    padding: 24,
    gap: 16,
  },
  sectionLabel: { color: colors.muted, fontSize: 13, fontWeight: '700', letterSpacing: 0.5 },
});
