const path = require('path');
const config = require('./config');
const { query } = require('./db');
const { unauthorized, forbidden } = require('./errors');

const PHONE_RE = /^\+\d{8,15}$/;

let firebaseAuth = null;
function getFirebaseAuth() {
  if (!firebaseAuth) {
    const { initializeApp, cert, applicationDefault } = require('firebase-admin/app');
    const { getAuth } = require('firebase-admin/auth');
    const credential = config.firebaseServiceAccountPath
      ? cert(require(path.resolve(config.firebaseServiceAccountPath)))
      : applicationDefault();
    firebaseAuth = getAuth(initializeApp({ credential }));
  }
  return firebaseAuth;
}

// Jeton -> numéro de téléphone vérifié.
async function phoneFromToken(token) {
  if (!token || typeof token !== 'string') throw unauthorized();

  if (config.authMode === 'dev') {
    // Format : "dev:+221770000000" ou "dev:+221770000000:<code d'accès bêta>"
    const [phone = '', code = ''] = token.startsWith('dev:') ? token.slice(4).split(':') : [];
    if (!PHONE_RE.test(phone)) throw unauthorized('Jeton de test invalide (format : dev:+221770000000).');
    if (config.betaAccessCode && code !== config.betaAccessCode) {
      throw unauthorized('Code d’accès incorrect. Demandez le code de la bêta à l’équipe Dem.');
    }
    return phone;
  }

  let decoded;
  try {
    decoded = await getFirebaseAuth().verifyIdToken(token);
  } catch {
    throw unauthorized('Session expirée ou invalide. Reconnectez-vous.');
  }
  if (!decoded.phone_number) throw unauthorized('Ce compte n’a pas de numéro de téléphone vérifié.');
  return decoded.phone_number;
}

// Jeton -> utilisateur (créé à la première connexion).
async function userFromToken(token) {
  const phone = await phoneFromToken(token);
  const role = config.adminPhones.includes(phone) ? 'admin' : 'passenger';
  const { rows } = await query(
    `INSERT INTO users (phone, role) VALUES ($1, $2)
     ON CONFLICT (phone) DO UPDATE SET phone = EXCLUDED.phone
     RETURNING *`,
    [phone, role]
  );
  let user = rows[0];
  if (role === 'admin' && user.role !== 'admin') {
    ({ rows: [user] } = await query(`UPDATE users SET role = 'admin' WHERE id = $1 RETURNING *`, [user.id]));
  }
  return user;
}

function bearer(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

async function authenticate(req, res, next) {
  req.user = await userFromToken(bearer(req));
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) throw forbidden();
    next();
  };
}

// Chauffeur validé par l'admin, profil chargé dans req.driver.
async function requireApprovedDriver(req, res, next) {
  const { rows } = await query('SELECT * FROM drivers WHERE user_id = $1', [req.user.id]);
  const driver = rows[0];
  if (!driver) throw forbidden('Vous n’êtes pas inscrit comme chauffeur.');
  if (driver.status !== 'approved') throw forbidden('Votre compte chauffeur n’est pas encore validé.');
  req.driver = driver;
  next();
}

module.exports = { phoneFromToken, userFromToken, authenticate, requireRole, requireApprovedDriver };
