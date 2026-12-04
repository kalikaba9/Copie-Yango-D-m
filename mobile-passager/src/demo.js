// Mode démo (EXPO_PUBLIC_DEMO=1) : un faux serveur dans l'application.
// Même interface que createApi + connectRealtime, sans réseau :
// un chauffeur simulé accepte la course, roule jusqu'au passager, puis jusqu'à la destination.
import { ApiError } from './api';
import { haversineKm } from './geo';

const TARIFF = { baseFare: 500, perKm: 200, perMinute: 20, minimumFare: 1000, rounding: 100, roadFactor: 1.3, avgSpeedKmh: 18, commissionRate: 0.1 };

export const DEMO_DRIVER = {
  id: 900,
  name: 'Moussa',
  rating: 4.9,
  phone: null, // pas de vrai numéro en démo : le bouton « Appeler » est masqué
  vehicle: { make: 'Toyota', model: 'Corolla', color: 'Grise', plate: 'DK 1234 AB' },
};

// Durées de la simulation (ms). Raccourcies pour que la démo reste rapide.
export const DEMO_TIMING = { accept: 3000, step: 1000, stepsToPickup: 8, wait: 4000, stepsToDropoff: 10 };

export function estimateRide(pickup, dropoff, t = TARIFF) {
  const distanceKm = Math.round(haversineKm(pickup, dropoff) * t.roadFactor * 100) / 100;
  const durationMin = Math.max(1, Math.round((distanceKm / t.avgSpeedKmh) * 60));
  const raw = t.baseFare + t.perKm * distanceKm + t.perMinute * durationMin;
  return { distanceKm, durationMin, price: Math.max(t.minimumFare, Math.ceil(raw / t.rounding) * t.rounding) };
}

const OPEN = ['requested', 'accepted', 'arrived', 'in_progress'];
const copy = (r) => JSON.parse(JSON.stringify(r));

export function createDemoBackend({ timing = DEMO_TIMING } = {}) {
  const user = { id: 1, phone: '+221770000001', name: null, role: 'passenger', rating: null };
  const rides = new Map();
  const listeners = new Set();
  const timers = new Map(); // rideId -> [timers]
  let nextId = 1;

  const emit = (event, payload) => listeners.forEach((h) => h[event] && h[event](copy(payload)));
  const later = (rideId, ms, fn) => {
    const t = setTimeout(fn, ms);
    timers.set(rideId, [...(timers.get(rideId) || []), t]);
  };
  const stop = (rideId) => {
    (timers.get(rideId) || []).forEach(clearTimeout);
    timers.delete(rideId);
  };
  const find = (id) => {
    const r = rides.get(id);
    if (!r) throw new ApiError(404, 'Course introuvable.');
    return r;
  };
  const update = (ride, changes) => {
    Object.assign(ride, changes);
    emit('onRideUpdated', ride);
  };

  // Fait avancer le chauffeur pas à pas vers une cible, puis appelle done().
  function drive(ride, target, steps, done, step = 1) {
    later(ride.id, timing.step, () => {
      const from = ride.driver.location;
      const k = 1 / (steps - step + 1);
      const p = { lat: from.lat + (target.lat - from.lat) * k, lng: from.lng + (target.lng - from.lng) * k };
      ride.driver.location = p;
      emit('onDriverLocation', { rideId: ride.id, lat: p.lat, lng: p.lng });
      if (step < steps) drive(ride, target, steps, done, step + 1);
      else done();
    });
  }

  function simulate(ride) {
    later(ride.id, timing.accept, () => {
      const start = { lat: ride.pickup.lat + 0.009, lng: ride.pickup.lng + 0.006 }; // ≈ 1,2 km
      update(ride, { status: 'accepted', acceptedAt: new Date().toISOString(), driver: { ...DEMO_DRIVER, location: start } });
      drive(ride, ride.pickup, timing.stepsToPickup, () => {
        update(ride, { status: 'arrived', arrivedAt: new Date().toISOString() });
        later(ride.id, timing.wait, () => {
          update(ride, { status: 'in_progress', startedAt: new Date().toISOString() });
          drive(ride, ride.dropoff, timing.stepsToDropoff, () => {
            update(ride, {
              status: 'completed',
              completedAt: new Date().toISOString(),
              commission: Math.round(ride.price * TARIFF.commissionRate),
            });
            stop(ride.id);
          });
        });
      });
    });
  }

  const api = {
    me: async () => ({ user: copy(user) }),
    updateName: async (name) => {
      user.name = name;
      return copy(user);
    },
    estimate: async (pickup, dropoff) => estimateRide(pickup, dropoff),
    createRide: async ({ pickup, dropoff, paymentMethod = 'cash' }) => {
      if (paymentMethod !== 'cash') throw new ApiError(400, `Mode de paiement non disponible pour le moment : ${paymentMethod}.`);
      if ([...rides.values()].some((r) => OPEN.includes(r.status))) throw new ApiError(409, 'Vous avez déjà une course en cours.');
      const ride = {
        id: nextId++,
        status: 'requested',
        pickup,
        dropoff,
        ...estimateRide(pickup, dropoff),
        commission: null,
        paymentMethod,
        cancelledBy: null,
        ratingByPassenger: null,
        ratingByDriver: null,
        passenger: { id: user.id, name: user.name, rating: null },
        driver: null,
        requestedAt: new Date().toISOString(),
      };
      rides.set(ride.id, ride);
      simulate(ride);
      return copy(ride);
    },
    currentRide: async () => {
      const r = [...rides.values()].find((x) => OPEN.includes(x.status));
      return r ? copy(r) : null;
    },
    getRide: async (id) => copy(find(id)),
    cancel: async (id) => {
      const ride = find(id);
      if (!['requested', 'accepted', 'arrived'].includes(ride.status)) throw new ApiError(409, 'Cette course ne peut plus être annulée.');
      stop(id);
      update(ride, { status: 'cancelled', cancelledBy: 'passenger', cancelledAt: new Date().toISOString() });
      return copy(ride);
    },
    rate: async (id, stars) => {
      const ride = find(id);
      if (ride.status !== 'completed' || ride.ratingByPassenger) throw new ApiError(409, 'Course non terminée ou déjà notée.');
      ride.ratingByPassenger = stars;
      return copy(ride);
    },
  };

  function connect(handlers) {
    listeners.add(handlers);
    setTimeout(() => handlers.onConnect && handlers.onConnect(), 0);
    return { close: () => listeners.delete(handlers) };
  }

  return { api, connect, stopAll: () => [...timers.keys()].forEach(stop) };
}
