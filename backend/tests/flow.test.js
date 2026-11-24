// Parcours complet d'une course, sur une vraie base PostgreSQL de test.
// Lancer avec : TEST_DATABASE_URL=postgres://... npm test
// ATTENTION : la base indiquée est entièrement vidée.

const TEST_DB = process.env.TEST_DATABASE_URL;
process.env.DATABASE_URL = TEST_DB;
process.env.AUTH_MODE = 'dev';
process.env.ADMIN_PHONES = '+221700000000';
process.env.OFFER_TIMEOUT_SEC = '2';

const { io: connectClient } = require('socket.io-client');

const describeDb = TEST_DB ? describe : describe.skip;

const ADMIN = 'dev:+221700000000';
const PASSENGER = 'dev:+221771111111';
const PASSENGER_2 = 'dev:+221772222222';
const PASSENGER_3 = 'dev:+221773333333';
const DRIVER = 'dev:+221781111111';
const DRIVER_2 = 'dev:+221782222222';

const LIBERTE_6 = { lat: 14.7245, lng: -17.4593, label: 'Liberté 6' };
const SANDAGA = { lat: 14.6708, lng: -17.4381, label: 'Marché Sandaga' };
const NEAR_LIBERTE_6 = { lat: 14.726, lng: -17.458 };
const SAINT_LOUIS = { lat: 16.0326, lng: -16.4818, label: 'Saint-Louis' };

