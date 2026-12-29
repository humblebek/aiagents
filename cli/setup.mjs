import { existsSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { findRoom } from '../adapters/claude-code/scripts/map.mjs';
import { readRoster } from '../server/roster.mjs';
import { connect, manual } from './plugin.mjs';
import { discover } from './projects.mjs';
import { t } from './text.mjs';

const paint = (code) => (s) => (process.stdout.isTTY && !process.env.NO_COLOR ? `\x1b[${code}m${s}\x1b[0m` : s);
export const bold = paint(1), dim = paint(2), green = paint(32), red = paint(31);
const short = (path) => (path.startsWith(homedir()) ? `~${path.slice(homedir().length)}` : path);

/** What a line typed at the project list means. */
export function readAnswer(line, count) {
  const text = line.trim();
  if (!text) return { done: true };
  if (/^[\d\s,]+$/.test(text)) {
    const numbers = [...new Set(text.split(/[\s,]+/).filter(Boolean).map(Number))];
    if (numbers.length === 1 && numbers[0] === 0) return { only: [] };
    return numbers.every((n) => n >= 1 && n <= count) ? { only: numbers.map((n) => n - 1) } : { wrong: true };
  }
  // Terminals quote or escape a folder that is dragged into them.
  return { path: text.replace(/^(['"])(.*)\1$/, '$2').replace(/\\(.)/g, process.platform === 'win32' ? '\\$1' : '$1').replace(/^~(?=$|[\\/])(.*)/, (_, rest) => join(homedir(), rest)) };
}

async function choose(ask, list) {
  for (;;) {
    console.log(`\n${list.length ? t.found : t.none}\n`);
    const width = Math.max(0, ...list.map((p) => p.name.length));
    list.forEach((p, i) => console.log(` ${p.on ? green('●') : dim('○')} ${String(i + 1).padStart(2)}  ${bold(p.name.padEnd(width))}  ${(p.agents ? t.agents(p.agents) : '').padEnd(10)}  ${dim(short(p.root))}`));
    console.log(`${list.length ? '\n' : ''}${dim(list.length ? t.pick : t.pickNone)}`);
    const answer = readAnswer(await ask('> '), list.length);
    if (answer.done) return list.filter((p) => p.on);
    if (answer.only) return answer.only.map((i) => list[i]);
    if (answer.wrong) { console.log(red(t.noNumber)); continue; }
    const path = resolve(answer.path);
    if (!existsSync(path) || !statSync(path).isDirectory()) { console.log(red(t.noFolder(answer.path))); continue; }
    const { root } = findRoom(path), known = list.find((p) => p.root === root);
    if (known) known.on = true;
    else list.push({ root, name: basename(root), agents: readRoster(root).length, on: true });
  }
}

/** Asks what to show and connects Claude Code. `known` are the projects of an earlier setup. */
export async function setup({ home, store, yes, projects }) {
  const known = store.read('rooms.json').filter((p) => existsSync(p));
  const found = discover();
  const list = [...known.filter((root) => !found.some((p) => p.root === root)).map((root) => ({ root, name: basename(root), agents: readRoster(root).length })), ...found];
  const some = list.some((p) => p.agents);
  list.forEach((p, i) => { p.on = known.length ? known.includes(p.root) : some ? p.agents > 0 : i < 5; });

  console.log(`\n${bold(t.hello)}`);
  const rl = yes ? null : createInterface({ input: process.stdin, output: process.stdout });
  let over = false;
  rl?.on('close', () => { if (!over) process.exit(130); }); // Ctrl+C or Ctrl+D: nothing has been changed yet
  const ask = async (q) => (yes ? '' : rl.question(q));

  // Projects given on the command line are the answer to the first question.
  const roots = projects.length ? [...new Set([...known, ...projects.map((p) => findRoom(resolve(p)).root)])] : (await choose(ask, list)).map((p) => p.root);
  if (roots.length) console.log(green(`✓ ${t.added(roots.map((r) => basename(r)).join(', '))}`));
  const agreed = !/^\s*(n|no|y[o‘’'`]+q)\s*$/i.test(await ask(`\n${t.ask}`));
  over = true;
  rl?.close();

  store.write('rooms.json', roots);
  let connected = false;
  if (agreed) {
    console.log(dim(t.connecting));
    const result = connect(home);
    connected = result === 'ok';
    if (connected) console.log(green(`✓ ${t.connected}`));
    else if (result === 'missing') console.log(red(t.noClaude));
    else console.log([red(t.failed), '', ...manual(home).map((c) => `  ${c}`), ''].join('\n'));
  } else console.log(dim(t.later));
  store.write('setup.json', { connected });
}
