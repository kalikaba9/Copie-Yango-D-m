import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Vibration } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { API_URL } from './config';
import { createApi } from './api';
import { connectRealtime } from './realtime';
import { getToken, restoreSession, signOut } from './auth';
import { ensureLocationPermission, getCurrentPoint, watchPoint } from './location';
import { currentScreen, initialState, reducer } from './state';

const KEEP_AWAKE_TAG = 'dem-driver';

// Toute la logique de l'application chauffeur : session, API, temps réel, GPS.
export function useDriverSession() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const api = useMemo(() => createApi({ baseUrl: API_URL, getToken }), []);
  const realtime = useRef(null);
  // Dernier état connu, lu par les actions et les gestionnaires temps réel.
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const load = useCallback(async () => {
    try {
      const [{ user, driver }, ride] = await Promise.all([api.me(), api.currentRide()]);
      dispatch({ type: 'SESSION_LOADED', user, driver, ride });
    } catch (err) {
      if (err.status === 401) {
        await signOut().catch(() => {});
        dispatch({ type: 'SIGNED_OUT' });
      } else {
        // L'écran de chargement affiche l'erreur et un bouton « Réessayer ».
        setError(err.message);
      }
    }
  }, [api]);

  // Démarrage : session déjà ouverte ?
  useEffect(() => {
    restoreSession()
      .then((ok) => (ok ? load() : dispatch({ type: 'SIGNED_OUT' })))
      .catch(() => dispatch({ type: 'SIGNED_OUT' }));
  }, [load]);

  // Temps réel, dès que le chauffeur est validé.
  const approved = state.status === 'ready' && state.driver && state.driver.status === 'approved';
  useEffect(() => {
    if (!approved) return undefined;
    const rt = connectRealtime({
      baseUrl: API_URL,
      getToken,
      handlers: {
        onOffer: (offer) => {
          Vibration.vibrate([0, 400, 200, 400]);
          dispatch({ type: 'OFFER_RECEIVED', offer, receivedAt: Date.now() });
        },
        onOfferClosed: ({ rideId }) => dispatch({ type: 'OFFER_CLOSED', rideId }),
        onRideUpdated: (ride) => dispatch({ type: 'RIDE_UPDATED', ride }),
        // Après une coupure réseau : récupérer ce qui a changé entre-temps.
        onConnect: () => {
          if (stateRef.current.ride) load();
        },
      },
    });
    realtime.current = rt;
    return () => {
      rt.close();
      realtime.current = null;
    };
  }, [approved, api, load]);

  // Gains du jour affichés sur l'accueil.
  useEffect(() => {
    if (!approved) return;
    api
      .earnings()
      .then((earnings) => dispatch({ type: 'EARNINGS_LOADED', earnings }))
      .catch(() => {});
  }, [approved, api]);

  // GPS : envoyé tant que le chauffeur est en ligne ou en course. Écran gardé allumé.
  const tracking = Boolean(approved && (state.online || state.ride));
  useEffect(() => {
    if (!tracking) return undefined;
    let subscription = null;
    let stopped = false;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    watchPoint((p) => realtime.current && realtime.current.sendLocation(p.lat, p.lng))
      .then((sub) => (stopped ? sub.remove() : (subscription = sub)))
      .catch((err) => setError(err.message));
    return () => {
      stopped = true;
      if (subscription) subscription.remove();
      deactivateKeepAwake(KEEP_AWAKE_TAG);
    };
  }, [tracking]);

  // Exécute une action en affichant l'attente et l'erreur éventuelle.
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

  const rideAction = useCallback(
    (name) => () =>
      run(async () => {
        const ride = await api[name](stateRef.current.ride.id);
        dispatch({ type: 'RIDE_UPDATED', ride });
      }),
    [api, run]
  );

  const actions = useMemo(
    () => ({
      signedIn: () => load(),
      refresh: () => {
        setError(null);
        return load();
      },

      register: ({ name, licenseNumber, vehicle }) =>
        run(async () => {
          const { user } = await api.updateName(name);
          dispatch({ type: 'USER_UPDATED', user });
          const driver = await api.registerDriver({ licenseNumber, vehicle });
          dispatch({ type: 'DRIVER_REGISTERED', driver });
        }),

      goOnline: () =>
        run(async () => {
          await ensureLocationPermission();
          const location = await getCurrentPoint();
          await api.setOnline(true, location);
          dispatch({ type: 'ONLINE_CHANGED', online: true });
        }),

      goOffline: () =>
        run(async () => {
          await api.setOnline(false);
          dispatch({ type: 'ONLINE_CHANGED', online: false });
        }),

      acceptOffer: () =>
        run(async () => {
          const offer = stateRef.current.offer;
          if (!offer) return;
          try {
            const ride = await api.accept(offer.id);
            dispatch({ type: 'RIDE_UPDATED', ride });
          } catch (err) {
            dispatch({ type: 'OFFER_DISMISSED' });
            throw err;
          }
        }),

      refuseOffer: () => dispatch({ type: 'OFFER_DISMISSED' }),

      arrived: rideAction('arrived'),
      start: rideAction('start'),
      complete: rideAction('complete'),
      cancel: rideAction('cancel'),

      // Fin de l'encaissement : note facultative du passager, puis retour à l'accueil.
      finish: (stars) =>
        run(async () => {
          const ride = stateRef.current.finishedRide;
          if (stars && ride) await api.rate(ride.id, stars).catch(() => {});
          dispatch({ type: 'FINISH_ACK' });
          const earnings = await api.earnings().catch(() => null);
          if (earnings) dispatch({ type: 'EARNINGS_LOADED', earnings });
        }),

      loadEarnings: () =>
        run(async () => {
          dispatch({ type: 'EARNINGS_LOADED', earnings: await api.earnings() });
        }),

      noticeShown: () => dispatch({ type: 'NOTICE_SHOWN' }),

      signOut: () =>
        run(async () => {
          if (stateRef.current.online) await api.setOnline(false).catch(() => {});
          await signOut();
          dispatch({ type: 'SIGNED_OUT' });
        }),
    }),
    [api, load, run, rideAction]
  );

  return { state, screen: currentScreen(state), error, clearError: () => setError(null), busy, actions };
}
