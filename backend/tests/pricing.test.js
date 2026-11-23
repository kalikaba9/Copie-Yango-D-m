const { haversineKm, estimateRide, commissionFor } = require('../src/services/pricing');

const TARIFF = {
  baseFare: 500,
  perKm: 200,
  perMinute: 20,
  minimumFare: 1000,
  rounding: 100,
  roadFactor: 1.3,
  avgSpeedKmh: 18,
  commissionRate: 0.1,
};

const LIBERTE_6 = { lat: 14.7245, lng: -17.4593 };
const SANDAGA = { lat: 14.6708, lng: -17.4381 };

describe('pricing', () => {
  test('distance à vol d’oiseau Liberté 6 → Sandaga ≈ 6,4 km', () => {
    expect(haversineKm(LIBERTE_6, SANDAGA)).toBeCloseTo(6.4, 0);
  });

  test('prix arrondi à la centaine supérieure', () => {
    const { distanceKm, durationMin, price } = estimateRide(LIBERTE_6, SANDAGA, TARIFF);
    expect(distanceKm).toBeGreaterThan(8);
    expect(durationMin).toBeGreaterThan(20);
    expect(price % 100).toBe(0);
    const raw = 500 + 200 * distanceKm + 20 * durationMin;
    expect(price).toBeGreaterThanOrEqual(raw);
    expect(price - raw).toBeLessThan(100);
  });

  test('prix plancher pour une course très courte', () => {
    const { price, durationMin } = estimateRide(LIBERTE_6, LIBERTE_6, TARIFF);
    expect(price).toBe(1000);
    expect(durationMin).toBe(1);
  });

  test('plus loin = plus cher', () => {
    const near = estimateRide(LIBERTE_6, SANDAGA, TARIFF).price;
    const far = estimateRide(LIBERTE_6, { lat: 14.67, lng: -17.07 }, TARIFF).price;
    expect(far).toBeGreaterThan(near);
  });

  test('commission', () => {
    expect(commissionFor(2500, TARIFF)).toBe(250);
  });
});
