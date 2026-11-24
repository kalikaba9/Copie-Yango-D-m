import { io } from 'socket.io-client';

// Connexion temps réel. Le jeton est redemandé à chaque (re)connexion,
// ce qui suit le renouvellement automatique des jetons Firebase.
export function connectRealtime({ baseUrl, getToken, handlers = {}, ioImpl = io }) {
  const socket = ioImpl(baseUrl, {
    transports: ['websocket'],
    auth: (cb) => {
      getToken()
        .then((token) => cb({ token }))
        .catch(() => cb({}));
    },
  });

  const on = (event, handler) => handler && socket.on(event, handler);
  on('ride:updated', handlers.onRideUpdated);
  on('ride:driver_location', handlers.onDriverLocation);
  on('connect', handlers.onConnect);

  return {
    socket,
    close() {
      socket.removeAllListeners();
      socket.disconnect();
    },
  };
}
