// Schedule arithmetic, shared by the server (when to run) and the page (what to draw).
// A schedule is { time: 'HH:MM', repeat: 'once' | 'weekly', date: 'YYYY-MM-DD', days: [0..6], enabled }.
// Days follow Date#getDay: 0 is Sunday. All times are local.

function at(day, time) {
  const [h, m] = time.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m).getTime();
}

/** Start times inside [from, to), oldest first. */
export function occurrences(s, from, to) {
  if (s.repeat === 'once') {
    const [y, m, d] = s.date.split('-').map(Number);
    const ts = at(new Date(y, m - 1, d), s.time);
    return ts >= from && ts < to ? [ts] : [];
  }
  const out = [];
  const day = new Date(from);
  day.setHours(0, 0, 0, 0);
  for (; day.getTime() < to; day.setDate(day.getDate() + 1)) {
    if (!s.days.includes(day.getDay())) continue;
    const ts = at(day, s.time);
    if (ts >= from && ts < to) out.push(ts);
  }
  return out;
}

export function nextRun(s, from) {
  if (!s.enabled) return null;
  const horizon = s.repeat === 'once' ? Infinity : from + 9 * 86_400_000;
  return occurrences(s, from, horizon)[0] ?? null;
}
