import { useCallback } from 'react';
import { REFRESH_MS } from '../config';
import { formatDateTime, formatFcfa, RIDE_STATUS } from '../format';
import { useResource } from '../useResource';
import { Badge, Empty, ErrorNote, PageHeader } from '../ui';

export default function Overview({ api, onNavigate }) {
  const stats = useResource(useCallback(() => api.stats(), [api]), { refreshMs: REFRESH_MS });
  const recent = useResource(useCallback(() => api.rides({ limit: 8 }), [api]), { refreshMs: REFRESH_MS });
  const s = stats.data;

  return (
    <>
      <PageHeader title="Aujourd’hui" subtitle="Mis à jour automatiquement toutes les 15 secondes." />
      <ErrorNote error={stats.error} onRetry={stats.reload} />

      {s && s.drivers.pending > 0 && (
        <button type="button" className="note note-warn note-action" onClick={() => onNavigate('chauffeurs')}>
          <strong>
            {s.drivers.pending} chauffeur{s.drivers.pending > 1 ? 's' : ''} en attente de validation
          </strong>
          <span>Voir les demandes →</span>
        </button>
      )}

      <section className="kpis" aria-label="Chiffres du jour">
        <Kpi label="Chiffre d’affaires du jour" value={s && formatFcfa(s.gross)} hint="courses terminées" />
        <Kpi label="Commission Dem" value={s && formatFcfa(s.commission)} accent />
        <Kpi
          label="Courses terminées"
          value={s && s.rides.completed}
          hint={s && `sur ${s.rides.requested} demandée${s.rides.requested > 1 ? 's' : ''}`}
        />
        <Kpi
          label="Chauffeurs en ligne"
          value={s && s.drivers.online}
          hint={s && `sur ${s.drivers.approved} validé${s.drivers.approved > 1 ? 's' : ''}`}
        />
      </section>

      {s && (
        <section className="strip" aria-label="Détail des demandes">
          <span>
            <strong>{s.activeRides}</strong> en cours maintenant
          </span>
          <span>
            <strong>{s.rides.noDriver}</strong> sans chauffeur
          </span>
          <span>
            <strong>{s.rides.cancelled}</strong> annulée{s.rides.cancelled > 1 ? 's' : ''}
          </span>
          <span>
            <strong>{s.passengers}</strong> passager{s.passengers > 1 ? 's' : ''} inscrits
          </span>
        </section>
      )}

      <section className="panel">
        <div className="panel-head">
          <h2>Dernières courses</h2>
          <button type="button" className="btn btn-small" onClick={() => onNavigate('courses')}>
            Toutes les courses
          </button>
        </div>
        <ErrorNote error={recent.error} onRetry={recent.reload} />
        {recent.data && recent.data.length === 0 && <Empty>Aucune course pour l’instant.</Empty>}
        {recent.data && recent.data.length > 0 && (
          <ul className="feed">
            {recent.data.map((r) => (
              <li key={r.id}>
                <span className="feed-time">{formatDateTime(r.requestedAt)}</span>
                <span className="feed-route">
                  {r.pickup.label || 'Départ'} → {r.dropoff.label || 'Arrivée'}
                </span>
                <span className="feed-price">{formatFcfa(r.price)}</span>
                <Badge tone={RIDE_STATUS[r.status].tone}>{RIDE_STATUS[r.status].label}</Badge>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function Kpi({ label, value, hint, accent }) {
  return (
    <div className={`kpi${accent ? ' kpi-accent' : ''}`}>
      <span className="kpi-label">{label}</span>
      <span className="kpi-value">{value ?? '…'}</span>
      {hint && <span className="kpi-hint">{hint}</span>}
    </div>
  );
}
