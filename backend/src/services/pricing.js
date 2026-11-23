const { query } = require('../db');

const EARTH_RADIUS_KM = 6371;
const toRad = (deg) => (deg * Math.PI) / 180;

// Distance à vol d'oiseau entre deux points { lat, lng }, en km.
function haversineKm(a, b) {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

// Prix fixe annoncé au passager avant la commande.
// MVP : distance estimée sans appel à Google Maps (vol d'oiseau × facteur route).
// Plus tard : remplacer distanceKm/durationMin par l'API Directions, la formule reste la même.
function estimateRide(pickup, dropoff, tariff) {
  const distanceKm = Math.round(haversineKm(pickup, dropoff) * tariff.roadFactor * 100) / 100;
  const durationMin = Math.max(1, Math.round((distanceKm / tariff.avgSpeedKmh) * 60));
  const raw = tariff.baseFare + tariff.perKm * distanceKm + tariff.perMinute * durationMin;
  const rounded = Math.ceil(raw / tariff.rounding) * tariff.rounding;
  return { distanceKm, durationMin, price: Math.max(tariff.minimumFare, rounded) };
}

function commissionFor(price, tariff) {
  return Math.round(price * tariff.commissionRate);
}

function tariffFromRow(row) {
  return {
    baseFare: row.base_fare,
    perKm: row.per_km,
    perMinute: row.per_minute,
    minimumFare: row.minimum_fare,
    rounding: row.rounding,
    roadFactor: row.road_factor,
    avgSpeedKmh: row.avg_speed_kmh,
    commissionRate: row.commission_rate,
    updatedAt: row.updated_at,
  };
}

async function getTariff() {
  const { rows } = await query('SELECT * FROM tariff WHERE id = 1');
  return tariffFromRow(rows[0]);
}

module.exports = { haversineKm, estimateRide, commissionFor, tariffFromRow, getTariff };
