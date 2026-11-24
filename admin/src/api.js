export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Client de l'API d'administration. getToken() renvoie le jeton (Firebase ou "dev:+221...").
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
      throw new ApiError(0, 'Serveur injoignable. Vérifiez que l’API est démarrée.');
    }
    let data = null;
    try {
      data = await res.json();
    } catch {
      // réponse vide
    }
    if (!res.ok) throw new ApiError(res.status, (data && data.error) || 'Erreur du serveur.');
    return data;
  }

  const qs = (params) => {
    const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== '')).toString();
    return s ? `?${s}` : '';
  };

  return {
    me: () => request('GET', '/api/me'),
    stats: (date) => request('GET', `/api/admin/stats${qs({ date })}`),
    drivers: (status) => request('GET', `/api/admin/drivers${qs({ status })}`).then((d) => d.drivers),
    approveDriver: (userId) => request('POST', `/api/admin/drivers/${userId}/approve`),
    suspendDriver: (userId) => request('POST', `/api/admin/drivers/${userId}/suspend`),
    rides: ({ status, limit } = {}) => request('GET', `/api/admin/rides${qs({ status, limit })}`).then((d) => d.rides),
    tariff: () => request('GET', '/api/admin/tariff').then((d) => d.tariff),
    updateTariff: (changes) => request('PUT', '/api/admin/tariff', changes).then((d) => d.tariff),
  };
}
