import { currentScreen, initialState, reducer } from '../src/state';

const user = { id: 1, name: 'Awa' };
const ride = (id, status, extra = {}) => ({ id, status, pickup: {}, dropoff: {}, passenger: {}, driver: null, ...extra });
const ready = (over = {}) => ({ ...reducer(initialState, { type: 'SESSION_LOADED', user, ride: null }), ...over });

test('choix de l’écran', () => {
  expect(currentScreen(initialState)).toBe('loading');
  expect(currentScreen(reducer(initialState, { type: 'SIGNED_OUT' }))).toBe('login');
  expect(currentScreen(reducer(initialState, { type: 'SESSION_LOADED', user: { id: 1, name: null } }))).toBe('name');
  expect(currentScreen(ready())).toBe('home');
  expect(currentScreen(ready({ ride: ride(1, 'requested') }))).toBe('searching');
  expect(currentScreen(ready({ ride: ride(1, 'no_driver') }))).toBe('searching');
  expect(currentScreen(ready({ ride: ride(1, 'accepted') }))).toBe('ride');
  expect(currentScreen(ready({ finishedRide: ride(1, 'completed') }))).toBe('rate');
});

test('course complète : commande → chauffeur → position → fin', () => {
  let s = reducer(ready(), { type: 'RIDE_CREATED', ride: ride(5, 'requested') });
  const driver = { name: 'Moussa', location: { lat: 1, lng: 2 }, vehicle: {} };
  s = reducer(s, { type: 'RIDE_UPDATED', ride: ride(5, 'accepted', { driver }) });
  expect(currentScreen(s)).toBe('ride');
  expect(s.driverLocation).toEqual({ lat: 1, lng: 2 });

  s = reducer(s, { type: 'DRIVER_LOCATION', rideId: 5, lat: 3, lng: 4 });
  expect(s.driverLocation).toEqual({ lat: 3, lng: 4 });
  // Position d'une autre course : ignorée.
  expect(reducer(s, { type: 'DRIVER_LOCATION', rideId: 99, lat: 0, lng: 0 })).toBe(s);

  s = reducer(s, { type: 'RIDE_UPDATED', ride: ride(5, 'completed', { driver }) });
  expect(currentScreen(s)).toBe('rate');
  expect(reducer(s, { type: 'RIDE_UPDATED', ride: ride(5, 'completed') })).toBe(s); // doublon
  s = reducer(s, { type: 'FINISH_ACK' });
  expect(currentScreen(s)).toBe('home');
});

test('aucun chauffeur puis retour', () => {
  let s = reducer(ready(), { type: 'RIDE_CREATED', ride: ride(5, 'requested') });
  s = reducer(s, { type: 'RIDE_UPDATED', ride: ride(5, 'no_driver') });
  expect(s.ride.status).toBe('no_driver');
  s = reducer(s, { type: 'RIDE_DISMISSED' });
  expect(currentScreen(s)).toBe('home');
});

test('annulations', () => {
  const byDriver = reducer(ready({ ride: ride(5, 'accepted') }), {
    type: 'RIDE_UPDATED',
    ride: ride(5, 'cancelled', { cancelledBy: 'driver' }),
  });
  expect(byDriver.ride).toBeNull();
  expect(byDriver.notice).toMatch(/chauffeur a annulé/);

  const byMe = reducer(ready({ ride: ride(5, 'requested') }), {
    type: 'RIDE_UPDATED',
    ride: ride(5, 'cancelled', { cancelledBy: 'passenger' }),
  });
  expect(byMe.ride).toBeNull();
  expect(byMe.notice).toBeNull();
});
