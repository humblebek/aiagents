import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Small JSON files in one folder. Without a folder (demo) nothing is kept. */
export function createStore(dir) {
  const guard = (action) => {
    if (!dir) return;
    try { mkdirSync(dir, { recursive: true, mode: 0o700 }); action(); } catch (error) { console.error(`Could not save: ${error.message}`); }
  };
  const text = (name) => { try { return dir ? readFileSync(join(dir, name), 'utf8') : ''; } catch { return ''; } };
  return {
    read(name) { try { return JSON.parse(text(name) || '[]'); } catch { return []; } },
    readLines(name) {
      return text(name).split('\n').flatMap((line) => { try { return line ? [JSON.parse(line)] : []; } catch { return []; } });
    },
    write(name, value) { guard(() => writeFileSync(join(dir, name), JSON.stringify(value, null, 2))); },
    append(name, value) { guard(() => appendFileSync(join(dir, name), `${JSON.stringify(value)}\n`)); },
  };
}
