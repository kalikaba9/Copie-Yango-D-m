require('dotenv').config({ quiet: true });

function list(value) {
  return (value || '').split(',').map((s) => s.trim()).filter(Boolean);
}

const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 3000,
  databaseUrl: process.env.DATABASE_URL || 'postgres://postgres@localhost:5432/dem',

  // 'firebase' en production : le jeton vient de Firebase Auth (connexion par SMS).
  // 'dev' pour tester sans Firebase : le jeton est simplement "dev:+221770000000".
  authMode: process.env.AUTH_MODE || 'firebase',
  firebaseServiceAccountPath: process.env.FIREBASE_SERVICE_ACCOUNT_PATH || '',
  // Bêta en ligne sans SMS : code à 6 chiffres que les testeurs tapent à la place du code SMS.
  // Vide = n'importe quel code (à réserver au développement sur votre ordinateur).
  betaAccessCode: (process.env.BETA_ACCESS_CODE || '').trim(),

  // Numéros qui deviennent administrateurs à leur première connexion.
  adminPhones: list(process.env.ADMIN_PHONES),
  corsOrigins: list(process.env.CORS_ORIGINS),

  // Modes de paiement acceptés. MVP : espèces seulement.
  paymentMethods: list(process.env.PAYMENT_METHODS).length ? list(process.env.PAYMENT_METHODS) : ['cash'],

  matching: {
    radiusKm: Number(process.env.MATCH_RADIUS_KM) || 5,
    maxDrivers: Number(process.env.MATCH_MAX_DRIVERS) || 5,
    offerTimeoutSec: Number(process.env.OFFER_TIMEOUT_SEC) || 60,
    // Un chauffeur dont la position date de plus longtemps n'est pas proposé.
    locationMaxAgeSec: Number(process.env.LOCATION_MAX_AGE_SEC) || 300,
  },
};

// En ligne, le mode test (sans SMS) n'est permis que protégé par un code d'accès bêta.
if (config.env === 'production' && config.authMode === 'dev' && !config.betaAccessCode) {
  throw new Error('AUTH_MODE=dev en production exige BETA_ACCESS_CODE (code d’accès des testeurs).');
}

module.exports = config;
