// Remplit une API en mode test (AUTH_MODE=dev) avec des données de démonstration :
// chauffeurs validés et en attente, courses terminées, annulées, sans chauffeur.
// Usage : API_URL=http://localhost:3000 ADMIN_PHONE=+221770000000 node scripts/demo-data.js
// ⚠️ Ne pas lancer sur une base de production.

const API_URL = (process.env.API_URL || 'http://localhost:3000').replace(/\/+$/, '');
const ADMIN = process.env.ADMIN_PHONE || '+221770000000';

const PLACES = {
  liberte6: { lat: 14.7245, lng: -17.4593, label: 'Rond-point Liberté 6' },
  sandaga: { lat: 14.6708, lng: -17.4381, label: 'Marché Sandaga' },
  ucad: { lat: 14.6927, lng: -17.4627, label: 'Université Cheikh Anta Diop' },
  ngor: { lat: 14.752, lng: -17.515, label: 'Plage de Ngor' },
  renaissance: { lat: 14.7222, lng: -17.495, label: 'Monument de la Renaissance' },
  hlm: { lat: 14.71, lng: -17.444, label: 'Marché HLM' },
  independance: { lat: 14.6681, lng: -17.432, label: 'Place de l’Indépendance' },
};

const DRIVERS = [
  { phone: '+221781000001', name: 'Moussa Diop', car: ['Toyota', 'Corolla', 'Grise', 'DK 1234 AB'], at: PLACES.liberte6 },
  { phone: '+221781000002', name: 'Ibrahima Fall', car: ['Hyundai', 'Accent', 'Blanche', 'DK 5678 CD'], at: PLACES.ucad },
  { phone: '+221781000003', name: 'Cheikh Ndiaye', car: ['Kia', 'Rio', 'Bleue', 'DK 9012 EF'], at: PLACES.hlm },
];
const PENDING = [
  { phone: '+221781000004', name: 'Ousmane Sarr', car: ['Peugeot', '301', 'Noire', 'DK 3456 GH'] },
  { phone: '+221781000005', name: 'Mamadou Ba', car: ['Renault', 'Logan', 'Grise', 'TH 7890 IJ'] },
];
const PASSENGERS = ['Awa', 'Fatou', 'Aminata', 'Khady', 'Babacar', 'Mariama'].map((name, i) => ({
  phone: `+22177100000${i + 1}`,
  name,
}));

async function call(phone, method, path, body) {
  const res = await fetch(API_URL + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer dev:${phone}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${data.error || ''}`);
  return data;
}

async function registerDriver(d) {
  await call(d.phone, 'PATCH', '/api/me', { name: d.name });
  const [make, model, color, plate] = d.car;
  await call(d.phone, 'POST', '/api/drivers/register', {
    licenseNumber: `SN-${plate.replace(/\s/g, '')}`,
    vehicle: { make, model, color, plate },
  }).catch((e) => (e.message.includes('409') ? null : Promise.reject(e)));
  return (await call(d.phone, 'GET', '/api/me')).user.id;
}

async function ride(passenger, driver, from, to, outcome, stars) {
  const { ride: r } = await call(passenger.phone, 'POST', '/api/rides', { pickup: from, dropoff: to });
  if (r.status !== 'requested') return r;
  if (outcome === 'cancelled') return call(passenger.phone, 'POST', `/api/rides/${r.id}/cancel`);
  await call(driver.phone, 'POST', `/api/rides/${r.id}/accept`);
  if (outcome === 'accepted') return r;
  for (const step of ['arrived', 'start', 'complete']) await call(driver.phone, 'POST', `/api/rides/${r.id}/${step}`);
  if (stars) await call(passenger.phone, 'POST', `/api/rides/${r.id}/rate`, { stars });
  return r;
}

async function main() {
  const me = await call(ADMIN, 'GET', '/api/me');
  if (me.user.role !== 'admin') throw new Error(`${ADMIN} n'est pas dans ADMIN_PHONES du backend.`);

  for (const p of PASSENGERS) await call(p.phone, 'PATCH', '/api/me', { name: p.name });
  for (const d of DRIVERS) {
    const id = await registerDriver(d);
    await call(ADMIN, 'POST', `/api/admin/drivers/${id}/approve`);
  }
  for (const d of PENDING) await registerDriver(d);

  const [moussa, ibrahima, cheikh] = DRIVERS;
  const online = (d, at) => call(d.phone, 'POST', '/api/drivers/me/status', { online: true, location: at });
  const offline = (d) => call(d.phone, 'POST', '/api/drivers/me/status', { online: false });
  const [awa, fatou, aminata, khady, babacar, mariama] = PASSENGERS;
  const { liberte6, sandaga, ucad, ngor, renaissance, hlm, independance } = PLACES;

  // Un seul chauffeur en ligne à la fois pour choisir qui prend chaque course.
  await online(moussa, liberte6);
  await ride(awa, moussa, liberte6, sandaga, 'completed', 5);
  await ride(fatou, moussa, liberte6, ngor, 'completed', 4);
  await ride(khady, moussa, liberte6, independance, 'cancelled');
  await offline(moussa);

  await online(ibrahima, ucad);
  await ride(aminata, ibrahima, ucad, renaissance, 'completed', 5);
  await ride(babacar, ibrahima, ucad, hlm, 'completed');
  await offline(ibrahima);

  // Personne en ligne près de Ngor.
  await ride(mariama, null, ngor, sandaga, 'no_driver');

  // Une course en cours, chauffeurs en ligne.
  await online(cheikh, hlm);
  await ride(khady, cheikh, hlm, sandaga, 'accepted');
  await online(moussa, liberte6);

  console.log('Données de démonstration créées.');
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
