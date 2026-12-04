import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { API_URL, DEMO } from './config';
import { createApi } from './api';
import { connectRealtime } from './realtime';
import { createDemoBackend } from './demo';
import { getToken, restoreSession, signOut } from './auth';
import { describePoint, ensureLocationPermission, getCurrentPoint } from './location';
import { currentScreen, initialState, reducer } from './state';

// Toute la logique de l'application passager : session, API, temps réel.
export function usePassengerSession() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  // Vrai serveur, ou faux serveur intégré en mode démo.
  const backend = useMemo(
    () =>
      DEMO
        ? createDemoBackend()
        : {
            api: createApi({ baseUrl: API_URL, getToken }),
            connect: (handlers) => connectRealtime({ baseUrl: API_URL, getToken, handlers }),
          },
    []
  );
  const api = backend.api;

  // Dernier état connu, lu par les actions et les gestionnaires temps réel.
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const load = useCallback(async () => {
    try {
      const [{ user }, ride] = await Promise.all([api.me(), api.currentRide()]);
      dispatch({ type: 'SESSION_LOADED', user, ride });
    } catch (err) {
      if (err.status === 401) {
        await signOut().catch(() => {});
        dispatch({ type: 'SIGNED_OUT' });
        setError(err.message); // affiché sur l'écran de connexion (ex. code d'accès incorrect)
      } else {
        setError(err.message); // l'écran de chargement propose « Réessayer »
      }
    }
  }, [api]);

  useEffect(() => {
    restoreSession()
      .then((ok) => (ok ? load() : dispatch({ type: 'SIGNED_OUT' })))
      .catch(() => dispatch({ type: 'SIGNED_OUT' }));
  }, [load]);

  // Temps réel dès que la session est prête.
  const ready = state.status === 'ready';
  useEffect(() => {
    if (!ready) return undefined;
    const rt = backend.connect({
        onRideUpdated: (ride) => dispatch({ type: 'RIDE_UPDATED', ride }),
        onDriverLocation: ({ rideId, lat, lng }) => dispatch({ type: 'DRIVER_LOCATION', rideId, lat, lng }),
        // Après une coupure : relire la course pour ne rien manquer.
        onConnect: () => {
          const ride = stateRef.current.ride;
          if (ride && ride.status !== 'no_driver') {
            api
              .getRide(ride.id)
              .then((r) => dispatch({ type: 'RIDE_UPDATED', ride: r }))
              .catch(() => {});
          }
        },
    });
    return () => rt.close();
  }, [ready, api, backend]);

  const run = useCallback(async (fn) => {
    setBusy(true);
    setError(null);
    try {
      return await fn();
    } catch (err) {
      setError(err.message);
      return undefined;
    } finally {
      setBusy(false);
    }
  }, []);

  const actions = useMemo(
    () => ({
      signedIn: () => load(),
      refresh: () => {
        setError(null);
        return load();
      },

      saveName: (name) =>
        run(async () => {
          dispatch({ type: 'USER_UPDATED', user: await api.updateName(name) });
        }),

      // Point de départ = position actuelle. Le nom du lieu est cherché ensuite, sans faire attendre.
      locate: async () => {
        try {
          await ensureLocationPermission();
          return { ...(await getCurrentPoint()), label: 'Ma position' };
        } catch (err) {
          // En démo, on part de Liberté 6 si la position n'est pas disponible.
          if (DEMO) return { lat: 14.7245, lng: -17.4593, label: 'Rond-point Liberté 6' };
          setError(err.message);
          return null;
        }
      },

      describe: (point, fallback) => describePoint(point, fallback),

      estimate: (pickup, dropoff) => run(() => api.estimate(pickup, dropoff)),

      order: ({ pickup, dropoff, paymentMethod }) =>
        run(async () => {
          const ride = await api.createRide({ pickup, dropoff, paymentMethod });
          dispatch({ type: 'RIDE_CREATED', ride });
          return ride;
        }),

      cancel: () =>
        run(async () => {
          const ride = await api.cancel(stateRef.current.ride.id);
          dispatch({ type: 'RIDE_UPDATED', ride });
        }),

      // « Aucun chauffeur » : on revient à l'accueil, ou on recommande le même trajet.
      dismissRide: () => dispatch({ type: 'RIDE_DISMISSED' }),
      retry: () =>
        run(async () => {
          const { pickup, dropoff, paymentMethod } = stateRef.current.ride;
          dispatch({ type: 'RIDE_DISMISSED' });
          const ride = await api.createRide({ pickup, dropoff, paymentMethod });
          dispatch({ type: 'RIDE_CREATED', ride });
        }),

      finish: (stars) =>
        run(async () => {
          const ride = stateRef.current.finishedRide;
          if (stars && ride) await api.rate(ride.id, stars).catch(() => {});
          dispatch({ type: 'FINISH_ACK' });
        }),

      noticeShown: () => dispatch({ type: 'NOTICE_SHOWN' }),

      signOut: () =>
        run(async () => {
          await signOut();
          dispatch({ type: 'SIGNED_OUT' });
        }),
    }),
    [api, load, run]
  );

  return { state, screen: currentScreen(state), error, clearError: () => setError(null), busy, actions };
}
