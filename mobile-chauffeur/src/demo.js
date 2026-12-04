// Mode démo (EXPO_PUBLIC_DEMO=1) : un faux serveur dans l'application chauffeur.
// Même interface que createApi + connectRealtime, sans réseau :
// le compte est validé automatiquement et des courses sont proposées tant que le chauffeur est en ligne.
import { ApiError } from './api';

const TARIFF = { baseFare: 500, perKm: 200, perMinute: 20, minimumFare: 1000, rounding: 100, roadFactor: 1.3, avgSpeedKmh: 18, commissionRate: 0.1 };

export const DEMO_TIMING = { firstOffer: 4000, nextOffer: 8000, offerSec: 30 };

const LIBERTE_6 = { lat: 14.7245, lng: -17.4593 };
const PASSENGERS = ['Awa', 'Fatou', 'Babacar', 'Aminata', 'Khady', 'Ousmane'];
const PICKUPS = ['Station-service', 'Pharmacie du quartier', 'Arrêt de bus', 'Boulangerie', 'Mosquée du quartier'];
// Destinations connues de Dakar (utilisées si le chauffeur est à Dakar).
const DESTINATIONS = [
  { label: 'Marché Sandaga', lat: 14.6708, lng: -17.4381 },
  { label: 'Université Cheikh Anta Diop', lat: 14.6927, lng: -17.4627 },
  { label: 'Plage de Ngor', lat: 14.752, lng: -17.515 },
  { label: 'Monument de la Renaissance', lat: 14.7222, lng: -17.495 },
  { label: 'Marché HLM', lat: 14.71, lng: -17.444 },
  { label: 'Place de l’Indépendance', lat: 14.6681, lng: -17.432 },
];

