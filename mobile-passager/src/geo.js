const toRad = (deg) => (deg * Math.PI) / 180;

export function haversineKm(a, b) {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// Estimation simple du temps d'arrivée du chauffeur (route ≈ vol d'oiseau × 1,3, 20 km/h en ville).
export function etaMinutes(from, to) {
  if (!from || !to) return null;
  return Math.max(1, Math.round(((haversineKm(from, to) * 1.3) / 20) * 60));
}
