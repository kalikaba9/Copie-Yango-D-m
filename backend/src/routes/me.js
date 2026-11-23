const { Router } = require('express');
const { query } = require('../db');
const { requiredString } = require('../validation');

const router = Router();

// Profil de l'utilisateur connecté (créé automatiquement à la première connexion).
router.get('/', async (req, res) => {
  const { rows } = await query('SELECT * FROM drivers WHERE user_id = $1', [req.user.id]);
  res.json({ user: publicUser(req.user), driver: rows[0] ? publicDriver(rows[0]) : null });
});

router.patch('/', async (req, res) => {
  const name = requiredString(req.body.name, 'name', 60);
  const { rows } = await query('UPDATE users SET name = $2 WHERE id = $1 RETURNING *', [req.user.id, name]);
  res.json({ user: publicUser(rows[0]) });
});

function publicUser(u) {
  return {
    id: u.id,
    phone: u.phone,
    name: u.name,
    role: u.role,
    rating: u.rating_count ? Math.round((u.rating_sum / u.rating_count) * 10) / 10 : null,
  };
}

function publicDriver(d) {
  return {
    status: d.status,
    isOnline: d.is_online,
    licenseNumber: d.license_number,
    vehicle: { make: d.vehicle_make, model: d.vehicle_model, color: d.vehicle_color, plate: d.plate },
  };
}

module.exports = { router, publicUser, publicDriver };
