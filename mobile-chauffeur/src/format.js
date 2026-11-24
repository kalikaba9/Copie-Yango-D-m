// "77 123 45 67" -> "+221771234567". Renvoie null si le numéro est invalide.
export function normalizePhone(input) {
  const raw = String(input || '').replace(/[\s.\-()]/g, '');
  let phone = raw;
  if (phone.startsWith('00')) phone = `+${phone.slice(2)}`;
  if (/^\d{9}$/.test(phone)) phone = `+221${phone}`;
  return /^\+\d{8,15}$/.test(phone) ? phone : null;
}

// 2500 -> "2 500 F"
export function formatFcfa(amount) {
  const n = Math.round(Number(amount) || 0);
  return `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} F`;
}

// 1.234 -> "1,2 km" ; 0.4 -> "400 m"
export function formatDistance(km) {
  if (km == null) return '';
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  return `${(Math.round(km * 10) / 10).toString().replace('.', ',')} km`;
}

export const PAYMENT_LABELS = { cash: 'Espèces', wave: 'Wave', orange_money: 'Orange Money' };

export function formatTime(iso) {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
