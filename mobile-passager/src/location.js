import * as Location from 'expo-location';

export async function ensureLocationPermission() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Autorisez la localisation pour que le chauffeur sache où vous chercher.');
  }
}

export async function getCurrentPoint() {
  const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  return { lat: p.coords.latitude, lng: p.coords.longitude };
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
