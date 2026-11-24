/**
 * @jest-environment node
 */
// Fait tourner le client de l'application passager (src/api.js + src/realtime.js) contre le vrai backend,
// avec un chauffeur simulé. Lancer avec : TEST_DATABASE_URL=postgres://... npm test   (la base est vidée)

const TEST_DB = process.env.TEST_DATABASE_URL;
process.env.DATABASE_URL = TEST_DB;
process.env.AUTH_MODE = 'dev';
process.env.ADMIN_PHONES = '+221700000000';
process.env.OFFER_TIMEOUT_SEC = '2';

const { createApi } = require('../src/api');
const { connectRealtime } = require('../src/realtime');
const { PLACES } = require('../src/places');

const describeDb = TEST_DB ? describe : describe.skip;

const SANDAGA = PLACES.find((p) => p.name === 'Marché Sandaga');
const PICKUP = { lat: 14.7245, lng: -17.4593, label: 'Liberté 6' };
const DROPOFF = { lat: SANDAGA.lat, lng: SANDAGA.lng, label: SANDAGA.name };

describeDb('application passager ↔ API', () => {
  let server;
  let io;
  let pool;
  let baseUrl;
  const connections = [];

  const as = (phone) => async (method, path, body) => {
    const res = await fetch(baseUrl + path, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer dev:${phone}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    return res.json();
  };

  // Attend un événement temps réel qui vérifie la condition.
  function listen(phone) {
    const events = [];
    const waiters = [];
    const push = (type) => (payload) => {
      events.push({ type, payload });
      waiters.filter((w) => w.match(type, payload)).forEach((w) => w.resolve(payload));
    };
    return new Promise((resolve) => {
      const rt = connectRealtime({
        baseUrl,
        getToken: async () => `dev:${phone}`,
        handlers: {
          onConnect: () =>
            resolve({
              events,
              waitFor: (type, pred = () => true) =>
                new Promise((res, rej) => {
                  const timer = setTimeout(() => rej(new Error(`timeout ${type}`)), 4000);
                  waiters.push({ match: (t, p) => t === type && pred(p), resolve: (p) => (clearTimeout(timer), res(p)) });
                }),
            }),
          onRideUpdated: push('ride'),
          onDriverLocation: push('location'),
        },
      });
      connections.push(rt);
    });
  }

  beforeAll(async () => {
    ({ pool } = require('../../backend/src/db'));
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await require('../../backend/src/migrate').migrate({ log: () => {} });
    ({ server, io } = require('../../backend/src/server').createServer());
    await new Promise((resolve) => server.listen(0, resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    // Un chauffeur validé, en ligne près de Liberté 6.
    const driver = as('+221781111111');
    await driver('PATCH', '/api/me', { name: 'Moussa' });
    await driver('POST', '/api/drivers/register', {
      licenseNumber: 'P-1',
      vehicle: { make: 'Toyota', model: 'Corolla', color: 'Grise', plate: 'DK 1234 AB' },
    });
    const { user } = await driver('GET', '/api/me');
    await as('+221700000000')('POST', `/api/admin/drivers/${user.id}/approve`);
  });

  afterAll(async () => {
    connections.forEach((c) => c.close());
    io.close();
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });

  test('aucun chauffeur en ligne, puis réessai', async () => {
    const app = createApi({ baseUrl, getToken: async () => 'dev:+221772222222' });
    const ride = await app.createRide({ pickup: PICKUP, dropoff: DROPOFF });
    expect(ride.status).toBe('no_driver');
    expect(await app.currentRide()).toBeNull(); // on peut recommander
  });

  test('commande, suivi du chauffeur, fin de course, note', async () => {
    const app = createApi({ baseUrl, getToken: async () => 'dev:+221771111111' });
    const driver = as('+221781111111');

    // Prénom puis prix.
    expect((await app.updateName('Awa')).name).toBe('Awa');
    const estimate = await app.estimate(PICKUP, DROPOFF);
    expect(estimate.price).toBeGreaterThanOrEqual(1000);

    // Wave pas encore disponible : message clair.
    await expect(app.createRide({ pickup: PICKUP, dropoff: DROPOFF, paymentMethod: 'wave' })).rejects.toMatchObject({
      status: 400,
    });

    await driver('POST', '/api/drivers/me/status', { online: true, location: { lat: 14.726, lng: -17.458 } });
    const live = await listen('+221771111111');

    const ride = await app.createRide({ pickup: PICKUP, dropoff: DROPOFF, paymentMethod: 'cash' });
    expect(ride.status).toBe('requested');
    expect(ride.price).toBe(estimate.price);

    // Le chauffeur accepte : le passager voit nom, véhicule, plaque, téléphone et position.
    const acceptedP = live.waitFor('ride', (r) => r.status === 'accepted');
    await driver('POST', `/api/rides/${ride.id}/accept`);
    const accepted = await acceptedP;
    expect(accepted.driver).toMatchObject({ name: 'Moussa', phone: '+221781111111', vehicle: { plate: 'DK 1234 AB' } });
    expect(accepted.driver.location).toEqual({ lat: 14.726, lng: -17.458 });

    // Position du chauffeur en direct.
    const locP = live.waitFor('location');
    await driver('POST', '/api/drivers/me/location', { lat: 14.7250, lng: -17.4590 });
    expect(await locP).toEqual({ rideId: ride.id, lat: 14.725, lng: -17.459 });

    // Arrivé, à bord, terminée.
    for (const [step, status] of [['arrived', 'arrived'], ['start', 'in_progress'], ['complete', 'completed']]) {
      const p = live.waitFor('ride', (r) => r.status === status);
      await driver('POST', `/api/rides/${ride.id}/${step}`);
      await p;
    }

    const rated = await app.rate(ride.id, 5);
    expect(rated.ratingByPassenger).toBe(5);
    expect(await app.currentRide()).toBeNull();
  });

  test('le chauffeur annule : le passager est prévenu', async () => {
    const app = createApi({ baseUrl, getToken: async () => 'dev:+221773333333' });
    const driver = as('+221781111111');
    const live = await listen('+221773333333');
    const ride = await app.createRide({ pickup: PICKUP, dropoff: DROPOFF });
    await driver('POST', `/api/rides/${ride.id}/accept`);
    const p = live.waitFor('ride', (r) => r.status === 'cancelled');
    await driver('POST', `/api/rides/${ride.id}/cancel`);
    expect((await p).cancelledBy).toBe('driver');
  });

  test('le passager annule pendant la recherche', async () => {
    const app = createApi({ baseUrl, getToken: async () => 'dev:+221774444444' });
    const ride = await app.createRide({ pickup: PICKUP, dropoff: DROPOFF });
    expect(ride.status).toBe('requested');
    const cancelled = await app.cancel(ride.id);
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.cancelledBy).toBe('passenger');
  });
});
