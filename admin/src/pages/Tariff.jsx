import { useCallback, useMemo, useState } from 'react';
import { formatDateTime, formatFcfa } from '../format';
import { simulatePrice } from '../pricing';
import { useResource } from '../useResource';
import { ErrorNote, PageHeader } from '../ui';

// Champs du formulaire. commissionRate est saisi en % et envoyé entre 0 et 1.
const FIELDS = [
  { key: 'baseFare', label: 'Prise en charge', unit: 'F', step: 50, help: 'Montant fixe au départ de chaque course.' },
  { key: 'perKm', label: 'Prix par kilomètre', unit: 'F/km', step: 10 },
  { key: 'perMinute', label: 'Prix par minute', unit: 'F/min', step: 5, help: 'Compte le temps estimé dans les embouteillages.' },
  { key: 'minimumFare', label: 'Prix minimum', unit: 'F', step: 100 },
  { key: 'rounding', label: 'Arrondi', unit: 'F', step: 50, help: 'Le prix est arrondi au multiple supérieur.' },
  { key: 'commissionRate', label: 'Commission Dem', unit: '%', step: 1, percent: true },
  { key: 'avgSpeedKmh', label: 'Vitesse moyenne en ville', unit: 'km/h', step: 1, advanced: true },
  { key: 'roadFactor', label: 'Facteur route', unit: '×', step: 0.05, advanced: true, help: 'Distance par la route ≈ distance à vol d’oiseau × ce facteur.' },
];

const EXAMPLES = [2, 5, 8, 15, 45];

const toForm = (t) =>
  Object.fromEntries(FIELDS.map((f) => [f.key, String(f.percent ? Math.round(t[f.key] * 1000) / 10 : t[f.key])]));

function fromForm(form) {
  const out = {};
  for (const f of FIELDS) {
    const n = Number(String(form[f.key]).replace(',', '.'));
    if (!Number.isFinite(n) || n < 0) return { error: `${f.label} : nombre positif attendu.` };
    out[f.key] = f.percent ? n / 100 : n;
  }
  if (out.commissionRate > 1) return { error: 'La commission ne peut pas dépasser 100 %.' };
  if (!out.rounding || !out.avgSpeedKmh || !out.roadFactor) return { error: 'Arrondi, vitesse et facteur route doivent être supérieurs à 0.' };
  return { value: out };
}

export default function Tariff({ api }) {
  const tariff = useResource(useCallback(() => api.tariff(), [api]));
  // edits = valeurs modifiées par l'admin ; null = le formulaire montre le tarif enregistré.
  const [edits, setEdits] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [km, setKm] = useState('8');

  const stored = useMemo(() => (tariff.data ? toForm(tariff.data) : null), [tariff.data]);
  const form = edits || stored;
  const parsed = useMemo(() => (form ? fromForm(form) : null), [form]);
  const draft = parsed && parsed.value;
  const dirty = Boolean(edits && stored && JSON.stringify(edits) !== JSON.stringify(stored));
  const simKm = Number(String(km).replace(',', '.'));
  const setForm = setEdits;

  async function save(e) {
    e.preventDefault();
    if (!draft) return;
    setSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      await api.updateTariff(draft);
      await tariff.reload();
      setEdits(null);
      setSaved(true);
    } catch (err) {
      setSaveError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Tarifs"
        subtitle={tariff.data ? `Dernière modification : ${formatDateTime(tariff.data.updatedAt)}` : undefined}
      />
      <ErrorNote error={tariff.error} onRetry={tariff.reload} />

      {form && (
        <div className="tariff-grid">
          <form className="panel stack" onSubmit={save}>
            <h2>Grille tarifaire</h2>
            <p className="muted small">
              Prix = prise en charge + prix/km × distance + prix/min × durée, arrondi, jamais sous le minimum.
              Les nouveaux prix s’appliquent aux courses commandées après l’enregistrement.
            </p>
            <div className="fields">
              {FIELDS.map((f) => (
                <label key={f.key} className={`field${f.advanced ? ' field-advanced' : ''}`}>
                  <span>{f.label}</span>
                  <div className="input-unit">
                    <input
                      type="number"
                      min="0"
                      step={f.step}
                      value={form[f.key]}
                      onChange={(e) => {
                        setSaved(false);
                        setForm({ ...form, [f.key]: e.target.value });
                      }}
                    />
                    <span>{f.unit}</span>
                  </div>
                  {f.help && <small>{f.help}</small>}
                </label>
              ))}
            </div>
            {parsed.error && <div className="note note-error">{parsed.error}</div>}
            <ErrorNote error={saveError} />
            {saved && !edits && <div className="note note-ok">Tarifs enregistrés.</div>}
            <div className="row">
              <button className="btn btn-primary" disabled={!dirty || !draft || saving}>
                {saving ? 'Enregistrement…' : 'Enregistrer'}
              </button>
              <button type="button" className="btn" disabled={!dirty || saving} onClick={() => setEdits(null)}>
                Annuler les changements
              </button>
            </div>
          </form>

          <aside className="panel stack">
            <h2>Simulateur</h2>
            <p className="muted small">Calculé avec les valeurs du formulaire, avant enregistrement.</p>
            <label className="field">
              <span>Distance par la route</span>
              <div className="input-unit">
                <input type="number" min="0" step="0.5" value={km} onChange={(e) => setKm(e.target.value)} />
                <span>km</span>
              </div>
            </label>
            {draft && Number.isFinite(simKm) && simKm >= 0 && <SimResult result={simulatePrice(simKm, draft)} />}

            <table className="compact">
              <caption className="muted small">Exemples</caption>
              <thead>
                <tr>
                  <th>Distance</th>
                  <th className="right">Prix</th>
                  <th className="right">Chauffeur</th>
                </tr>
              </thead>
              <tbody>
                {draft &&
                  EXAMPLES.map((d) => {
                    const r = simulatePrice(d, draft);
                    return (
                      <tr key={d}>
                        <td>
                          {d} km <span className="muted">· {r.durationMin} min</span>
                        </td>
                        <td className="right">{formatFcfa(r.price)}</td>
                        <td className="right">{formatFcfa(r.driverNet)}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </aside>
        </div>
      )}
    </>
  );
}

function SimResult({ result }) {
  return (
    <div className="sim">
      <div>
        <span className="kpi-label">Prix passager</span>
        <span className="sim-price">{formatFcfa(result.price)}</span>
      </div>
      <div className="sim-split">
        <span>
          Chauffeur <strong>{formatFcfa(result.driverNet)}</strong>
        </span>
        <span>
          Dem <strong>{formatFcfa(result.commission)}</strong>
        </span>
        <span>≈ {result.durationMin} min</span>
      </div>
    </div>
  );
}
