// Hook entry point. Must never disturb Claude Code: no output, always exit 0.
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { toEvent } from './map.mjs';

/** Xona writes the port it is open on; it moves when 4777 is taken by another program. */
function address() {
  if (process.env.XONA_URL) return process.env.XONA_URL;
  let port = 4777;
  try { port = Number(readFileSync(join(process.env.XONA_HOME ?? join(homedir(), '.xona'), 'port'), 'utf8')) || port; } catch { /* never opened */ }
  return `http://127.0.0.1:${port}`;
}

const ts = Date.now();
try {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  const event = toEvent(JSON.parse(raw), ts, process.env.XONA_SCHEDULE);
  if (event) {
    await fetch(`${address()}/v1/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(1000),
    });
  }
} catch {
  // The office is closed or the payload is unknown. Nothing to do.
}
process.exitCode = 0;
