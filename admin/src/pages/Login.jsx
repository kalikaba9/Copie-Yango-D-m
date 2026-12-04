import { useState } from 'react';
import { AUTH_MODE } from '../config';
import { sendCode } from '../auth';
import { normalizePhone, formatPhone } from '../format';

export default function Login({ onSignedIn, initialError }) {
  const [phoneInput, setPhoneInput] = useState('');
  const [phone, setPhone] = useState(null);
  const [code, setCode] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError || null);

  async function requestCode(e) {
    e.preventDefault();
    const normalized = normalizePhone(phoneInput);
    if (!normalized) return setError('Numéro invalide. Exemple : 77 123 45 67');
    setBusy(true);
    setError(null);
    try {
      const fn = await sendCode(normalized, 'send-code');
      setPhone(normalized);
      setConfirm(() => fn);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function validate(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await confirm(code.trim());
      onSignedIn();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <div className="login-card">
        <div className="brand brand-large">
          <img src="/favicon.svg" alt="" width="40" height="40" />
          <span>Dem</span>
        </div>
        <h1>Administration</h1>

        {confirm ? (
          <form onSubmit={validate} className="stack">
            <p className="muted">Code envoyé par SMS au {formatPhone(phone)}.</p>
            <label className="field">
              <span>Code à 6 chiffres</span>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                autoFocus
              />
            </label>
            {error && <div className="note note-error" role="alert">{error}</div>}
            <button className="btn btn-primary btn-block" disabled={busy || code.trim().length !== 6}>
              {busy ? 'Vérification…' : 'Se connecter'}
            </button>
            <button type="button" className="btn btn-block" onClick={() => setConfirm(null)} disabled={busy}>
              Changer de numéro
            </button>
          </form>
        ) : (
          <form onSubmit={requestCode} className="stack">
            <label className="field">
              <span>Numéro de téléphone administrateur</span>
              <input
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                inputMode="tel"
                autoComplete="tel"
                placeholder="77 123 45 67"
                autoFocus
              />
            </label>
            {AUTH_MODE === 'dev' && (
              <p className="note note-warn">Mode test : aucun SMS envoyé. Tapez le code d’accès bêta (ou n’importe quel code à 6 chiffres en local).</p>
            )}
            {error && <div className="note note-error" role="alert">{error}</div>}
            <button id="send-code" className="btn btn-primary btn-block" disabled={busy || !phoneInput.trim()}>
              {busy ? 'Envoi…' : 'Recevoir le code'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
