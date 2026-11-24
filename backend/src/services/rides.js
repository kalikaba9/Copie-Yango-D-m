const config = require('../config');
const { query } = require('../db');
const { badRequest, conflict, forbidden, notFound, isUniqueViolation } = require('../errors');
const { estimateRide, commissionFor, getTariff } = require('./pricing');
const { emitToUser } = require('./realtime');

const ACTIVE_STATUSES = ['requested', 'accepted', 'arrived', 'in_progress'];

// ---------------------------------------------------------------------------
// Lecture et mise en forme
// ---------------------------------------------------------------------------

const RIDE_VIEW_SQL = `
  SELECT r.*,
         pu.name AS passenger_name, pu.phone AS passenger_phone,
         pu.rating_sum AS passenger_rating_sum, pu.rating_count AS passenger_rating_count,
         du.name AS driver_name, du.phone AS driver_phone,
         du.rating_sum AS driver_rating_sum, du.rating_count AS driver_rating_count,
         d.vehicle_make, d.vehicle_model, d.vehicle_color, d.plate,
         d.lat AS driver_lat, d.lng AS driver_lng
    FROM rides r
    JOIN users pu ON pu.id = r.passenger_id
    LEFT JOIN users du ON du.id = r.driver_id
    LEFT JOIN drivers d ON d.user_id = r.driver_id`;

const avg = (sum, count) => (count ? Math.round((sum / count) * 10) / 10 : null);

// Les numéros de téléphone ne sont échangés qu'une fois la course acceptée
// (l'administration les voit toujours : includePhones).
function serializeRide(row, { forOffer = false, includePhones = false } = {}) {
  const matched =
    includePhones || (!forOffer && row.driver_id && ['accepted', 'arrived', 'in_progress'].includes(row.status));
  return {
    id: row.id,
    status: row.status,
    pickup: { label: row.pickup_label, lat: row.pickup_lat, lng: row.pickup_lng },
    dropoff: { label: row.dropoff_label, lat: row.dropoff_lat, lng: row.dropoff_lng },
    distanceKm: row.distance_km,
    durationMin: row.duration_min,
    price: row.price,
    commission: forOffer ? undefined : row.commission,
    paymentMethod: row.payment_method,
    cancelledBy: row.cancelled_by,
    ratingByPassenger: row.rating_by_passenger,
    ratingByDriver: row.rating_by_driver,
    passenger: {
      id: row.passenger_id,
      name: row.passenger_name,
      rating: avg(row.passenger_rating_sum, row.passenger_rating_count),
      phone: matched ? row.passenger_phone : undefined,
    },
    driver: row.driver_id && !forOffer
      ? {
          id: row.driver_id,
          name: row.driver_name,
          rating: avg(row.driver_rating_sum, row.driver_rating_count),
          phone: matched ? row.driver_phone : undefined,
          vehicle: { make: row.vehicle_make, model: row.vehicle_model, color: row.vehicle_color, plate: row.plate },
          location: row.driver_lat != null ? { lat: row.driver_lat, lng: row.driver_lng } : null,
        }
      : null,
    requestedAt: row.requested_at,
    acceptedAt: row.accepted_at,
    arrivedAt: row.arrived_at,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    cancelledAt: row.cancelled_at,
  };
}

async function loadRideRow(id) {
  const { rows } = await query(`${RIDE_VIEW_SQL} WHERE r.id = $1`, [id]);
  return rows[0] || null;
}

async function getRideForUser(id, user) {
  const row = await loadRideRow(id);
  if (!row) throw notFound('Course introuvable.');
  if (user.role !== 'admin' && row.passenger_id !== user.id && row.driver_id !== user.id) {
    throw forbidden();
  }
  return serializeRide(row);
}

async function getCurrentRide(user) {
  const { rows } = await query(
    `${RIDE_VIEW_SQL}
     WHERE (r.passenger_id = $1 OR r.driver_id = $1) AND r.status = ANY($2)
     ORDER BY r.requested_at DESC LIMIT 1`,
    [user.id, ACTIVE_STATUSES]
  );
  return rows[0] ? serializeRide(rows[0]) : null;
}

// Prévient le passager et le chauffeur qu'une course a changé.
async function broadcastRide(id) {
  const row = await loadRideRow(id);
  if (!row) return null;
  const ride = serializeRide(row);
  emitToUser(row.passenger_id, 'ride:updated', ride);
  if (row.driver_id) emitToUser(row.driver_id, 'ride:updated', ride);
  return ride;
}

// ---------------------------------------------------------------------------
// Mise en relation (dispatch)
// ---------------------------------------------------------------------------

// rideId -> { timer, driverIds } : offres envoyées et pas encore acceptées.
const openOffers = new Map();

function closeOffer(rideId, { exceptDriverId } = {}) {
  const offer = openOffers.get(rideId);
  if (!offer) return;
  clearTimeout(offer.timer);
  openOffers.delete(rideId);
  for (const driverId of offer.driverIds) {
    if (driverId !== exceptDriverId) emitToUser(driverId, 'ride:offer_closed', { rideId });
  }
}

