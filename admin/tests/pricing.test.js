import { createRequire } from 'node:module';
import { describe, expect, test } from 'vitest';
import { simulatePrice } from '../src/pricing';
import { formatFcfa, formatPhone, normalizePhone } from '../src/format';

const require = createRequire(import.meta.url);
const backend = require('../../backend/src/services/pricing');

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

describe('simulateur de prix', () => {
  test('donne exactement le prix calculé par le backend', () => {
    const from = { lat: 14.7245, lng: -17.4593 };
    for (const to of [
      { lat: 14.6708, lng: -17.4381 },
      { lat: 14.7222, lng: -17.495 },
      { lat: 14.67, lng: -17.0733 },
      from,
    ]) {
      const server = backend.estimateRide(from, to, TARIFF);
      const sim = simulatePrice(server.distanceKm, TARIFF);
      expect(sim.price).toBe(server.price);
      expect(sim.durationMin).toBe(server.durationMin);
      expect(sim.commission).toBe(backend.commissionFor(server.price, TARIFF));
    }
  });

  test('part du chauffeur = prix − commission', () => {
    const r = simulatePrice(8, { ...TARIFF, commissionRate: 0.12 });
    expect(r.driverNet).toBe(r.price - r.commission);
  });
});

test('formats', () => {
  expect(formatFcfa(12500)).toBe('12 500 F');
  expect(formatFcfa(null)).toBe('—');
  expect(formatPhone('+221771234567')).toBe('+221 77 123 45 67');
  expect(normalizePhone('77 123 45 67')).toBe('+221771234567');
});
