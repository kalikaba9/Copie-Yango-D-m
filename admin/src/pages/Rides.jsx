import { useCallback, useState } from 'react';
import { REFRESH_MS } from '../config';
import { CANCELLED_BY, formatDateTime, formatFcfa, formatPhone, PAYMENT_LABELS, RIDE_STATUS } from '../format';
import { useResource } from '../useResource';
import { Badge, Empty, ErrorNote, PageHeader } from '../ui';

const FILTERS = [
  { id: '', label: 'Toutes' },
  { id: 'in_progress', label: 'En course' },
  { id: 'completed', label: 'Terminées' },
  { id: 'cancelled', label: 'Annulées' },
  { id: 'no_driver', label: 'Sans chauffeur' },
];

export default function Rides({ api }) {
  const [status, setStatus] = useState('');
  const rides = useResource(useCallback(() => api.rides({ status, limit: 100 }), [api, status]), {
    refreshMs: REFRESH_MS,
  });

  return (
    <>
      <PageHeader title="Courses" subtitle="Les 100 dernières, mises à jour toutes les 15 secondes.">
        <label className="inline-field">
          <span>Afficher</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {FILTERS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
      </PageHeader>

      <ErrorNote error={rides.error} onRetry={rides.reload} />

      <section className="panel panel-flush">
        {rides.data && rides.data.length === 0 && <Empty>Aucune course.</Empty>}
        {rides.data && rides.data.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>N°</th>
                  <th>Demandée</th>
                  <th>Trajet</th>
                  <th>Passager</th>
                  <th>Chauffeur</th>
                  <th className="right">Prix</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {rides.data.map((r) => (
                  <tr key={r.id}>
                    <td className="mono">{r.id}</td>
                    <td className="nowrap">{formatDateTime(r.requestedAt)}</td>
                    <td>
                      <div className="cell-main">
                        {r.pickup.label || 'Départ'} → {r.dropoff.label || 'Arrivée'}
                      </div>
                      <div className="cell-sub">
                        {String(r.distanceKm).replace('.', ',')} km · ≈ {r.durationMin} min
                      </div>
                    </td>
                    <td>
                      <div className="cell-main">{r.passenger.name || '—'}</div>
                      <div className="cell-sub nowrap">{formatPhone(r.passenger.phone)}</div>
                    </td>
                    <td>
                      {r.driver ? (
                        <>
                          <div className="cell-main">{r.driver.name || '—'}</div>
                          <div className="cell-sub mono">{r.driver.vehicle.plate}</div>
                        </>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td className="right">
                      <div className="cell-main">{formatFcfa(r.price)}</div>
                      <div className="cell-sub">
                        {PAYMENT_LABELS[r.paymentMethod]}
                        {r.commission != null && ` · comm. ${formatFcfa(r.commission)}`}
                      </div>
                    </td>
                    <td>
                      <Badge tone={RIDE_STATUS[r.status].tone}>{RIDE_STATUS[r.status].label}</Badge>
                      {r.status === 'cancelled' && r.cancelledBy && <div className="cell-sub">{CANCELLED_BY[r.cancelledBy]}</div>}
                      {r.ratingByPassenger && <div className="cell-sub">Note passager : ★ {r.ratingByPassenger}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
