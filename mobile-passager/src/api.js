export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Client de l'API Dem côté passager. getToken() renvoie le jeton (Firebase ou "dev:+221...").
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

  return {
    me: () => request('GET', '/api/me'),
    updateName: (name) => request('PATCH', '/api/me', { name }).then((d) => d.user),
    estimate: (pickup, dropoff) => request('POST', '/api/rides/estimate', { pickup, dropoff }),
    createRide: ({ pickup, dropoff, paymentMethod = 'cash' }) =>
      request('POST', '/api/rides', { pickup, dropoff, paymentMethod }).then((d) => d.ride),
    currentRide: () => request('GET', '/api/rides/current').then((d) => d.ride),
    getRide: (id) => request('GET', `/api/rides/${id}`).then((d) => d.ride),
    cancel: (id) => request('POST', `/api/rides/${id}/cancel`).then((d) => d.ride),
    rate: (id, stars) => request('POST', `/api/rides/${id}/rate`, { stars }).then((d) => d.ride),
  };
}
