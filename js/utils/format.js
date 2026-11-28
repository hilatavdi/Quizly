/** Formats milliseconds as a countdown: "45:09" or "1:05:09". */
export function formatCountdown(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(hours ? 2 : 1, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Formats an ISO date as e.g. "12 Jun 2026, 14:30". */
export function formatDateTime(iso) {
  return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

/** Shows only the last 4 digits of an ID number, to protect personal data. */
export function maskId(id) {
  const value = String(id);
  return `${'•'.repeat(Math.max(0, value.length - 4))}${value.slice(-4)}`;
}

/** Converts a Date to the value format of <input type="datetime-local">. */
export function toDateTimeLocalValue(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Formats a number with up to one decimal place: 80 -> "80", 83.3 -> "83.3". */
export function formatNumber(value) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