async function findNearbyDrivers(point) {
  const { radiusKm, maxDrivers, locationMaxAgeSec } = config.matching;
  const { rows } = await query(
    `SELECT * FROM (
       SELECT d.user_id,
              6371 * 2 * asin(sqrt(
                power(sin(radians(d.lat - $1) / 2), 2) +
                cos(radians($1)) * cos(radians(d.lat)) * power(sin(radians(d.lng - $2) / 2), 2)
              )) AS distance_km
         FROM drivers d
        WHERE d.status = 'approved'
          AND d.is_online
          AND d.lat BETWEEN $1 - $3 / 111.0 AND $1 + $3 / 111.0
          AND d.location_updated_at > now() - make_interval(secs => $5)
          AND NOT EXISTS (
            SELECT 1 FROM rides r
             WHERE r.driver_id = d.user_id AND r.status IN ('accepted', 'arrived', 'in_progress'))
     ) s
     WHERE s.distance_km <= $3
     ORDER BY s.distance_km
     LIMIT $4`,
    [point.lat, point.lng, radiusKm, maxDrivers, locationMaxAgeSec]
  );
  return rows;
}

async function markNoDriver(rideId) {
  const { rowCount } = await query(
    `UPDATE rides SET status = 'no_driver', cancelled_by = 'system', cancelled_at = now()
      WHERE id = $1 AND status = 'requested'`,
    [rideId]
  );
  if (rowCount) await broadcastRide(rideId);
}

// Propose la course aux chauffeurs les plus proches ; le premier qui accepte l'obtient.
async function dispatchRide(rideId) {
  const row = await loadRideRow(rideId);
  if (!row || row.status !== 'requested') return;

  const drivers = await findNearbyDrivers({ lat: row.pickup_lat, lng: row.pickup_lng });
  if (!drivers.length) {
    await markNoDriver(rideId);
    return;
  }

  const offer = serializeRide(row, { forOffer: true });
  for (const d of drivers) {
    emitToUser(d.user_id, 'ride:new', {
      ...offer,
      distanceToPickupKm: Math.round(d.distance_km * 100) / 100,
      expiresInSec: config.matching.offerTimeoutSec,
    });
  }

  const timer = setTimeout(() => {
    closeOffer(rideId);
    markNoDriver(rideId).catch((err) => console.error('markNoDriver', err));
  }, config.matching.offerTimeoutSec * 1000);
  timer.unref();
  openOffers.set(rideId, { timer, driverIds: drivers.map((d) => d.user_id) });
}

// ---------------------------------------------------------------------------
// Cycle de vie d'une course
// ---------------------------------------------------------------------------

async function estimate(pickup, dropoff) {
  return estimateRide(pickup, dropoff, await getTariff());
}

async function createRide(passenger, { pickup, dropoff, paymentMethod = 'cash' }) {
  if (!config.paymentMethods.includes(paymentMethod)) {
    throw badRequest(`Mode de paiement non disponible pour le moment : ${paymentMethod}.`);
  }
  const { distanceKm, durationMin, price } = await estimate(pickup, dropoff);
  let rideId;
  try {
    const { rows } = await query(
      `INSERT INTO rides (passenger_id, pickup_label, pickup_lat, pickup_lng,
                          dropoff_label, dropoff_lat, dropoff_lng,
                          distance_km, duration_min, price, payment_method)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING id`,
      [passenger.id, pickup.label, pickup.lat, pickup.lng, dropoff.label, dropoff.lat, dropoff.lng,
        distanceKm, durationMin, price, paymentMethod]
    );
    rideId = rows[0].id;
  } catch (err) {
    if (isUniqueViolation(err, 'rides_one_active_per_passenger')) {
      throw conflict('Vous avez déjà une course en cours.');
    }
    throw err;
  }
  await dispatchRide(rideId);
  return serializeRide(await loadRideRow(rideId));
}

async function acceptRide(rideId, driverUser) {
  let rowCount;
  try {
    ({ rowCount } = await query(
      `UPDATE rides SET status = 'accepted', driver_id = $2, accepted_at = now()
        WHERE id = $1 AND status = 'requested'`,
      [rideId, driverUser.id]
    ));
  } catch (err) {
    if (isUniqueViolation(err, 'rides_one_active_per_driver')) {
      throw conflict('Vous avez déjà une course en cours.');
    }
    throw err;
  }
  if (!rowCount) throw conflict('Cette course a déjà été prise ou annulée.');
  closeOffer(rideId, { exceptDriverId: driverUser.id });
  return broadcastRide(rideId);
}

// Étapes du chauffeur : arrivé -> passager à bord -> terminée.
const DRIVER_STEPS = {
  arrived: { from: 'accepted', set: 'arrived_at = now()' },
  in_progress: { from: 'arrived', set: 'started_at = now()' },
  completed: { from: 'in_progress', set: 'completed_at = now(), commission = $3' },
};

