import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { BigButton, ErrorBanner, Field, Muted, Title, styles } from '../ui';

// Une seule fois : le prénom que verra le chauffeur.
export default function NameScreen({ busy, error, onClearError, onSave }) {
  const [name, setName] = useState('');
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.padded, { paddingTop: 48 }]}>
        <View style={{ gap: 8 }}>
          <Title>Comment vous appelez-vous ?</Title>
          <Muted>Votre chauffeur verra ce prénom.</Muted>
        </View>
        <Field
          label="Prénom"
          value={name}
          onChangeText={setName}
          placeholder="Awa"
          autoCapitalize="words"
          autoComplete="given-name"
          autoFocus
        />
        <ErrorBanner message={error} onClose={onClearError} />
        <View style={{ flex: 1 }} />
        <BigButton label="Continuer" onPress={() => onSave(name.trim())} busy={busy} disabled={!name.trim()} />
      </View>
    </KeyboardAvoidingView>
  );
}
