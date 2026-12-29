import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Minimal frontmatter reader: one-line values and indented blocks are enough for agent files. */
function field(head, name) {
  const m = head.match(new RegExp(`^${name}:[ \\t]*(.*)((?:\\r?\\n[ \\t]+.*)*)`, 'm'));
  if (!m) return null;
  const value = /^[>|][+-]?$/.test(m[1].trim()) || !m[1].trim() ? m[2] : m[1];
  return value.replace(/\s+/g, ' ').trim().replace(/^(['"])(.*)\1$/, '$2') || null;
}

/** Agent files often continue with long usage examples; the first sentences are the useful part. */
function brief(text) {
  if (!text) return null;
  const main = text.split(/\\n|<example>|Examples?:/i)[0].trim();
  return main.length <= 240 ? main : `${main.slice(0, 240).replace(/\s+\S*$/, '')}…`;
}

export const readRoster = (root) => readAgents(join(root, '.claude', 'agents'));

export function readAgents(dir) {
  let files;
  try { files = readdirSync(dir, { recursive: true }); } catch { return []; }
  const roster = [];
  for (const file of files.filter((f) => f.endsWith('.md')).sort()) {
    let head;
    try { head = readFileSync(join(dir, file), 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1]; } catch { continue; }
    const name = head && field(head, 'name');
    if (!name || roster.some((a) => a.name === name)) continue;
    roster.push({
      name: name.slice(0, 60),
      color: field(head, 'color'),
      model: field(head, 'model'),
      about: brief(field(head, 'description')),
      tools: (field(head, 'tools') ?? '').replace(/[[\]"']/g, '').split(',').map((t) => t.trim()).filter(Boolean).slice(0, 24),
    });
  }
  return roster;
}
