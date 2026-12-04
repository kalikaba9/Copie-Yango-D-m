import { useCallback, useEffect, useMemo, useState } from 'react';
import { API_URL, REFRESH_MS } from './config';
import { createApi } from './api';
import { getToken, restoreSession, signOut } from './auth';
import { formatPhone } from './format';
import { useResource } from './useResource';
import Login from './pages/Login';
import Overview from './pages/Overview';
import Drivers from './pages/Drivers';
import Rides from './pages/Rides';
import Tariff from './pages/Tariff';

const PAGES = [
  { id: 'apercu', label: 'Aperçu', Component: Overview },
  { id: 'chauffeurs', label: 'Chauffeurs', Component: Drivers },
  { id: 'courses', label: 'Courses', Component: Rides },
  { id: 'tarifs', label: 'Tarifs', Component: Tariff },
];

const pageFromHash = () => {
  const id = window.location.hash.replace(/^#\/?/, '');
  return PAGES.some((p) => p.id === id) ? id : 'apercu';
};

export default function App() {
  const api = useMemo(() => createApi({ baseUrl: API_URL, getToken }), []);
  const [session, setSession] = useState({ status: 'loading' });

  // Vérifie que le numéro connecté est bien administrateur.
  const check = useCallback(async () => {
    try {
      const { user } = await api.me();
      if (user.role !== 'admin') {
        await signOut();
        setSession({ status: 'signedOut', error: 'Ce numéro n’est pas administrateur.' });
      } else {
        setSession({ status: 'ready', user });
      }
    } catch (err) {
      if (err.status === 401) {
        await signOut();
        setSession({ status: 'signedOut', error: err.message });
      } else {
        setSession({ status: 'error', error: err.message });
      }
    }
  }, [api]);

  useEffect(() => {
    restoreSession()
      .then((ok) => (ok ? check() : setSession({ status: 'signedOut' })))
      .catch(() => setSession({ status: 'signedOut' }));
  }, [check]);

  if (session.status === 'loading') return <div className="center muted">Chargement…</div>;
  if (session.status === 'error') {
    return (
      <div className="center stack">
        <div className="note note-error">{session.error}</div>
        <button type="button" className="btn" onClick={check}>
          Réessayer
        </button>
      </div>
    );
  }
  if (session.status === 'signedOut') return <Login onSignedIn={check} initialError={session.error} />;

  return (
    <Dashboard
      api={api}
      user={session.user}
      onSignOut={async () => {
        await signOut();
        setSession({ status: 'signedOut' });
      }}
    />
  );
}

function Dashboard({ api, user, onSignOut }) {
  const [page, setPage] = useState(pageFromHash);
  const pending = useResource(
    useCallback(() => api.drivers('pending').then((d) => d.length), [api]),
    { refreshMs: REFRESH_MS }
  );

  useEffect(() => {
    const onHash = () => setPage(pageFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = (id) => {
    window.location.hash = `/${id}`;
  };
  const { Component } = PAGES.find((p) => p.id === page);

  return (
    <div className="layout">
      <nav className="sidebar" aria-label="Menu principal">
        <div className="brand">
          <img src="/favicon.svg" alt="" width="32" height="32" />
          <span>Dem</span>
          <small>Admin</small>
        </div>
        <ul className="nav">
          {PAGES.map((p) => (
            <li key={p.id}>
              <a href={`#/${p.id}`} aria-current={page === p.id ? 'page' : undefined} className={page === p.id ? 'active' : ''}>
                {p.label}
                {p.id === 'chauffeurs' && pending.data > 0 && <span className="nav-badge">{pending.data}</span>}
              </a>
            </li>
          ))}
        </ul>
        <div className="sidebar-foot">
          <span>{user.name || formatPhone(user.phone)}</span>
          <button type="button" className="link" onClick={onSignOut}>
            Se déconnecter
          </button>
        </div>
      </nav>
      <main className="content">
        <Component api={api} onNavigate={navigate} onChanged={() => pending.reload()} />
      </main>
    </div>
  );
}
