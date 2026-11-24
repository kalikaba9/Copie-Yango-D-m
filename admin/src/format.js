// "77 123 45 67" -> "+221771234567". Renvoie null si invalide.
export function normalizePhone(input) {
  let phone = String(input || '').replace(/[\s.\-()]/g, '');
  if (phone.startsWith('00')) phone = `+${phone.slice(2)}`;
  if (/^\d{9}$/.test(phone)) phone = `+221${phone}`;
  return /^\+\d{8,15}$/.test(phone) ? phone : null;
}

// "+221771234567" -> "+221 77 123 45 67"
export function formatPhone(phone) {
  const m = /^\+221(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(phone || '');
  return m ? `+221 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : phone || '';
}

export function formatFcfa(amount) {
  if (amount == null) return '—';
  return `${String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} F`;
}

export function formatDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export const RIDE_STATUS = {
  requested: { label: 'Recherche', tone: 'info' },
  accepted: { label: 'Chauffeur en route', tone: 'info' },
  arrived: { label: 'Chauffeur arrivé', tone: 'info' },
  in_progress: { label: 'En course', tone: 'info' },
  completed: { label: 'Terminée', tone: 'ok' },
  cancelled: { label: 'Annulée', tone: 'muted' },
  no_driver: { label: 'Aucun chauffeur', tone: 'warn' },
};

export const DRIVER_STATUS = {
  pending: { label: 'En attente', tone: 'warn' },
  approved: { label: 'Validé', tone: 'ok' },
  suspended: { label: 'Suspendu', tone: 'danger' },
};

export const PAYMENT_LABELS = { cash: 'Espèces', wave: 'Wave', orange_money: 'Orange Money' };

export const CANCELLED_BY = { passenger: 'par le passager', driver: 'par le chauffeur', system: 'automatiquement' };
