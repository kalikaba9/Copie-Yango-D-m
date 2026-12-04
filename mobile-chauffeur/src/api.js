export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Client de l'API Dem. getToken() renvoie le jeton (Firebase ou "dev:+221...").
// Au-delà de timeoutMs sans réponse, on abandonne au lieu de laisser l'écran bloqué.
// 20 s : laisse le temps à un serveur gratuit en veille (Render) de se réveiller.
export function createApi({ baseUrl, getToken, fetchImpl = fetch, timeoutMs = 20000 }) {
  async function request(method, path, body) {
    const token = await getToken();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res;
    try {
      res = await fetchImpl(baseUrl + path, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (err) {
      throw new ApiError(
        0,
        err && err.name === 'AbortError'
          ? `Le serveur ne répond pas (${baseUrl}). Vérifiez l'adresse de l'API et votre connexion.`
          : `Serveur injoignable (${baseUrl}). Vérifiez votre connexion et l'adresse de l'API.`
      );
    } finally {
      clearTimeout(timer);
    }
    let data = null;
    try {
      data = await res.json();
    } catch {
      // réponse vide ou non JSON
    }
    if (!res.ok) throw new ApiError(res.status, (data && data.error) || 'Erreur du serveur. Réessayez.');
    return data;
  }

  const ride = (id, action, body) => request('POST', `/api/rides/${id}/${action}`, body).then((d) => d.ride);

  return {
    me: () => request('GET', '/api/me'),
    updateName: (name) => request('PATCH', '/api/me', { name }),
    registerDriver: ({ licenseNumber, vehicle }) =>
      request('POST', '/api/drivers/register', { licenseNumber, vehicle }).then((d) => d.driver),
    setOnline: (online, location) =>
      request('POST', '/api/drivers/me/status', online ? { online, location } : { online }),
    earnings: (date) => request('GET', `/api/drivers/me/earnings${date ? `?date=${date}` : ''}`),
    currentRide: () => request('GET', '/api/rides/current').then((d) => d.ride),
    accept: (id) => ride(id, 'accept'),
    arrived: (id) => ride(id, 'arrived'),
    start: (id) => ride(id, 'start'),
    complete: (id) => ride(id, 'complete'),
    cancel: (id) => ride(id, 'cancel'),
    rate: (id, stars) => ride(id, 'rate', { stars }),
  };
}
