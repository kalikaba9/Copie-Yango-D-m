import { AUTH_MODE, FIREBASE_CONFIG } from './config';

// Connexion de l'administrateur par numéro de téléphone.
//  - 'dev'      : pas de SMS, n'importe quel code à 6 chiffres.
//  - 'firebase' : code SMS (Firebase Auth, avec reCAPTCHA invisible).

const DEV_KEY = 'dem_admin_dev_phone';

const storage = {
  get: () => {
    try {
      return window.localStorage.getItem(DEV_KEY);
    } catch {
      return null;
    }
  },
  set: (v) => {
    try {
      if (v) window.localStorage.setItem(DEV_KEY, v);
      else window.localStorage.removeItem(DEV_KEY);
    } catch {
      // stockage indisponible : la session ne survivra pas au rechargement
    }
  },
};

let devPhone = AUTH_MODE === 'dev' ? storage.get() : null;

let fb = null;
async function firebase() {
  if (!fb) {
    const [{ initializeApp }, authMod] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
    const auth = authMod.getAuth(initializeApp(FIREBASE_CONFIG));
    auth.languageCode = 'fr';
    fb = { auth, mod: authMod };
  }
  return fb;
}

export async function restoreSession() {
  if (AUTH_MODE === 'dev') return Boolean(devPhone);
  const { auth } = await firebase();
  await auth.authStateReady();
  return Boolean(auth.currentUser);
}

// Envoie le code. buttonId : bouton qui porte le reCAPTCHA invisible (mode firebase).
export async function sendCode(phone, buttonId) {
  if (AUTH_MODE === 'dev') {
    return async (code) => {
      if (!/^\d{6}$/.test(code)) throw new Error('Le code contient 6 chiffres.');
      // Le code tapé sert de code d'accès bêta quand le serveur en demande un.
      devPhone = `${phone}:${code}`;
      storage.set(devPhone);
    };
  }
  const { auth, mod } = await firebase();
  const verifier = new mod.RecaptchaVerifier(auth, buttonId, { size: 'invisible' });
  let confirmation;
  try {
    confirmation = await mod.signInWithPhoneNumber(auth, phone, verifier);
  } catch (err) {
    verifier.clear();
    throw new Error(firebaseMessage(err));
  }
  return async (code) => {
    try {
      await confirmation.confirm(code);
    } catch (err) {
      throw new Error(firebaseMessage(err));
    }
  };
}

export async function getToken() {
  if (AUTH_MODE === 'dev') {
    if (!devPhone) throw new Error('Non connecté.');
    return `dev:${devPhone}`;
  }
  const { auth } = await firebase();
  if (!auth.currentUser) throw new Error('Non connecté.');
  return auth.currentUser.getIdToken();
}

export async function signOut() {
  if (AUTH_MODE === 'dev') {
    devPhone = null;
    storage.set(null);
    return;
  }
  const { auth, mod } = await firebase();
  await mod.signOut(auth);
}

function firebaseMessage(err) {
  const code = (err && err.code) || '';
  if (code.includes('invalid-verification-code')) return 'Code incorrect.';
  if (code.includes('code-expired')) return 'Code expiré. Demandez-en un nouveau.';
  if (code.includes('too-many-requests')) return 'Trop de tentatives. Réessayez plus tard.';
  if (code.includes('invalid-phone-number')) return 'Numéro de téléphone invalide.';
  return 'Connexion impossible. Réessayez.';
}
