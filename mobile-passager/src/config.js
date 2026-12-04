// Adresse de l'API. Sur l'émulateur Android, 10.0.2.2 = l'ordinateur hôte.
// Sur un vrai téléphone : l'adresse IP de l'ordinateur sur le Wi-Fi, ex. http://192.168.1.20:3000
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:3000').replace(/\/+$/, '');

// 'dev' : connexion sans SMS (n'importe quel code à 6 chiffres), fonctionne dans Expo Go.
// 'firebase' : vrai code SMS, nécessite un build de développement.
// Mode démo : aucun serveur, tout est simulé dans l'application (EXPO_PUBLIC_DEMO=1).
export const DEMO = process.env.EXPO_PUBLIC_DEMO === '1';

export const AUTH_MODE = !DEMO && process.env.EXPO_PUBLIC_AUTH_MODE === 'firebase' ? 'firebase' : 'dev';

// Centre de la carte si la position n'est pas encore connue : Dakar.
export const DAKAR = { lat: 14.7167, lng: -17.4677 };
