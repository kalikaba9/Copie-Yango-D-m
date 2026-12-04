import * as Location from 'expo-location';
import { LOCATION_DISTANCE_M, LOCATION_INTERVAL_MS } from './config';

const toPoint = (p) => ({ lat: p.coords.latitude, lng: p.coords.longitude });

export async function ensureLocationPermission() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Autorisez la localisation pour recevoir des courses.');
  }
}

// Position rapide : d'abord la dernière position connue du téléphone (instantané),
// sinon une nouvelle mesure, abandonnée après 10 s.
export async function getCurrentPoint() {
  const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000, requiredAccuracy: 300 }).catch(() => null);
  if (last) return toPoint(last);
  const fresh = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  const timeout = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('Position introuvable. Activez la localisation et réessayez.')), 10000)
  );
  return toPoint(await Promise.race([fresh, timeout]));
}

// Suit la position tant que l'application est ouverte. Renvoie un abonnement (.remove()).
export function watchPoint(onPoint) {
  return Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.High,
      timeInterval: LOCATION_INTERVAL_MS,
      distanceInterval: LOCATION_DISTANCE_M,
    },
    (position) => onPoint(toPoint(position))
  );
}
