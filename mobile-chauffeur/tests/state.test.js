import { currentScreen, initialState, reducer } from '../src/state';

const approved = { status: 'approved', isOnline: false, vehicle: {} };
const user = { id: 1, name: 'Moussa' };
const ride = (id, status, extra = {}) => ({ id, status, passenger: {}, pickup: {}, dropoff: {}, ...extra });

function ready(over = {}) {
  return { ...reducer(initialState, { type: 'SESSION_LOADED', user, driver: approved, ride: null }), ...over };
}

test('choix de l’écran', () => {
  expect(currentScreen(initialState)).toBe('loading');
  expect(currentScreen(reducer(initialState, { type: 'SIGNED_OUT' }))).toBe('login');
  expect(currentScreen(reducer(initialState, { type: 'SESSION_LOADED', user, driver: null }))).toBe('register');
  expect(currentScreen(reducer(initialState, { type: 'SESSION_LOADED', user, driver: { status: 'pending' } }))).toBe('pending');
  expect(currentScreen(ready())).toBe('home');
  expect(currentScreen(ready({ ride: ride(1, 'accepted') }))).toBe('ride');
  expect(currentScreen(ready({ finishedRide: ride(1, 'completed') }))).toBe('cash');
});

test('reprend une course en cours au démarrage', () => {
  const s = reducer(initialState, { type: 'SESSION_LOADED', user, driver: { ...approved, isOnline: true }, ride: ride(4, 'in_progress') });
  expect(s.online).toBe(true);
  expect(s.ride.id).toBe(4);
});

test('offres ignorées hors ligne ou en course', () => {
  const offer = ride(9, 'requested', { expiresInSec: 60 });
  expect(reducer(ready(), { type: 'OFFER_RECEIVED', offer, receivedAt: 0 }).offer).toBeNull();
  expect(reducer(ready({ online: true, ride: ride(1, 'accepted') }), { type: 'OFFER_RECEIVED', offer, receivedAt: 0 }).offer).toBeNull();
  const s = reducer(ready({ online: true }), { type: 'OFFER_RECEIVED', offer, receivedAt: 1000 });
  expect(s.offer.expiresAt).toBe(61000);
});

test('offre prise par un autre chauffeur', () => {
  const s = ready({ online: true, offer: ride(9, 'requested') });
  expect(reducer(s, { type: 'OFFER_CLOSED', rideId: 8 }).offer).not.toBeNull();
  expect(reducer(s, { type: 'OFFER_CLOSED', rideId: 9 }).offer).toBeNull();
});

test('cycle : acceptée → terminée → encaissement', () => {
  let s = ready({ online: true, offer: ride(9, 'requested') });
  s = reducer(s, { type: 'RIDE_UPDATED', ride: ride(9, 'accepted') });
  expect(s.offer).toBeNull();
  expect(currentScreen(s)).toBe('ride');
  s = reducer(s, { type: 'RIDE_UPDATED', ride: ride(9, 'in_progress') });
  s = reducer(s, { type: 'RIDE_UPDATED', ride: ride(9, 'completed') });
  expect(currentScreen(s)).toBe('cash');
  // Le même événement reçu deux fois (réponse API + Socket.IO) ne change rien.
  expect(reducer(s, { type: 'RIDE_UPDATED', ride: ride(9, 'completed') })).toBe(s);
  s = reducer(s, { type: 'FINISH_ACK' });
  expect(currentScreen(s)).toBe('home');
});

test('annulation par le passager', () => {
  const s = reducer(ready({ ride: ride(9, 'accepted') }), {
    type: 'RIDE_UPDATED',
    ride: ride(9, 'cancelled', { cancelledBy: 'passenger' }),
  });
  expect(s.ride).toBeNull();
  expect(s.notice).toBe('Le passager a annulé la course.');
});

test('passer hors ligne retire l’offre affichée', () => {
  const s = reducer(ready({ online: true, offer: ride(9, 'requested') }), { type: 'ONLINE_CHANGED', online: false });
  expect(s.offer).toBeNull();
});
