/**
 * @jest-environment node
 */
// Fait tourner le client de l'application (src/api.js + src/realtime.js) contre le vrai backend.
// Lancer avec : TEST_DATABASE_URL=postgres://... npm test   (la base est vidée)

const TEST_DB = process.env.TEST_DATABASE_URL;
process.env.DATABASE_URL = TEST_DB;
process.env.AUTH_MODE = 'dev';
process.env.ADMIN_PHONES = '+221700000000';

const { createApi } = require('../src/api');
const { connectRealtime } = require('../src/realtime');

const describeDb = TEST_DB ? describe : describe.skip;

const LIBERTE_6 = { lat: 14.7245, lng: -17.4593, label: 'Liberté 6' };
const SANDAGA = { lat: 14.6708, lng: -17.4381, label: 'Marché Sandaga' };

describeDb('application chauffeur ↔ API', () => {
  let server;
  let io;
  let pool;
  let baseUrl;
  let rt;

  const client = (phone) => createApi({ baseUrl, getToken: async () => `dev:${phone}` });
  const raw = (phone) => async (method, path, body) => {
    const res = await fetch(baseUrl + path, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer dev:${phone}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    return res.json();
  };

  beforeAll(async () => {
    ({ pool } = require('../../backend/src/db'));
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await require('../../backend/src/migrate').migrate({ log: () => {} });
    ({ server, io } = require('../../backend/src/server').createServer());
    await new Promise((resolve) => server.listen(0, resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  afterAll(async () => {
    if (rt) rt.close();
    io.close();
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });

  test('erreurs de l’API traduites pour l’écran', async () => {
    const bad = createApi({ baseUrl, getToken: async () => 'mauvais' });
    await expect(bad.me()).rejects.toMatchObject({ status: 401 });
    const offline = createApi({ baseUrl: 'http://127.0.0.1:1', getToken: async () => 'dev:+221770000001' });
    await expect(offline.me()).rejects.toMatchObject({ status: 0, message: 'Pas de connexion. Vérifiez votre réseau.' });
  });

  test('inscription, validation, course complète, gains', async () => {
    const driver = client('+221781111111');
    const admin = raw('+221700000000');
    const passenger = raw('+221771111111');

    // Inscription depuis l'application.
    await driver.updateName('Moussa Diop');
    const registered = await driver.registerDriver({
      licenseNumber: 'P-123',
      vehicle: { make: 'Toyota', model: 'Corolla', color: 'Grise', plate: 'dk 1234 ab' },
    });
    expect(registered.status).toBe('pending');
    await expect(driver.setOnline(true, LIBERTE_6)).rejects.toMatchObject({ status: 403 });

    const { user } = await driver.me();
    await admin('POST', `/api/admin/drivers/${user.id}/approve`);
    expect((await driver.me()).driver.status).toBe('approved');

    // En ligne + temps réel.
    await driver.setOnline(true, { lat: 14.726, lng: -17.458 });
    const events = [];
    let resolveOffer;
    const offerP = new Promise((r) => (resolveOffer = r));
    await new Promise((resolve) => {
      rt = connectRealtime({
        baseUrl,
        getToken: async () => 'dev:+221781111111',
        handlers: {
          onConnect: resolve,
          onOffer: resolveOffer,
          onRideUpdated: (r) => events.push(r.status),
        },
      });
    });

    await passenger('PATCH', '/api/me', { name: 'Awa' });
    const { ride } = await passenger('POST', '/api/rides', { pickup: LIBERTE_6, dropoff: SANDAGA });
    const offer = await offerP;
    expect(offer.id).toBe(ride.id);
    expect(offer.expiresInSec).toBeGreaterThan(0);

    const accepted = await driver.accept(offer.id);
    expect(accepted.status).toBe('accepted');
    expect(accepted.passenger.phone).toBe('+221771111111');
    expect(await driver.currentRide()).toMatchObject({ id: ride.id, status: 'accepted' });

    // Position envoyée par l'application, vue par le passager.
    rt.sendLocation(14.7251, -17.4591);
    await new Promise((r) => setTimeout(r, 300));
    const seen = await passenger('GET', `/api/rides/${ride.id}`);
    expect(seen.ride.driver.location).toEqual({ lat: 14.7251, lng: -17.4591 });

    expect((await driver.arrived(ride.id)).status).toBe('arrived');
    expect((await driver.start(ride.id)).status).toBe('in_progress');
    const done = await driver.complete(ride.id);
    expect(done.status).toBe('completed');
    expect((await driver.rate(ride.id, 5)).ratingByDriver).toBe(5);

    const earnings = await driver.earnings();
    expect(earnings.rides).toBe(1);
    expect(earnings.net).toBe(done.price - done.commission);

    // Le temps réel a bien suivi chaque étape.
    await new Promise((r) => setTimeout(r, 200));
    expect(events).toEqual(expect.arrayContaining(['accepted', 'arrived', 'in_progress', 'completed']));

    // Hors ligne.
    await driver.setOnline(false);
    expect((await driver.me()).driver.isOnline).toBe(false);
  });
});
