// Adresse de l'API. Par défaut : le serveur en ligne sur Render.
// Pour un backend lancé sur votre ordinateur : EXPO_PUBLIC_API_URL=http://<IP de l'ordinateur sur le Wi-Fi>:3000
// (sur l'émulateur Android : http://10.0.2.2:3000)
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://dem-api-wa5i.onrender.com').replace(/\/+$/, '');

// 'dev' : connexion sans SMS (n'importe quel code à 6 chiffres), fonctionne dans Expo Go.
// 'firebase' : vrai code SMS, nécessite un build de développement.
// Mode démo : aucun serveur, tout est simulé dans l'application (EXPO_PUBLIC_DEMO=1).
export const DEMO = process.env.EXPO_PUBLIC_DEMO === '1';

export const AUTH_MODE = !DEMO && process.env.EXPO_PUBLIC_AUTH_MODE === 'firebase' ? 'firebase' : 'dev';

// Centre de la carte si la position n'est pas encore connue : Dakar.
export const DAKAR = { lat: 14.7167, lng: -17.4677 };