async function advanceRide(rideId, driverUser, to) {
  const step = DRIVER_STEPS[to];
  const params = [rideId, driverUser.id];
  if (to === 'completed') {
    const { rows } = await query('SELECT price FROM rides WHERE id = $1', [rideId]);
    if (!rows[0]) throw notFound('Course introuvable.');
    params.push(commissionFor(rows[0].price, await getTariff()));
  }
  const { rowCount } = await query(
    `UPDATE rides SET status = '${to}', ${step.set}
      WHERE id = $1 AND driver_id = $2 AND status = '${step.from}'`,
    params
  );
  if (!rowCount) throw conflict('Action impossible à cette étape de la course.');
  return broadcastRide(rideId);
}

async function cancelRide(rideId, user) {
  const row = await loadRideRow(rideId);
  if (!row) throw notFound('Course introuvable.');

  let by;
  let allowed;
  if (row.passenger_id === user.id) {
    by = 'passenger';
    allowed = ['requested', 'accepted', 'arrived'];
  } else if (row.driver_id === user.id) {
    by = 'driver';
    allowed = ['accepted', 'arrived'];
  } else {
    throw forbidden();
  }

  const { rowCount } = await query(
    `UPDATE rides SET status = 'cancelled', cancelled_by = $2, cancelled_at = now()
      WHERE id = $1 AND status = ANY($3)`,
    [rideId, by, allowed]
  );
  if (!rowCount) throw conflict('Cette course ne peut plus être annulée.');
  closeOffer(rideId);
  return broadcastRide(rideId);
}

// Le passager note le chauffeur, le chauffeur note le passager. Une fois chacun.
async function rateRide(rideId, user, stars) {
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw badRequest('La note doit aller de 1 à 5.');
  const row = await loadRideRow(rideId);
  if (!row) throw notFound('Course introuvable.');

  let column;
  let ratedUserId;
  if (row.passenger_id === user.id) {
    column = 'rating_by_passenger';
    ratedUserId = row.driver_id;
  } else if (row.driver_id === user.id) {
    column = 'rating_by_driver';
    ratedUserId = row.passenger_id;
  } else {
    throw forbidden();
  }

  const { rowCount } = await query(
    `UPDATE rides SET ${column} = $2 WHERE id = $1 AND status = 'completed' AND ${column} IS NULL`,
    [rideId, stars]
  );
  if (!rowCount) throw conflict('Course non terminée ou déjà notée.');
  await query(
    'UPDATE users SET rating_sum = rating_sum + $2, rating_count = rating_count + 1 WHERE id = $1',
    [ratedUserId, stars]
  );
  return serializeRide(await loadRideRow(rideId));
}

// ---------------------------------------------------------------------------
// Chauffeurs
// ---------------------------------------------------------------------------

// Met à jour la position et la relaie au passager si une course est en cours.
async function updateDriverLocation(driverUserId, { lat, lng }) {
  const { rowCount } = await query(
    'UPDATE drivers SET lat = $2, lng = $3, location_updated_at = now() WHERE user_id = $1',
    [driverUserId, lat, lng]
  );
  if (!rowCount) return false;
  const { rows } = await query(
    `SELECT id, passenger_id FROM rides
      WHERE driver_id = $1 AND status IN ('accepted', 'arrived', 'in_progress')`,
    [driverUserId]
  );
  if (rows[0]) {
    emitToUser(rows[0].passenger_id, 'ride:driver_location', { rideId: rows[0].id, lat, lng });
  }
  return true;
}

// Gains d'une journée (date AAAA-MM-JJ, heure de Dakar = UTC).
async function driverEarnings(driverUserId, date) {
  const { rows } = await query(
    `SELECT id, pickup_label, dropoff_label, price, commission, payment_method, completed_at
       FROM rides
      WHERE driver_id = $1 AND status = 'completed'
        AND completed_at >= $2::date AND completed_at < $2::date + 1
      ORDER BY completed_at DESC`,
    [driverUserId, date]
  );
  const gross = rows.reduce((s, r) => s + r.price, 0);
  const commission = rows.reduce((s, r) => s + (r.commission || 0), 0);
  return {
    date,
    rides: rows.length,
    gross,
    commission,
    net: gross - commission,
    items: rows.map((r) => ({
      id: r.id,
      pickupLabel: r.pickup_label,
      dropoffLabel: r.dropoff_label,
      price: r.price,
      commission: r.commission,
      paymentMethod: r.payment_method,
      completedAt: r.completed_at,
    })),
  };
}

module.exports = {
  ACTIVE_STATUSES,
  serializeRide,
  getRideForUser,
  getCurrentRide,
  estimate,
  createRide,
  acceptRide,
  advanceRide,
  cancelRide,
  rateRide,
  updateDriverLocation,
  driverEarnings,
};
