const { userFromToken } = require('./auth');
const { isNumber } = require('./validation');
const rides = require('./services/rides');

// Temps réel :
//  - connexion : io(URL, { auth: { token } })
//  - le serveur envoie : ride:new (offre au chauffeur), ride:offer_closed,
//    ride:updated (changement de statut), ride:driver_location (au passager)
//  - le chauffeur envoie : driver:location { lat, lng }
function setupSocket(io) {
  io.use(async (socket, next) => {
    try {
      socket.data.user = await userFromToken(socket.handshake.auth && socket.handshake.auth.token);
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    socket.join(`user:${user.id}`);

    socket.on('driver:location', async (payload, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      const { lat, lng } = payload || {};
      if (!isNumber(lat) || !isNumber(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
        return reply({ ok: false, error: 'Position invalide.' });
      }
      try {
        const updated = await rides.updateDriverLocation(user.id, { lat, lng });
        reply(updated ? { ok: true } : { ok: false, error: 'Réservé aux chauffeurs.' });
      } catch (err) {
        console.error('driver:location', err);
        reply({ ok: false, error: 'Erreur interne.' });
      }
    });
  });
}

module.exports = { setupSocket };
