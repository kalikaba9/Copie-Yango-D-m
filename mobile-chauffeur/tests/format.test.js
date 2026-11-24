import { formatDistance, formatFcfa, normalizePhone } from '../src/format';

test('numéros sénégalais', () => {
  expect(normalizePhone('77 123 45 67')).toBe('+221771234567');
  expect(normalizePhone('771234567')).toBe('+221771234567');
  expect(normalizePhone('+221 77-123-45-67')).toBe('+221771234567');
  expect(normalizePhone('00221771234567')).toBe('+221771234567');
  expect(normalizePhone('12345')).toBeNull();
  expect(normalizePhone('')).toBeNull();
});

test('montants en FCFA', () => {
  expect(formatFcfa(2500)).toBe('2 500 F');
  expect(formatFcfa(12500)).toBe('12 500 F');
  expect(formatFcfa(900)).toBe('900 F');
  expect(formatFcfa(1000000)).toBe('1 000 000 F');
});

test('distances', () => {
  expect(formatDistance(1.234)).toBe('1,2 km');
  expect(formatDistance(0.42)).toBe('400 m');
  expect(formatDistance(0.01)).toBe('50 m');
});
