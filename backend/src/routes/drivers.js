const { Router } = require('express');
const { query } = require('../db');
const { requireApprovedDriver } = require('../auth');
const { badRequest, conflict, forbidden, isUniqueViolation } = require('../errors');
const { requiredString, parsePoint } = require('../validation');
const rides = require('../services/rides');
const { publicDriver } = require('./me');

const router = Router();

// Inscription chauffeur : le compte reste "pending" jusqu'à validation par l'admin.
router.post('/register', async (req, res) => {
  if (req.user.role === 'admin') throw forbidden('Un administrateur ne peut pas s’inscrire comme chauffeur.');
  const vehicle = req.body.vehicle || {};
  const values = [
    req.user.id,
    requiredString(req.body.licenseNumber, 'licenseNumber', 40),
    requiredString(vehicle.make, 'vehicle.make', 40),
    requiredString(vehicle.model, 'vehicle.model', 40),
    requiredString(vehicle.color, 'vehicle.color', 30),
    requiredString(vehicle.plate, 'vehicle.plate', 20).toUpperCase(),
  ];
  let driver;
  try {
    ({ rows: [driver] } = await query(
      `INSERT INTO drivers (user_id, license_number, vehicle_make, vehicle_model, vehicle_color, plate)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      values
    ));
  } catch (err) {
    if (isUniqueViolation(err, 'drivers_pkey')) throw conflict('Vous êtes déjà inscrit comme chauffeur.');
    if (isUniqueViolation(err, 'drivers_plate_key')) throw conflict('Cette plaque est déjà enregistrée.');
    throw err;
  }
  await query(`UPDATE users SET role = 'driver' WHERE id = $1`, [req.user.id]);
  res.status(201).json({ driver: publicDriver(driver) });
});

// Passer en ligne (avec sa position) ou hors ligne.
router.post('/me/status', requireApprovedDriver, async (req, res) => {
  const { online } = req.body;
  if (typeof online !== 'boolean') throw badRequest('online doit valoir true ou false.');
  if (online) {
    const { lat, lng } = parsePoint(req.body.location, 'location');
    await query(
      `UPDATE drivers SET is_online = true, lat = $2, lng = $3, location_updated_at = now() WHERE user_id = $1`,
      [req.user.id, lat, lng]
    );
  } else {
    await query('UPDATE drivers SET is_online = false WHERE user_id = $1', [req.user.id]);
  }
  res.json({ online });
});

// Position GPS (l'application peut aussi l'envoyer par Socket.IO : "driver:location").
router.post('/me/location', requireApprovedDriver, async (req, res) => {
  const { lat, lng } = parsePoint(req.body, 'location');
  await rides.updateDriverLocation(req.user.id, { lat, lng });
  res.json({ ok: true });
});

// Gains du jour (ou ?date=AAAA-MM-JJ).
router.get('/me/earnings', requireApprovedDriver, async (req, res) => {
  const date = req.query.date || new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw badRequest('date doit être au format AAAA-MM-JJ.');
  res.json(await rides.driverEarnings(req.user.id, date));
});

module.exports = router;
