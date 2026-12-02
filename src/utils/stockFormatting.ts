export const formatPrice = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
}).format;

export const formatShareCount = new Intl.NumberFormat('en-US').format;

const observationDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

export function formatObservationDate(date: string) {
  return observationDate.format(new Date(date));
}

export function formatReplayTime(date: string) {
  const seconds = Date.parse(date) / 1_000;
  const elapsed = Math.abs(seconds);
  const minutes = Math.floor(elapsed / 60);
  return `${seconds < 0 ? '−' : '+'}${minutes}:${String(elapsed % 60).padStart(2, '0')}`;
}
