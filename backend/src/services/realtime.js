// Point d'accès unique à Socket.IO pour les services.
// Chaque utilisateur connecté rejoint la salle "user:<id>".
let io = null;

function setIo(instance) {
  io = instance;
}

function emitToUser(userId, event, payload) {
  if (io && userId) io.to(`user:${userId}`).emit(event, payload);
}

module.exports = { setIo, emitToUser };
