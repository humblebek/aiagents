import { existsSync, readFileSync, statSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, isAbsolute, join, relative, sep } from 'node:path';
import { findRoom } from '../adapters/claude-code/scripts/map.mjs';
import { readAgents, readRoster } from '../server/roster.mjs';

const home = homedir();
const custom = process.env.CLAUDE_CONFIG_DIR;
export const claudeDir = custom ?? join(home, '.claude');
export const sharedAgents = () => readAgents(join(claudeDir, 'agents'));

/** Hidden, system and temporary folders are never somebody's project. */
export function looksLikeProject(root) {
  const path = relative(home, root);
  const parts = path.split(sep);
  if (!path) return false;
  if (parts[0] === '..' || isAbsolute(path)) return ![tmpdir(), '/tmp', '/private/tmp', '/private/var'].some((d) => root.startsWith(d + sep));
  return !['Library', 'AppData'].includes(parts[0]) && !parts.some((p) => p.startsWith('.'));
}

/** Git repositories Claude Code has been used in, those with agents first, then the most recent. Only the paths are read. */
export function discover({ file = join(custom ?? home, '.claude.json'), sessions = join(claudeDir, 'projects'), accept = looksLikeProject } = {}) {
  let paths = [];
  try { paths = Object.keys(JSON.parse(readFileSync(file, 'utf8')).projects ?? {}); } catch { /* not used yet, or the format changed */ }
  const rooms = new Map();
  for (const path of paths) {
    if (!existsSync(path)) continue;
    const room = findRoom(path);
    if (!room.git || !accept(room.root)) continue;
    let used = 0;
    try { used = statSync(join(sessions, path.replace(/[^a-zA-Z0-9]/g, '-'))).mtimeMs; } catch { /* no saved sessions */ }
    const known = rooms.get(room.root);
    if (known) known.used = Math.max(known.used, used);
    else rooms.set(room.root, { root: room.root, name: basename(room.root), agents: readRoster(room.root).length, used });
  }
  return [...rooms.values()].sort((a, b) => Boolean(b.agents) - Boolean(a.agents) || b.used - a.used);
}
