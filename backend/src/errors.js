class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const badRequest = (msg) => new HttpError(400, msg);
const unauthorized = (msg = 'Authentification requise.') => new HttpError(401, msg);
const forbidden = (msg = 'Accès refusé.') => new HttpError(403, msg);
const notFound = (msg = 'Introuvable.') => new HttpError(404, msg);
const conflict = (msg) => new HttpError(409, msg);

// Code PostgreSQL d'une violation de contrainte d'unicité.
const isUniqueViolation = (err, constraint) =>
  err && err.code === '23505' && (!constraint || err.constraint === constraint);

module.exports = { HttpError, badRequest, unauthorized, forbidden, notFound, conflict, isUniqueViolation };
