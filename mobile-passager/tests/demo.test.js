import { createDemoBackend, DEMO_TIMING } from '../src/demo';
import { currentScreen, initialState, reducer } from '../src/state';

const PICKUP = { lat: 14.7245, lng: -17.4593, label: 'Rond-point Liberté 6' };
const DROPOFF = { lat: 14.6708, lng: -17.4381, label: 'Marché Sandaga' };

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

// Rejoue le parcours complet de l'écran passager avec le faux serveur.
test('démo : chaque étape s’enchaîne et l’écran suit', async () => {
  const { api, connect } = createDemoBackend();
  let state = initialState;
  const send = (action) => (state = reducer(state, action));
  const statuses = [];
  let moves = 0;
  connect({
    onRideUpdated: (ride) => {
      statuses.push(ride.status);
      send({ type: 'RIDE_UPDATED', ride });
    },
    onDriverLocation: (p) => {
      moves += 1;
      send({ type: 'DRIVER_LOCATION', ...p });
    },
  });

  send({ type: 'SESSION_LOADED', user: await api.updateName('Awa'), ride: null });
  expect(currentScreen(state)).toBe('home');

  const estimate = await api.estimate(PICKUP, DROPOFF);
  const ride = await api.createRide({ pickup: PICKUP, dropoff: DROPOFF });
  expect(ride.price).toBe(estimate.price);
  send({ type: 'RIDE_CREATED', ride });
  expect(currentScreen(state)).toBe('searching');
  await expect(api.createRide({ pickup: PICKUP, dropoff: DROPOFF })).rejects.toMatchObject({ status: 409 });

  await jest.advanceTimersByTimeAsync(DEMO_TIMING.accept);
  expect(currentScreen(state)).toBe('ride');
  expect(state.ride.driver.name).toBe('Moussa');

  const toPickup = DEMO_TIMING.step * DEMO_TIMING.stepsToPickup;
  await jest.advanceTimersByTimeAsync(toPickup);
  expect(state.ride.status).toBe('arrived');
  expect(state.driverLocation.lat).toBeCloseTo(PICKUP.lat, 6);

  await jest.advanceTimersByTimeAsync(DEMO_TIMING.wait + DEMO_TIMING.step * DEMO_TIMING.stepsToDropoff);
  expect(currentScreen(state)).toBe('rate');
  expect(state.finishedRide.commission).toBe(Math.round(ride.price * 0.1));
  expect(statuses).toEqual(['accepted', 'arrived', 'in_progress', 'completed']);
  expect(moves).toBe(DEMO_TIMING.stepsToPickup + DEMO_TIMING.stepsToDropoff);

  expect((await api.rate(ride.id, 5)).ratingByPassenger).toBe(5);
  expect(await api.currentRide()).toBeNull();
});

test('démo : annulation pendant la recherche, puis nouvelle commande', async () => {
  const { api } = createDemoBackend();
  const ride = await api.createRide({ pickup: PICKUP, dropoff: DROPOFF });
  const cancelled = await api.cancel(ride.id);
  expect(cancelled).toMatchObject({ status: 'cancelled', cancelledBy: 'passenger' });
  await jest.advanceTimersByTimeAsync(10000);
  expect((await api.getRide(ride.id)).status).toBe('cancelled'); // plus aucune simulation
  expect((await api.createRide({ pickup: PICKUP, dropoff: DROPOFF })).status).toBe('requested');
});

test('démo : Wave pas encore disponible', async () => {
  const { api } = createDemoBackend();
  await expect(api.createRide({ pickup: PICKUP, dropoff: DROPOFF, paymentMethod: 'wave' })).rejects.toMatchObject({ status: 400 });
});
