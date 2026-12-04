import { createDemoBackend, DEMO_TIMING } from '../src/demo';
import { currentScreen, initialState, reducer } from '../src/state';

const HERE = { lat: 14.726, lng: -17.458 };

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

// Rejoue le parcours complet de l'écran chauffeur avec le faux serveur.
test('démo : inscription, validation, offre, course, gains', async () => {
  const { api, connect } = createDemoBackend({ random: () => 0.25 });
  let state = initialState;
  const send = (action) => (state = reducer(state, action));
  const load = async () => {
    const { user, driver } = await api.me();
    send({ type: 'SESSION_LOADED', user, driver, ride: await api.currentRide() });
  };

  await load();
  expect(currentScreen(state)).toBe('register');
  await api.updateName('Moussa Diop');
  send({ type: 'DRIVER_REGISTERED', driver: await api.registerDriver({ licenseNumber: 'P-1', vehicle: { make: 'Toyota', model: 'Corolla', color: 'Grise', plate: 'dk 1 ab' } }) });
  expect(currentScreen(state)).toBe('pending');

  await load(); // « Actualiser » : validé automatiquement en démo
  expect(currentScreen(state)).toBe('home');

  connect({
    onOffer: (offer) => send({ type: 'OFFER_RECEIVED', offer, receivedAt: Date.now() }),
    onOfferClosed: ({ rideId }) => send({ type: 'OFFER_CLOSED', rideId }),
    onRideUpdated: (ride) => send({ type: 'RIDE_UPDATED', ride }),
  });
  await api.setOnline(true, HERE);
  send({ type: 'ONLINE_CHANGED', online: true });

  await jest.advanceTimersByTimeAsync(DEMO_TIMING.firstOffer);
  expect(state.offer).not.toBeNull();
  expect(state.offer.distanceToPickupKm).toBeLessThan(1.5);

  // Refus : une autre offre arrive.
  const first = state.offer.id;
  send({ type: 'OFFER_DISMISSED' });
  await api.refuse(first);
  await jest.advanceTimersByTimeAsync(DEMO_TIMING.nextOffer);
  expect(state.offer.id).not.toBe(first);

  // Acceptation et course complète.
  send({ type: 'RIDE_UPDATED', ride: await api.accept(state.offer.id) });
  expect(currentScreen(state)).toBe('ride');
  for (const step of ['arrived', 'start', 'complete']) send({ type: 'RIDE_UPDATED', ride: await api[step](state.ride.id) });
  expect(currentScreen(state)).toBe('cash');
  const price = state.finishedRide.price;
  await api.rate(state.finishedRide.id, 5);
  send({ type: 'FINISH_ACK' });

  const earnings = await api.earnings();
  expect(earnings).toMatchObject({ rides: 1, gross: price, net: price - Math.round(price * 0.1) });

  // Hors ligne : plus d'offre.
  await api.setOnline(false);
  send({ type: 'ONLINE_CHANGED', online: false });
  await jest.advanceTimersByTimeAsync(60000);
  expect(state.offer).toBeNull();
});

test('démo : une offre non acceptée expire et une autre arrive', async () => {
  const { api, connect } = createDemoBackend();
  const offers = [];
  const closed = [];
  connect({ onOffer: (o) => offers.push(o.id), onOfferClosed: (p) => closed.push(p.rideId) });
  await api.registerDriver({ licenseNumber: 'P', vehicle: { make: 'a', model: 'b', color: 'c', plate: 'd' } });
  await api.me();
  await api.setOnline(true, HERE);
  await jest.advanceTimersByTimeAsync(DEMO_TIMING.firstOffer + DEMO_TIMING.offerSec * 1000 + DEMO_TIMING.nextOffer);
  expect(closed).toEqual([offers[0]]);
  expect(offers.length).toBe(2);
});

test('démo : un compte non validé ne peut pas passer en ligne', async () => {
  const { api } = createDemoBackend();
  await api.registerDriver({ licenseNumber: 'P', vehicle: { make: 'a', model: 'b', color: 'c', plate: 'd' } });
  await expect(api.setOnline(true, HERE)).rejects.toMatchObject({ status: 403 });
});