describeDb('parcours d’une course', () => {
  let server;
  let io;
  let pool;
  let baseUrl;
  const sockets = [];

  async function api(token, method, path, body) {
    const res = await fetch(baseUrl + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json() };
  }

  function connect(token) {
    return new Promise((resolve, reject) => {
      const s = connectClient(baseUrl, { auth: { token }, transports: ['websocket'], forceNew: true });
      sockets.push(s);
      s.on('connect', () => resolve(s));
      s.on('connect_error', reject);
    });
  }

  function waitFor(socket, event, predicate = () => true, timeoutMs = 4000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`timeout: ${event}`)), timeoutMs);
      const handler = (payload) => {
        if (!predicate(payload)) return;
        clearTimeout(timer);
        socket.off(event, handler);
        resolve(payload);
      };
      socket.on(event, handler);
    });
  }

  async function registerApprovedDriver(token, plate) {
    const me = await api(token, 'GET', '/api/me');
    const reg = await api(token, 'POST', '/api/drivers/register', {
      licenseNumber: `PERMIS-${plate}`,
      vehicle: { make: 'Toyota', model: 'Corolla', color: 'Grise', plate },
    });
    expect(reg.status).toBe(201);
    expect(reg.body.driver.status).toBe('pending');
    const ok = await api(ADMIN, 'POST', `/api/admin/drivers/${me.body.user.id}/approve`);
    expect(ok.status).toBe(200);
    return me.body.user.id;
  }

  beforeAll(async () => {
    ({ pool } = require('../src/db'));
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await require('../src/migrate').migrate({ log: () => {} });
    ({ server, io } = require('../src/server').createServer());
    await new Promise((resolve) => server.listen(0, resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  afterAll(async () => {
    sockets.forEach((s) => s.disconnect());
    io.close();
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });

  test('refuse les requêtes sans jeton valide', async () => {
    expect((await api(null, 'GET', '/api/me')).status).toBe(401);
    expect((await api('n-importe-quoi', 'GET', '/api/me')).status).toBe(401);
    await expect(connect('mauvais')).rejects.toThrow('unauthorized');
  });

  test('admin reconnu par son numéro ; un passager n’accède pas à l’admin', async () => {
    expect((await api(ADMIN, 'GET', '/api/me')).body.user.role).toBe('admin');
    expect((await api(PASSENGER, 'GET', '/api/admin/drivers')).status).toBe(403);
  });

  test('une course de bout en bout', async () => {
    await api(PASSENGER, 'PATCH', '/api/me', { name: 'Awa' });
    await api(DRIVER, 'PATCH', '/api/me', { name: 'Moussa' });
    await registerApprovedDriver(DRIVER, 'DK-1234-AB');

    // Chauffeur en ligne près de Liberté 6.
    const online = await api(DRIVER, 'POST', '/api/drivers/me/status', { online: true, location: NEAR_LIBERTE_6 });
    expect(online.status).toBe(200);
    const driverSocket = await connect(DRIVER);
    const passengerSocket = await connect(PASSENGER);

    // Prix annoncé, puis commande.
    const est = await api(PASSENGER, 'POST', '/api/rides/estimate', { pickup: LIBERTE_6, dropoff: SANDAGA });
    expect(est.status).toBe(200);
    expect(est.body.price % 100).toBe(0);

    const offerP = waitFor(driverSocket, 'ride:new');
    const created = await api(PASSENGER, 'POST', '/api/rides', { pickup: LIBERTE_6, dropoff: SANDAGA });
    expect(created.status).toBe(201);
    const ride = created.body.ride;
    expect(ride.status).toBe('requested');
    expect(ride.price).toBe(est.body.price);

    // Une seule course active par passager.
    const again = await api(PASSENGER, 'POST', '/api/rides', { pickup: LIBERTE_6, dropoff: SANDAGA });
    expect(again.status).toBe(409);

    // Le chauffeur reçoit l'offre, sans le numéro du passager.
    const offer = await offerP;
    expect(offer.id).toBe(ride.id);
    expect(offer.passenger.name).toBe('Awa');
    expect(offer.passenger.phone).toBeUndefined();
    expect(offer.distanceToPickupKm).toBeLessThan(1);

    // Acceptation : le passager voit le chauffeur, avec son numéro.
    const acceptedP = waitFor(passengerSocket, 'ride:updated', (r) => r.status === 'accepted');
    const accepted = await api(DRIVER, 'POST', `/api/rides/${ride.id}/accept`);
    expect(accepted.status).toBe(200);
    const seen = await acceptedP;
    expect(seen.driver.name).toBe('Moussa');
    expect(seen.driver.phone).toBe('+221781111111');
    expect(seen.driver.vehicle.plate).toBe('DK-1234-AB');
    expect(accepted.body.ride.passenger.phone).toBe('+221771111111');

    // Position du chauffeur relayée au passager.
    const locP = waitFor(passengerSocket, 'ride:driver_location');
    const ack = await driverSocket.emitWithAck('driver:location', { lat: 14.7250, lng: -17.4590 });
    expect(ack).toEqual({ ok: true });
    expect(await locP).toEqual({ rideId: ride.id, lat: 14.725, lng: -17.459 });

    // Étapes dans le désordre refusées.
    expect((await api(DRIVER, 'POST', `/api/rides/${ride.id}/complete`)).status).toBe(409);

    expect((await api(DRIVER, 'POST', `/api/rides/${ride.id}/arrived`)).body.ride.status).toBe('arrived');
    expect((await api(DRIVER, 'POST', `/api/rides/${ride.id}/start`)).body.ride.status).toBe('in_progress');

    // Pas d'annulation une fois le passager à bord.
    expect((await api(PASSENGER, 'POST', `/api/rides/${ride.id}/cancel`)).status).toBe(409);

    const done = await api(DRIVER, 'POST', `/api/rides/${ride.id}/complete`);
    expect(done.body.ride.status).toBe('completed');
    expect(done.body.ride.commission).toBe(Math.round(ride.price * 0.1));
    expect(done.body.ride.passenger.phone).toBeUndefined();

    // Notes croisées, une seule fois.
    expect((await api(PASSENGER, 'POST', `/api/rides/${ride.id}/rate`, { stars: 5 })).status).toBe(200);
    expect((await api(PASSENGER, 'POST', `/api/rides/${ride.id}/rate`, { stars: 4 })).status).toBe(409);
    expect((await api(DRIVER, 'POST', `/api/rides/${ride.id}/rate`, { stars: 4 })).status).toBe(200);
    expect((await api(DRIVER, 'GET', '/api/me')).body.user.rating).toBe(5);

    // Gains du jour.
    const earnings = await api(DRIVER, 'GET', '/api/drivers/me/earnings');
    expect(earnings.body.rides).toBe(1);
    expect(earnings.body.gross).toBe(ride.price);
    expect(earnings.body.net).toBe(ride.price - done.body.ride.commission);

    // Plus de course en cours.
    expect((await api(PASSENGER, 'GET', '/api/rides/current')).body.ride).toBeNull();
  });

  test('le premier chauffeur qui accepte gagne ; l’autre voit l’offre se fermer', async () => {
    await registerApprovedDriver(DRIVER_2, 'DK-5678-CD');
    await api(DRIVER, 'POST', '/api/drivers/me/status', { online: true, location: NEAR_LIBERTE_6 });
    await api(DRIVER_2, 'POST', '/api/drivers/me/status', { online: true, location: NEAR_LIBERTE_6 });
    const d1 = await connect(DRIVER);
    const d2 = await connect(DRIVER_2);

    const offers = Promise.all([waitFor(d1, 'ride:new'), waitFor(d2, 'ride:new')]);
    const { body } = await api(PASSENGER_2, 'POST', '/api/rides', { pickup: LIBERTE_6, dropoff: SANDAGA });
    await offers;

    const closedP = waitFor(d1, 'ride:offer_closed', (p) => p.rideId === body.ride.id);
    expect((await api(DRIVER_2, 'POST', `/api/rides/${body.ride.id}/accept`)).status).toBe(200);
    expect((await api(DRIVER, 'POST', `/api/rides/${body.ride.id}/accept`)).status).toBe(409);
    await closedP;

    // Un tiers ne peut pas voir la course.
    expect((await api(PASSENGER, 'GET', `/api/rides/${body.ride.id}`)).status).toBe(403);

    // Annulation par le chauffeur avant la prise en charge.
    const cancelled = await api(DRIVER_2, 'POST', `/api/rides/${body.ride.id}/cancel`);
    expect(cancelled.body.ride.status).toBe('cancelled');
    expect(cancelled.body.ride.cancelledBy).toBe('driver');
  });

  test('aucun chauffeur dans la zone', async () => {
    const { body } = await api(PASSENGER_3, 'POST', '/api/rides', { pickup: SAINT_LOUIS, dropoff: SANDAGA });
    expect(body.ride.status).toBe('no_driver');
  });

  test('personne n’accepte à temps', async () => {
    const p = await connect(PASSENGER_3);
    const expired = waitFor(p, 'ride:updated', (r) => r.status === 'no_driver', 5000);
    const { body } = await api(PASSENGER_3, 'POST', '/api/rides', { pickup: LIBERTE_6, dropoff: SANDAGA });
    expect(body.ride.status).toBe('requested');
    await expired;
  });

  test('paiement mobile pas encore disponible ; entrées invalides refusées', async () => {
    const wave = await api(PASSENGER, 'POST', '/api/rides', { pickup: LIBERTE_6, dropoff: SANDAGA, paymentMethod: 'wave' });
    expect(wave.status).toBe(400);
    const bad = await api(PASSENGER, 'POST', '/api/rides/estimate', { pickup: { lat: 'x' }, dropoff: SANDAGA });
    expect(bad.status).toBe(400);
  });

  test('statistiques du jour pour l’admin', async () => {
    const { status, body } = await api(ADMIN, 'GET', '/api/admin/stats');
    expect(status).toBe(200);
    expect(body.drivers).toEqual({ online: 2, approved: 2, pending: 0 });
    expect(body.rides.completed).toBe(1);
    expect(body.rides.cancelled).toBe(1);
    expect(body.rides.noDriver).toBe(2);
    expect(body.rides.requested).toBe(4);
    expect(body.gross).toBeGreaterThan(0);
    expect(body.commission).toBe(Math.round(body.gross * 0.1));
    expect((await api(PASSENGER, 'GET', '/api/admin/stats')).status).toBe(403);
    expect((await api(ADMIN, 'GET', '/api/admin/stats?date=hier')).status).toBe(400);
  });

  test('l’admin modifie le tarif', async () => {
    const res = await api(ADMIN, 'PUT', '/api/admin/tariff', { baseFare: 600, commissionRate: 0.12 });
    expect(res.body.tariff.baseFare).toBe(600);
    expect(res.body.tariff.commissionRate).toBe(0.12);
    expect((await api(ADMIN, 'PUT', '/api/admin/tariff', { commissionRate: 5 })).status).toBe(400);
  });
});
