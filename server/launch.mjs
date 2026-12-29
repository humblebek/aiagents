import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const plugin = join(dirname(fileURLToPath(import.meta.url)), '..', 'adapters', 'claude-code');
const LIMIT = 45 * 60_000;

/**
 * Runs one task as the given agent, inside its project. No permission flags are passed,
 * so the user's own settings decide: what runs without asking there also runs here,
 * and what would ask is refused, because nobody is there to answer.
 */
export const launcher = (port) => (schedule, agent, room) => new Promise((ok, fail) => {
  const child = spawn('claude', ['-p', '--agent', agent.name, '--plugin-dir', plugin, '--', schedule.task], {
    cwd: room.root, stdio: ['ignore', 'pipe', 'pipe'], timeout: LIMIT,
    env: { ...process.env, XONA_URL: `http://127.0.0.1:${port}`, XONA_SCHEDULE: schedule.id },
  });
  let out = '', err = '';
  child.stdout.on('data', (d) => { out = (out + d).slice(0, 2000); });
  child.stderr.on('data', (d) => { err = (err + d).slice(-2000); });
  child.on('error', (e) => fail(e.code === 'ENOENT' ? new Error('The claude command was not found') : e));
  child.on('close', (code) => (code === 0 ? ok(out) : fail(new Error(err || out || `Exit code ${code}`))));
});