const toRad = (d) => (d * Math.PI) / 180;
function haversineKm(a, b) {
  const h = Math.sin(toRad(b.lat - a.lat) / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(toRad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function estimateRide(pickup, dropoff, t = TARIFF) {
  const distanceKm = Math.round(haversineKm(pickup, dropoff) * t.roadFactor * 100) / 100;
  const durationMin = Math.max(1, Math.round((distanceKm / t.avgSpeedKmh) * 60));
  const raw = t.baseFare + t.perKm * distanceKm + t.perMinute * durationMin;
  return { distanceKm, durationMin, price: Math.max(t.minimumFare, Math.ceil(raw / t.rounding) * t.rounding) };
}

const pick = (list, i) => list[i % list.length];
const copy = (x) => JSON.parse(JSON.stringify(x));

export function createDemoBackend({ timing = DEMO_TIMING, random = Math.random } = {}) {
  const user = { id: 1, phone: '+221780000001', name: null, role: 'passenger', rating: 4.9 };
  let driver = null;
  let location = null;
  let offer = null;
  let ride = null;
  let nextId = 1;
  let offerTimer = null;
  let expiryTimer = null;
  const completed = [];
  const listeners = new Set();

  const emit = (event, payload) => listeners.forEach((h) => h[event] && h[event](copy(payload)));
  const clearOfferTimers = () => {
    clearTimeout(offerTimer);
    clearTimeout(expiryTimer);
  };
  const scheduleOffer = (ms) => {
    clearOfferTimers();
    offerTimer = setTimeout(makeOffer, ms);
  };
  const requireApproved = () => {
    if (!driver) throw new ApiError(403, 'Vous n’êtes pas inscrit comme chauffeur.');
    if (driver.status !== 'approved') throw new ApiError(403, 'Votre compte chauffeur n’est pas encore validé.');
  };

  function makeOffer() {
    if (!driver || !driver.isOnline || ride) return;
    const here = location || LIBERTE_6;
    const n = nextId;
    const angle = random() * 2 * Math.PI;
    const pickupPoint = { lat: here.lat + 0.006 * Math.cos(angle), lng: here.lng + 0.006 * Math.sin(angle) }; // ≈ 700 m
    const inDakar = haversineKm(here, LIBERTE_6) < 30;
    const dest = inDakar
      ? pick(DESTINATIONS, n + Math.floor(random() * DESTINATIONS.length))
      : { label: 'Centre-ville', lat: here.lat + 0.04, lng: here.lng - 0.03 };
    const pickup = { ...pickupPoint, label: pick(PICKUPS, n) };
    const dropoff = { lat: dest.lat, lng: dest.lng, label: dest.label };
    offer = {
      id: nextId++,
      status: 'requested',
      pickup,
      dropoff,
      ...estimateRide(pickup, dropoff),
      paymentMethod: 'cash',
      passenger: { id: 100 + n, name: pick(PASSENGERS, n), rating: 4.8, phone: null },
      driver: null,
      distanceToPickupKm: Math.round(haversineKm(here, pickup) * 100) / 100,
      expiresInSec: timing.offerSec,
    };
    emit('onOffer', offer);
    // Personne n'a accepté : l'offre disparaît, une autre arrive.
    expiryTimer = setTimeout(() => {
      if (offer) emit('onOfferClosed', { rideId: offer.id });
      offer = null;
      scheduleOffer(timing.nextOffer);
    }, timing.offerSec * 1000);
  }

  function setRide(changes) {
    Object.assign(ride, changes);
    emit('onRideUpdated', ride);
    return copy(ride);
  }

  function advance(id, from, to, extra = {}) {
    if (!ride || ride.id !== id || ride.status !== from) throw new ApiError(409, 'Action impossible à cette étape de la course.');
    return setRide({ status: to, ...extra });
  }

  const api = {
    me: async () => {
      // En démo, l'équipe « valide » le compte dès qu'on actualise.
      if (driver && driver.status === 'pending') driver.status = 'approved';
      return { user: copy(user), driver: driver && copy(driver) };
    },
    updateName: async (name) => {
      user.name = name;
      return { user: copy(user) };
    },
    registerDriver: async ({ licenseNumber, vehicle }) => {
      if (driver) throw new ApiError(409, 'Vous êtes déjà inscrit comme chauffeur.');
      driver = { status: 'pending', isOnline: false, licenseNumber, vehicle: { ...vehicle, plate: vehicle.plate.toUpperCase() } };
      user.role = 'driver';
      return copy(driver);
    },
    setOnline: async (online, loc) => {
      requireApproved();
      driver.isOnline = online;
      if (online) {
        location = loc || location;
        if (!ride) scheduleOffer(timing.firstOffer);
      } else {
        clearOfferTimers();
        if (offer) emit('onOfferClosed', { rideId: offer.id });
        offer = null;
      }
      return { online };
    },
    refuse: async (id) => {
      if (offer && offer.id === id) {
        offer = null;
        scheduleOffer(timing.nextOffer);
      }
    },
    earnings: async () => {
      const today = new Date().toISOString().slice(0, 10);
      const items = completed.filter((r) => r.completedAt.slice(0, 10) === today);
      const gross = items.reduce((s, r) => s + r.price, 0);
      const commission = items.reduce((s, r) => s + r.commission, 0);
      return {
        date: today,
        rides: items.length,
        gross,
        commission,
        net: gross - commission,
        items: items
          .slice()
          .reverse()
          .map((r) => ({ id: r.id, pickupLabel: r.pickup.label, dropoffLabel: r.dropoff.label, price: r.price, commission: r.commission, paymentMethod: r.paymentMethod, completedAt: r.completedAt })),
      };
    },
    currentRide: async () => (ride ? copy(ride) : null),
    accept: async (id) => {
      requireApproved();
      if (!offer || offer.id !== id) throw new ApiError(409, 'Cette course a déjà été prise ou annulée.');
      clearOfferTimers();
      const { distanceToPickupKm, expiresInSec, ...rest } = offer;
      offer = null;
      ride = { ...rest, status: 'accepted', acceptedAt: new Date().toISOString() };
      emit('onRideUpdated', ride);
      return copy(ride);
    },
    arrived: async (id) => advance(id, 'accepted', 'arrived', { arrivedAt: new Date().toISOString() }),
    start: async (id) => advance(id, 'arrived', 'in_progress', { startedAt: new Date().toISOString() }),
    complete: async (id) => {
      const done = advance(id, 'in_progress', 'completed', {
        completedAt: new Date().toISOString(),
        commission: Math.round(ride.price * TARIFF.commissionRate),
      });
      completed.push(copy(ride));
      ride = null;
      if (driver.isOnline) scheduleOffer(timing.nextOffer);
      return done;
    },
    cancel: async (id) => {
      if (!ride || ride.id !== id || !['accepted', 'arrived'].includes(ride.status)) {
        throw new ApiError(409, 'Cette course ne peut plus être annulée.');
      }
      const r = setRide({ status: 'cancelled', cancelledBy: 'driver', cancelledAt: new Date().toISOString() });
      ride = null;
      if (driver.isOnline) scheduleOffer(timing.nextOffer);
      return r;
    },
    rate: async (id, stars) => {
      const r = completed.find((x) => x.id === id);
      if (!r || r.ratingByDriver) throw new ApiError(409, 'Course non terminée ou déjà notée.');
      r.ratingByDriver = stars;
      return copy(r);
    },
  };

  function connect(handlers) {
    listeners.add(handlers);
    setTimeout(() => handlers.onConnect && handlers.onConnect(), 0);
    return {
      sendLocation: (lat, lng) => {
        location = { lat, lng };
      },
      close: () => listeners.delete(handlers),
    };
  }

  return { api, connect, stopAll: clearOfferTimers };
}
