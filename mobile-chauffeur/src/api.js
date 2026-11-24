export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Client de l'API Dem. getToken() renvoie le jeton (Firebase ou "dev:+221...").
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
