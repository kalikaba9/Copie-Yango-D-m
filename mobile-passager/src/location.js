import * as Location from 'expo-location';

export async function ensureLocationPermission() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Autorisez la localisation pour que le chauffeur sache où vous chercher.');
  }
}

const toPoint = (p) => ({ lat: p.coords.latitude, lng: p.coords.longitude });

// Position rapide : d'abord la dernière position connue du téléphone (instantané),
// sinon une nouvelle mesure, abandonnée après 10 s.
export async function getCurrentPoint() {
  const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000, requiredAccuracy: 300 }).catch(() => null);
  if (last) return toPoint(last);
  const fresh = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  const timeout = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('Position introuvable. Activez la localisation ou choisissez le départ sur la carte.')), 10000)
  );
  return toPoint(await Promise.race([fresh, timeout]));
}

// Nom lisible d'un point (rue ou quartier), avec le géocodeur du téléphone.
export async function describePoint(point, fallback) {
  try {
    const [place] = await Location.reverseGeocodeAsync({ latitude: point.lat, longitude: point.lng });
    if (place) {
      const label = [place.street || place.name, place.district || place.city].filter(Boolean).join(', ');
      if (label) return label;
    }
  } catch {
    // pas de réseau ou géocodeur indisponible
  }
  return fallback;
}
