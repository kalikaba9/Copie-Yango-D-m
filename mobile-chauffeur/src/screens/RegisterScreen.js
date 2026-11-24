import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { BigButton, ErrorBanner, Field, Muted, Title, styles } from '../ui';

const FIELDS = [
  { key: 'name', label: 'Votre prénom et nom', placeholder: 'Moussa Diop', autoCapitalize: 'words' },
  { key: 'licenseNumber', label: 'Numéro de permis de conduire', placeholder: 'Ex. 123456789', autoCapitalize: 'characters' },
  { key: 'make', label: 'Marque du véhicule', placeholder: 'Toyota', autoCapitalize: 'words' },
  { key: 'model', label: 'Modèle', placeholder: 'Corolla', autoCapitalize: 'words' },
  { key: 'color', label: 'Couleur', placeholder: 'Grise', autoCapitalize: 'words' },
  { key: 'plate', label: 'Plaque d’immatriculation', placeholder: 'DK 1234 AB', autoCapitalize: 'characters' },
];

export default function RegisterScreen({ busy, error, onClearError, onSubmit, onSignOut }) {
  const [form, setForm] = useState({});
  const complete = FIELDS.every((f) => (form[f.key] || '').trim());

  function submit() {
    onSubmit({
      name: form.name.trim(),
      licenseNumber: form.licenseNumber.trim(),
      vehicle: {
        make: form.make.trim(),
        model: form.model.trim(),
        color: form.color.trim(),
        plate: form.plate.trim(),
      },
    });
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.padded, { flexGrow: 1 }]} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 8 }}>
          <Title>Devenir chauffeur Dem</Title>
          <Muted>Remplissez ces informations. Notre équipe vérifie vos documents puis valide votre compte.</Muted>
        </View>
        {FIELDS.map((f) => (
          <Field
            key={f.key}
            label={f.label}
            placeholder={f.placeholder}
            autoCapitalize={f.autoCapitalize}
            value={form[f.key] || ''}
            onChangeText={(v) => setForm((prev) => ({ ...prev, [f.key]: v }))}
          />
        ))}
        <ErrorBanner message={error} onClose={onClearError} />
        <BigButton label="Envoyer ma demande" onPress={submit} busy={busy} disabled={!complete} />
        <BigButton label="Se déconnecter" variant="secondary" onPress={onSignOut} disabled={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
