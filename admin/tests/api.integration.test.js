// Fait tourner le client du tableau de bord (src/api.js) contre le vrai backend.
// Lancer avec : TEST_DATABASE_URL=postgres://... npm test   (la base est vidée)
import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { createApi } from '../src/api';

const require = createRequire(import.meta.url);
const TEST_DB = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DB)('tableau de bord ↔ API', () => {
  let server;
  let io;
  let pool;
  let baseUrl;

  const as = (phone) => async (method, path, body) => {
    const res = await fetch(baseUrl + path, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer dev:${phone}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    return res.json();
  };

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DB;
    process.env.AUTH_MODE = 'dev';
    process.env.ADMIN_PHONES = '+221700000000';
    ({ pool } = require('../../backend/src/db'));
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await require('../../backend/src/migrate').migrate({ log: () => {} });
    ({ server, io } = require('../../backend/src/server').createServer());
    await new Promise((resolve) => server.listen(0, resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  afterAll(async () => {
    io.close();
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });

  test('un passager n’a pas accès à l’administration', async () => {
    const notAdmin = createApi({ baseUrl, getToken: async () => 'dev:+221771111111' });
    expect((await notAdmin.me()).user.role).toBe('passenger');
    await expect(notAdmin.stats()).rejects.toMatchObject({ status: 403 });
  });

  test('valider un chauffeur, suivre une course, changer le tarif', async () => {
    const admin = createApi({ baseUrl, getToken: async () => 'dev:+221700000000' });
    expect((await admin.me()).user.role).toBe('admin');

    // Demande d'un chauffeur.
    const driver = as('+221781111111');
    await driver('PATCH', '/api/me', { name: 'Moussa' });
    await driver('POST', '/api/drivers/register', {
      licenseNumber: 'P-1',
      vehicle: { make: 'Toyota', model: 'Corolla', color: 'Grise', plate: 'DK 1234 AB' },
    });
    expect((await admin.stats()).drivers.pending).toBe(1);
    const [pending] = await admin.drivers('pending');
    expect(pending).toMatchObject({ name: 'Moussa', status: 'pending', vehicle: { plate: 'DK 1234 AB' } });

    // Validation.
    await admin.approveDriver(pending.userId);
    expect(await admin.drivers('pending')).toEqual([]);
    expect((await admin.stats()).drivers).toMatchObject({ approved: 1, pending: 0 });

    // Une course terminée apparaît dans les chiffres du jour.
    await driver('POST', '/api/drivers/me/status', { online: true, location: { lat: 14.726, lng: -17.458 } });
    const passenger = as('+221771111111');
    const { ride } = await passenger('POST', '/api/rides', {
      pickup: { lat: 14.7245, lng: -17.4593, label: 'Liberté 6' },
      dropoff: { lat: 14.6708, lng: -17.4381, label: 'Marché Sandaga' },
    });
    for (const step of ['accept', 'arrived', 'start', 'complete']) await driver('POST', `/api/rides/${ride.id}/${step}`);

    const stats = await admin.stats();
    expect(stats.rides.completed).toBe(1);
    expect(stats.gross).toBe(ride.price);
    expect(stats.drivers.online).toBe(1);
    const [listed] = await admin.rides({ status: 'completed' });
    expect(listed).toMatchObject({ id: ride.id, status: 'completed', passenger: { phone: '+221771111111' } });

    // Nouveau tarif : les prochaines courses le suivent.
    const before = (await passenger('POST', '/api/rides/estimate', { pickup: ride.pickup, dropoff: ride.dropoff })).price;
    const updated = await admin.updateTariff({ baseFare: 1000, commissionRate: 0.15 });
    expect(updated).toMatchObject({ baseFare: 1000, commissionRate: 0.15 });
    const after = (await passenger('POST', '/api/rides/estimate', { pickup: ride.pickup, dropoff: ride.dropoff })).price;
    expect(after).toBe(before + 500);

    // Suspension : le chauffeur passe hors ligne.
    await admin.suspendDriver(pending.userId);
    const [suspended] = await admin.drivers('suspended');
    expect(suspended.isOnline).toBe(false);
  });
});
