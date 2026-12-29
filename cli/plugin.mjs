// Connects Claude Code. The plugin is copied to ~/.xona/plugin first: the folder this
// program runs from may be a temporary npx cache.
import { spawnSync } from 'node:child_process';
import { cpSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST = join('adapters', 'claude-code', '.claude-plugin', 'plugin.json');
const version = (dir) => { try { return JSON.parse(readFileSync(join(dir, MANIFEST), 'utf8')).version; } catch { return null; } };

const claude = (...args) => {
  const { status, error, stdout } = spawnSync('claude', args, { encoding: 'utf8', timeout: 90_000, stdio: ['ignore', 'pipe', 'pipe'] });
  return { ok: status === 0, missing: error?.code === 'ENOENT', out: stdout ?? '' };
};

const folder = (home) => join(home, 'plugin');
function copy(home) {
  rmSync(folder(home), { recursive: true, force: true });
  for (const part of ['.claude-plugin', 'adapters']) cpSync(join(root, part), join(folder(home), part), { recursive: true });
}

export const manual = (home) => [`claude plugin marketplace add "${folder(home)}"`, 'claude plugin install xona@xona'];
export const manualRemove = ['claude plugin uninstall xona@xona'];

/** Returns 'ok', 'missing' (no claude command) or 'failed'. */
export function connect(home) {
  copy(home);
  const list = claude('plugin', 'list');
  if (list.missing) return 'missing';
  if (list.out.includes('xona@xona')) return update();
  claude('plugin', 'marketplace', 'remove', 'xona'); // a leftover that points to another folder
  return claude('plugin', 'marketplace', 'add', folder(home)).ok && claude('plugin', 'install', 'xona@xona').ok ? 'ok' : 'failed';
}

export const connected = () => claude('plugin', 'list').out.includes('xona@xona');

const update = () => (claude('plugin', 'marketplace', 'update', 'xona').ok && claude('plugin', 'update', 'xona@xona').ok ? 'ok' : 'failed');

/** After a new version of Xona, brings the installed plugin to the same version. */
export function refresh(home) {
  if (version(folder(home)) === version(root)) return false;
  copy(home);
  return update() === 'ok';
}

export function disconnect() {
  const { ok } = claude('plugin', 'uninstall', 'xona@xona');
  claude('plugin', 'marketplace', 'remove', 'xona');
  return ok;
}
