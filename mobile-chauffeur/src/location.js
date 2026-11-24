import * as Location from 'expo-location';
import { LOCATION_DISTANCE_M, LOCATION_INTERVAL_MS } from './config';

const toPoint = (p) => ({ lat: p.coords.latitude, lng: p.coords.longitude });

export async function ensureLocationPermission() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Autorisez la localisation pour recevoir des courses.');
  }
}

export async function getCurrentPoint() {
  const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  return toPoint(position);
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
