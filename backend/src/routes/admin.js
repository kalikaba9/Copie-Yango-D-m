const { Router } = require('express');
const { query } = require('../db');
const { badRequest, notFound } = require('../errors');
const { parseId, isNumber } = require('../validation');
const { tariffFromRow } = require('../services/pricing');
const { serializeRide } = require('../services/rides');

const router = Router();

// Aperçu d'une journée (?date=AAAA-MM-JJ, par défaut aujourd'hui ; heure de Dakar = UTC).
router.get('/stats', async (req, res) => {
  const date = req.query.date || new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw badRequest('date doit être au format AAAA-MM-JJ.');

  const [{ rows: [now] }, { rows: byStatus }, { rows: [money] }] = await Promise.all([
    query(`SELECT
      (SELECT count(*) FROM drivers WHERE status = 'approved' AND is_online)::int AS online_drivers,
      (SELECT count(*) FROM drivers WHERE status = 'approved')::int AS approved_drivers,
      (SELECT count(*) FROM drivers WHERE status = 'pending')::int AS pending_drivers,
      (SELECT count(*) FROM users WHERE role = 'passenger')::int AS passengers,
      (SELECT count(*) FROM rides WHERE status IN ('requested', 'accepted', 'arrived', 'in_progress'))::int AS active_rides`),
    query(
      `SELECT status, count(*)::int AS n FROM rides
        WHERE requested_at >= $1::date AND requested_at < $1::date + 1
        GROUP BY status`,
      [date]
    ),
    query(
      `SELECT coalesce(sum(price), 0)::int AS gross, coalesce(sum(commission), 0)::int AS commission
         FROM rides
        WHERE status = 'completed' AND completed_at >= $1::date AND completed_at < $1::date + 1`,
      [date]
    ),
  ]);

  const rides = Object.fromEntries(byStatus.map((r) => [r.status, r.n]));
  const requested = byStatus.reduce((s, r) => s + r.n, 0);
  res.json({
    date,
    drivers: { online: now.online_drivers, approved: now.approved_drivers, pending: now.pending_drivers },
    passengers: now.passengers,
    activeRides: now.active_rides,
    rides: {
      requested,
      completed: rides.completed || 0,
      cancelled: rides.cancelled || 0,
      noDriver: rides.no_driver || 0,
    },
    gross: money.gross,
    commission: money.commission,
  });
});

// Chauffeurs, filtrables par statut : ?status=pending
router.get('/drivers', async (req, res) => {
  const { status } = req.query;
  const { rows } = await query(
    `SELECT d.*, u.phone, u.name, u.rating_sum, u.rating_count
       FROM drivers d JOIN users u ON u.id = d.user_id
      WHERE ($1::text IS NULL OR d.status = $1)
      ORDER BY d.created_at DESC`,
    [status || null]
  );
  res.json({
    drivers: rows.map((d) => ({
      userId: d.user_id,
      phone: d.phone,
      name: d.name,
      status: d.status,
      isOnline: d.is_online,
      licenseNumber: d.license_number,
      vehicle: { make: d.vehicle_make, model: d.vehicle_model, color: d.vehicle_color, plate: d.plate },
      rating: d.rating_count ? Math.round((d.rating_sum / d.rating_count) * 10) / 10 : null,
      createdAt: d.created_at,
    })),
  });
});

async function setDriverStatus(req, res, status) {
  const { rows } = await query(
    `UPDATE drivers SET status = $2, is_online = CASE WHEN $2 = 'approved' THEN is_online ELSE false END
      WHERE user_id = $1 RETURNING user_id, status`,
    [parseId(req.params.userId), status]
  );
  if (!rows[0]) throw notFound('Chauffeur introuvable.');
  res.json({ userId: rows[0].user_id, status: rows[0].status });
}

router.post('/drivers/:userId/approve', (req, res) => setDriverStatus(req, res, 'approved'));
router.post('/drivers/:userId/suspend', (req, res) => setDriverStatus(req, res, 'suspended'));

// Grille tarifaire.
const TARIFF_FIELDS = {
  baseFare: 'base_fare',
  perKm: 'per_km',
  perMinute: 'per_minute',
  minimumFare: 'minimum_fare',
  rounding: 'rounding',
  roadFactor: 'road_factor',
  avgSpeedKmh: 'avg_speed_kmh',
  commissionRate: 'commission_rate',
};

router.get('/tariff', async (req, res) => {
  const { rows } = await query('SELECT * FROM tariff WHERE id = 1');
  res.json({ tariff: tariffFromRow(rows[0]) });
});

router.put('/tariff', async (req, res) => {
  const sets = [];
  const values = [];
  for (const [key, column] of Object.entries(TARIFF_FIELDS)) {
    if (req.body[key] === undefined) continue;
    const v = req.body[key];
    if (!isNumber(v) || v < 0) throw badRequest(`${key} doit être un nombre positif.`);
    if (key === 'commissionRate' && v > 1) throw badRequest('commissionRate va de 0 à 1 (0.1 = 10 %).');
    if ((key === 'rounding' || key === 'avgSpeedKmh' || key === 'roadFactor') && v === 0) {
      throw badRequest(`${key} ne peut pas valoir 0.`);
    }
    values.push(v);
    sets.push(`${column} = $${values.length}`);
  }
  if (!sets.length) throw badRequest('Aucun champ à modifier.');
  const { rows } = await query(
    `UPDATE tariff SET ${sets.join(', ')}, updated_at = now() WHERE id = 1 RETURNING *`,
    values
  );
  res.json({ tariff: tariffFromRow(rows[0]) });
});

// Dernières courses, filtrables : ?status=completed&limit=50
router.get('/rides', async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const { rows } = await query(
    `SELECT r.*, pu.name AS passenger_name, pu.phone AS passenger_phone,
            pu.rating_sum AS passenger_rating_sum, pu.rating_count AS passenger_rating_count,
            du.name AS driver_name, du.phone AS driver_phone,
            du.rating_sum AS driver_rating_sum, du.rating_count AS driver_rating_count,
            d.vehicle_make, d.vehicle_model, d.vehicle_color, d.plate, d.lat AS driver_lat, d.lng AS driver_lng
       FROM rides r
       JOIN users pu ON pu.id = r.passenger_id
       LEFT JOIN users du ON du.id = r.driver_id
       LEFT JOIN drivers d ON d.user_id = r.driver_id
      WHERE ($1::text IS NULL OR r.status = $1)
      ORDER BY r.requested_at DESC
      LIMIT $2`,
    [req.query.status || null, limit]
  );
  res.json({ rides: rows.map((r) => serializeRide(r, { includePhones: true })) });
});

module.exports = router;
