import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { AUTH_MODE, DEMO } from '../config';
import { sendCode } from '../auth';
import { normalizePhone } from '../format';
import { BigButton, ErrorBanner, Field, Muted, Title, colors, styles } from '../ui';

export default function LoginScreen({ onSignedIn, externalError, onClearExternalError }) {
  const [phoneInput, setPhoneInput] = useState('');
  const [code, setCode] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [phone, setPhone] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function requestCode() {
    const normalized = normalizePhone(phoneInput);
    if (!normalized) return setError('Numéro invalide. Exemple : 77 123 45 67');
    setBusy(true);
    setError(null);
    try {
      setConfirm(() => null);
      const fn = await sendCode(normalized);
      setPhone(normalized);
      setConfirm(() => fn);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function validateCode() {
    setBusy(true);
    setError(null);
    if (onClearExternalError) onClearExternalError();
    try {
      await confirm(code.trim());
      await onSignedIn(); // si le serveur refuse (ex. code d'accès bêta), on reste ici avec le message
      setBusy(false);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.padded, { paddingTop: 48 }]}>
        <View style={{ gap: 8 }}>
          <Text style={{ color: colors.accent, fontSize: 16, fontWeight: '700' }}>Dem</Text>
          <Title style={{ fontSize: 34 }}>{confirm ? 'Entrez le code reçu' : 'Dalal ak jàmm !'}</Title>
          <Muted>
            {confirm
              ? `Envoyé par SMS au ${phone}`
              : 'Commandez une voiture en quelques secondes. Pas de mot de passe : on vous envoie un code par SMS.'}
          </Muted>
        </View>

        {confirm ? (
          <Field
            label="Code à 6 chiffres"
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            maxLength={6}
            placeholder="123456"
            autoFocus
          />
        ) : (
          <Field
            label="Votre numéro de téléphone"
            value={phoneInput}
            onChangeText={setPhoneInput}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            placeholder="77 123 45 67"
            autoFocus
          />
        )}

        {AUTH_MODE === 'dev' && (
          <Muted style={{ color: '#8A5A00' }}>{DEMO ? 'Version démo : aucun serveur, un chauffeur simulé accepte votre course. Tapez n’importe quel numéro et n’importe quel code à 6 chiffres.' : 'Mode test : aucun SMS n’est envoyé, tapez le code d’accès donné par l’équipe Dem (ou n’importe quel code à 6 chiffres en local).'}</Muted>
        )}

        <ErrorBanner
          message={error || externalError}
          onClose={() => {
            setError(null);
            if (onClearExternalError) onClearExternalError();
          }}
        />
        <View style={{ flex: 1 }} />

        {confirm ? (
          <View style={{ gap: 12 }}>
            <BigButton label="Continuer" onPress={validateCode} busy={busy} disabled={code.trim().length !== 6} />
            <BigButton
              label="Changer de numéro"
              variant="secondary"
              onPress={() => {
                setConfirm(null);
                setCode('');
              }}
              disabled={busy}
            />
          </View>
        ) : (
          <BigButton label="Recevoir le code" onPress={requestCode} busy={busy} disabled={!phoneInput.trim()} />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
