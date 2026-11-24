import { useCallback, useState } from 'react';
import { formatDateTime, formatPhone } from '../format';
import { useResource } from '../useResource';
import { Badge, Empty, ErrorNote, PageHeader } from '../ui';

const TABS = [
  { id: 'pending', label: 'En attente' },
  { id: 'approved', label: 'Validés' },
  { id: 'suspended', label: 'Suspendus' },
];

export default function Drivers({ api, onChanged }) {
  const [tab, setTab] = useState('pending');
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null);
  const all = useResource(useCallback(() => api.drivers(), [api]));

  const drivers = all.data || [];
  const count = (status) => drivers.filter((d) => d.status === status).length;
  const shown = drivers.filter((d) => d.status === tab);

  async function act(driver, action) {
    const name = driver.name || formatPhone(driver.phone);
    if (action === 'suspend' && !window.confirm(`Suspendre ${name} ? Il sera mis hors ligne et ne recevra plus de courses.`)) {
      return;
    }
    setBusyId(driver.userId);
    setActionError(null);
    try {
      await (action === 'approve' ? api.approveDriver(driver.userId) : api.suspendDriver(driver.userId));
      await all.reload();
      onChanged();
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <PageHeader title="Chauffeurs" subtitle="Vérifiez le permis et le véhicule avant de valider un compte." />

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`tab${tab === t.id ? ' tab-active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label} <span className="tab-count">{all.data ? count(t.id) : '…'}</span>
          </button>
        ))}
      </div>

      <ErrorNote error={all.error || actionError} onRetry={all.error ? all.reload : undefined} />

      <section className="panel panel-flush">
        {all.data && shown.length === 0 && (
          <Empty>{tab === 'pending' ? 'Aucune demande en attente.' : 'Aucun chauffeur dans cette liste.'}</Empty>
        )}
        {shown.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Chauffeur</th>
                  <th>Véhicule</th>
                  <th>Plaque</th>
                  <th>Permis</th>
                  <th>Note</th>
                  <th>Inscrit le</th>
                  <th className="right">Action</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((d) => (
                  <tr key={d.userId}>
                    <td>
                      <div className="cell-main">{d.name || 'Sans nom'}</div>
                      <div className="cell-sub">
                        <a href={`tel:${d.phone}`}>{formatPhone(d.phone)}</a>
                        {d.status === 'approved' && (
                          <Badge tone={d.isOnline ? 'ok' : 'muted'}>{d.isOnline ? 'En ligne' : 'Hors ligne'}</Badge>
                        )}
                      </div>
                    </td>
                    <td>
                      {d.vehicle.make} {d.vehicle.model}
                      <div className="cell-sub">{d.vehicle.color}</div>
                    </td>
                    <td className="mono">{d.vehicle.plate}</td>
                    <td className="mono">{d.licenseNumber}</td>
                    <td>{d.rating != null ? `★ ${String(d.rating).replace('.', ',')}` : '—'}</td>
                    <td>{formatDateTime(d.createdAt)}</td>
                    <td className="right">
                      {d.status === 'approved' ? (
                        <button type="button" className="btn btn-small btn-danger" disabled={busyId === d.userId} onClick={() => act(d, 'suspend')}>
                          Suspendre
                        </button>
                      ) : (
                        <button type="button" className="btn btn-small btn-primary" disabled={busyId === d.userId} onClick={() => act(d, 'approve')}>
                          {d.status === 'pending' ? 'Valider' : 'Réactiver'}
                        </button>
                      )}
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
