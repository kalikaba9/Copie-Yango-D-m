const express = require('express');
const cors = require('cors');
const config = require('./config');
const { query } = require('./db');
const { authenticate, requireRole } = require('./auth');
const { HttpError } = require('./errors');

function createApp() {
  const app = express();
  app.use(cors(config.corsOrigins.length ? { origin: config.corsOrigins } : undefined));
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', async (req, res) => {
    await query('SELECT 1');
    res.json({ ok: true });
  });

  app.use('/api/me', authenticate, require('./routes/me').router);
  app.use('/api/drivers', authenticate, require('./routes/drivers'));
  app.use('/api/rides', authenticate, require('./routes/rides'));
  app.use('/api/admin', authenticate, requireRole('admin'), require('./routes/admin'));

  app.use((req, res) => res.status(404).json({ error: 'Route introuvable.' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON invalide.' });
    console.error(err);
    res.status(500).json({ error: 'Erreur interne. Réessayez.' });
  });

  return app;
}

module.exports = { createApp };
