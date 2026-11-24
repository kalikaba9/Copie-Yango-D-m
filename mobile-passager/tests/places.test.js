import { PLACES, searchPlaces } from '../src/places';
import { etaMinutes, haversineKm } from '../src/geo';

test('recherche sans accents ni majuscules', () => {
  expect(searchPlaces('liberte').map((p) => p.name)).toEqual(['Rond-point Liberté 6']);
  expect(searchPlaces('SANDAGA')[0].name).toBe('Marché Sandaga');
  expect(searchPlaces('marche').length).toBe(2);
  expect(searchPlaces('aeroport')[0].name).toBe('Aéroport AIBD');
  expect(searchPlaces('')).toBe(PLACES);
  expect(searchPlaces('zzz')).toEqual([]);
});

test('lieux connus dans la région de Dakar', () => {
  for (const p of PLACES) {
    expect(p.lat).toBeGreaterThan(14.6);
    expect(p.lat).toBeLessThan(14.8);
    expect(p.lng).toBeGreaterThan(-17.6);
    expect(p.lng).toBeLessThan(-17);
  }
});

test('temps d’arrivée du chauffeur', () => {
  const a = { lat: 14.7245, lng: -17.4593 };
  const b = { lat: 14.7300, lng: -17.4593 };
  expect(haversineKm(a, b)).toBeCloseTo(0.61, 1);
  expect(etaMinutes(a, b)).toBe(2);
  expect(etaMinutes(a, a)).toBe(1);
  expect(etaMinutes(null, a)).toBeNull();
});
