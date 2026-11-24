// Même formule que le backend (backend/src/services/pricing.js), pour simuler un tarif avant de l'enregistrer.
// distanceKm = distance par la route.
export function simulatePrice(distanceKm, t) {
  const durationMin = Math.max(1, Math.round((distanceKm / t.avgSpeedKmh) * 60));
  const raw = t.baseFare + t.perKm * distanceKm + t.perMinute * durationMin;
  const price = Math.max(t.minimumFare, Math.ceil(raw / t.rounding) * t.rounding);
  const commission = Math.round(price * t.commissionRate);
  return { durationMin, price, commission, driverNet: price - commission };
}
