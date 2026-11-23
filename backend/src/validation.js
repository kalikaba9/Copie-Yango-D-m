const { badRequest } = require('./errors');

function isNumber(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

// { lat, lng, label? } -> objet propre, ou erreur 400.
function parsePoint(value, name) {
  if (!value || typeof value !== 'object') throw badRequest(`${name} est requis.`);
  const { lat, lng, label } = value;
  if (!isNumber(lat) || lat < -90 || lat > 90) throw badRequest(`${name}.lat est invalide.`);
  if (!isNumber(lng) || lng < -180 || lng > 180) throw badRequest(`${name}.lng est invalide.`);
  if (label !== undefined && (typeof label !== 'string' || label.length > 200)) {
    throw badRequest(`${name}.label est invalide.`);
  }
  return { lat, lng, label: label ? label.trim() : null };
}

function requiredString(value, name, max = 100) {
  if (typeof value !== 'string' || !value.trim()) throw badRequest(`${name} est requis.`);
  if (value.length > max) throw badRequest(`${name} est trop long.`);
  return value.trim();
}

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw badRequest('Identifiant invalide.');
  return id;
}

module.exports = { isNumber, parsePoint, requiredString, parseId };
