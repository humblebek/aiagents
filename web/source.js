// Where the page gets its data. The static demo site replaces this file with site/source.js.
export function connect({ onState, onLost }) {
  const stream = new EventSource('./v1/stream');
  stream.addEventListener('office', (e) => onState(JSON.parse(e.data)));
  stream.onerror = onLost;
}

export const getRuns = () => fetch('./v1/runs').then((r) => r.json());

/** Resolves when the change is accepted, rejects with a message when it is not. */
export async function changeSchedule(method, path, body) {
  const res = await fetch(`./v1/schedules${path}`, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body && JSON.stringify(body) });
  if (!res.ok) throw new Error(await res.text());
}
