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
  on('ride:new', handlers.onOffer);
  on('ride:offer_closed', handlers.onOfferClosed);
  on('ride:updated', handlers.onRideUpdated);
  on('connect', handlers.onConnect);
  on('disconnect', handlers.onDisconnect);

  return {
    socket,
    sendLocation(lat, lng) {
      if (socket.connected) socket.emit('driver:location', { lat, lng });
    },
    close() {
      socket.removeAllListeners();
      socket.disconnect();
    },
  };
}
