// Adresse de l'API Dem.
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');

// 'dev' : connexion sans SMS (jeton "dev:+221..."), le backend doit être en AUTH_MODE=dev.
// 'firebase' : vrai code SMS via Firebase Auth.
export const AUTH_MODE = import.meta.env.VITE_AUTH_MODE === 'firebase' ? 'firebase' : 'dev';

export const FIREBASE_CONFIG = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Rafraîchissement automatique de l'aperçu et des courses.
export const REFRESH_MS = 15000;
