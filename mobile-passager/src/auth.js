import * as SecureStore from 'expo-secure-store';
import { AUTH_MODE } from './config';

// Connexion par numéro de téléphone.
//  - mode 'firebase' : vrai code SMS (Firebase Auth), nécessite un build de développement.
//  - mode 'dev'      : aucun SMS, n'importe quel code à 6 chiffres ; jeton "dev:+221...".

const DEV_KEY = 'dem_passenger_dev_phone';
let devPhone = null;

let fb = null;
function firebase() {
  // Chargé seulement en mode firebase : le module natif n'existe pas dans Expo Go.
  if (!fb) {
    const mod = require('@react-native-firebase/auth');
    fb = { mod, auth: mod.getAuth() };
  }
  return fb;
}

// Au démarrage : y a-t-il déjà une session ?
export async function restoreSession() {
  if (AUTH_MODE === 'dev') {
    devPhone = await SecureStore.getItemAsync(DEV_KEY);
    return Boolean(devPhone);
  }
  const { mod, auth } = firebase();
  if (auth.currentUser) return true;
  return new Promise((resolve) => {
    const unsubscribe = mod.onAuthStateChanged(auth, (user) => {
      unsubscribe();
      resolve(Boolean(user));
    });
  });
}

// Envoie le code par SMS. Renvoie une fonction pour valider le code reçu.
export async function sendCode(phone) {
  if (AUTH_MODE === 'dev') {
    return async (code) => {
      if (!/^\d{6}$/.test(code)) throw new Error('Le code contient 6 chiffres.');
      // Le code tapé sert de code d'accès bêta quand le serveur en demande un.
      devPhone = `${phone}:${code}`;
      await SecureStore.setItemAsync(DEV_KEY, devPhone);
    };
  }
  const { mod, auth } = firebase();
  let confirmation;
  try {
    confirmation = await mod.signInWithPhoneNumber(auth, phone);
  } catch (err) {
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
  const user = firebase().auth.currentUser;
  if (!user) throw new Error('Non connecté.');
  return user.getIdToken();
}

export async function signOut() {
  if (AUTH_MODE === 'dev') {
    devPhone = null;
    await SecureStore.deleteItemAsync(DEV_KEY);
    return;
  }
  const { mod, auth } = firebase();
  await mod.signOut(auth);
}

function firebaseMessage(err) {
  const code = (err && err.code) || '';
  if (code.includes('invalid-verification-code')) return 'Code incorrect.';
  if (code.includes('code-expired') || code.includes('session-expired')) return 'Code expiré. Demandez-en un nouveau.';
  if (code.includes('too-many-requests')) return 'Trop de tentatives. Réessayez plus tard.';
  if (code.includes('invalid-phone-number')) return 'Numéro de téléphone invalide.';
  if (code.includes('network')) return 'Pas de connexion. Vérifiez votre réseau.';
  return 'Connexion impossible. Réessayez.';
}
