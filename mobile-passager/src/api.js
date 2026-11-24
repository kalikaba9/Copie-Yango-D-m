export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Client de l'API Dem côté passager. getToken() renvoie le jeton (Firebase ou "dev:+221...").
export function createApi({ baseUrl, getToken, fetchImpl = fetch }) {
  async function request(method, path, body) {
    const token = await getToken();
    let res;
    try {
      res = await fetchImpl(baseUrl + path, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, 'Pas de connexion. Vérifiez votre réseau.');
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
