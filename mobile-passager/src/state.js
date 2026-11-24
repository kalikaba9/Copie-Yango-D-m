// État de l'application passager. Fonctions pures, testées dans tests/state.test.js.

export const OPEN = ['requested', 'accepted', 'arrived', 'in_progress'];

export const initialState = {
  status: 'loading', // loading | signedOut | ready
  user: null,
  ride: null, // course commandée (y compris « aucun chauffeur »)
  driverLocation: null,
  finishedRide: null, // course terminée, à noter
  notice: null,
};

const locationOf = (ride, fallback) => (ride.driver && ride.driver.location) || fallback;

export function reducer(state, action) {
  switch (action.type) {
    case 'SESSION_LOADED': {
      const ride = action.ride && OPEN.includes(action.ride.status) ? action.ride : null;
      return {
        ...initialState,
        status: 'ready',
        user: action.user,
        ride,
        driverLocation: ride ? locationOf(ride, null) : null,
        finishedRide: state.finishedRide,
      };
    }
    case 'SIGNED_OUT':
      return { ...initialState, status: 'signedOut' };

    case 'USER_UPDATED':
      return { ...state, user: action.user };

    case 'RIDE_CREATED':
      return { ...state, ride: action.ride, driverLocation: null };

    case 'RIDE_UPDATED': {
      const r = action.ride;
      if (!state.ride || state.ride.id !== r.id) return state; // ancienne course ou événement en double

      if (OPEN.includes(r.status) || r.status === 'no_driver') {
        return { ...state, ride: r, driverLocation: locationOf(r, state.driverLocation) };
      }
      if (r.status === 'completed') {
        return { ...state, ride: null, driverLocation: null, finishedRide: r };
      }
      // Annulée
      const notice =
        r.cancelledBy === 'driver' ? 'Le chauffeur a annulé. Vous pouvez commander à nouveau.' : null;
      return { ...state, ride: null, driverLocation: null, notice };
    }
    case 'DRIVER_LOCATION':
      if (!state.ride || state.ride.id !== action.rideId) return state;
      return { ...state, driverLocation: { lat: action.lat, lng: action.lng } };

    case 'RIDE_DISMISSED':
      return { ...state, ride: null, driverLocation: null };

    case 'FINISH_ACK':
      return { ...state, finishedRide: null };

    case 'NOTICE_SHOWN':
      return { ...state, notice: null };

    default:
      return state;
  }
}

export function currentScreen(state) {
  if (state.status === 'loading') return 'loading';
  if (state.status === 'signedOut') return 'login';
  if (!state.user.name) return 'name';
  if (state.finishedRide) return 'rate';
  if (state.ride) {
    return state.ride.status === 'requested' || state.ride.status === 'no_driver' ? 'searching' : 'ride';
  }
  return 'home';
}
