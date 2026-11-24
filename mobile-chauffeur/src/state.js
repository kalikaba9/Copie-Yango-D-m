// État de l'application chauffeur. Fonctions pures, testées dans tests/state.test.js.

export const ACTIVE = ['accepted', 'arrived', 'in_progress'];

export const initialState = {
  status: 'loading', // loading | signedOut | ready
  user: null,
  driver: null,
  online: false,
  offer: null, // course proposée, avec expiresAt (ms)
  ride: null, // course en cours
  finishedRide: null, // course terminée, en attente d'encaissement
  notice: null, // message à afficher une fois
  earnings: null,
};

export function reducer(state, action) {
  switch (action.type) {
    case 'SESSION_LOADED': {
      const ride = action.ride && ACTIVE.includes(action.ride.status) ? action.ride : null;
      return {
        ...initialState,
        status: 'ready',
        user: action.user,
        driver: action.driver,
        online: Boolean(action.driver && action.driver.isOnline),
        ride,
        earnings: state.earnings,
      };
    }
    case 'SIGNED_OUT':
      return { ...initialState, status: 'signedOut' };

    case 'USER_UPDATED':
      return { ...state, user: action.user };

    case 'DRIVER_REGISTERED':
      return { ...state, driver: action.driver };

    case 'ONLINE_CHANGED':
      return { ...state, online: action.online, offer: action.online ? state.offer : null };

    case 'OFFER_RECEIVED': {
      if (!state.online || state.ride || state.finishedRide) return state;
      const { offer, receivedAt } = action;
      return { ...state, offer: { ...offer, expiresAt: receivedAt + (offer.expiresInSec || 30) * 1000 } };
    }
    case 'OFFER_CLOSED':
      return state.offer && state.offer.id === action.rideId ? { ...state, offer: null } : state;

    case 'OFFER_DISMISSED':
      return { ...state, offer: null };

    case 'RIDE_UPDATED': {
      const r = action.ride;
      const offer = state.offer && state.offer.id === r.id && r.status !== 'requested' ? null : state.offer;
      const isMine = state.ride && state.ride.id === r.id;
      const unchanged = offer === state.offer ? state : { ...state, offer };

      if (ACTIVE.includes(r.status)) {
        // Une course active n'appartient qu'à son chauffeur : le serveur ne l'envoie qu'à lui.
        if (state.ride && !isMine) return unchanged;
        return { ...state, ride: r, offer: null };
      }
      if (!isMine) return unchanged; // événement en double ou d'une autre course
      if (r.status === 'completed') return { ...state, ride: null, finishedRide: r, offer };
      if (r.status === 'cancelled') {
        const notice = r.cancelledBy === 'passenger' ? 'Le passager a annulé la course.' : 'Course annulée.';
        return { ...state, ride: null, notice, offer };
      }
      return { ...state, ride: null, offer };
    }
    case 'FINISH_ACK':
      return { ...state, finishedRide: null };

    case 'NOTICE_SHOWN':
      return { ...state, notice: null };

    case 'EARNINGS_LOADED':
      return { ...state, earnings: action.earnings };

    default:
      return state;
  }
}

// Quel écran afficher.
export function currentScreen(state) {
  if (state.status === 'loading') return 'loading';
  if (state.status === 'signedOut') return 'login';
  if (!state.driver) return 'register';
  if (state.driver.status !== 'approved') return 'pending';
  if (state.finishedRide) return 'cash';
  if (state.ride) return 'ride';
  return 'home';
}
