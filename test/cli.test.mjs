import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { discover, looksLikeProject } from '../cli/projects.mjs';
import { readAnswer } from '../cli/setup.mjs';

test('projects are found from the folders Claude Code was used in', () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'xona-')));
  for (const p of ['plain/.git', 'team/.git', 'team/.claude/agents', 'team/src', 'notes']) mkdirSync(join(dir, p), { recursive: true });
  writeFileSync(join(dir, 'team/.claude/agents/dev.md'), '---\nname: dev\n---\n');
  const file = join(dir, 'claude.json');
  writeFileSync(file, JSON.stringify({ projects: Object.fromEntries(['plain', 'team', 'team/src', 'notes', 'gone'].map((p) => [join(dir, p), {}])) }));
  assert.deepEqual(discover({ file, sessions: dir, accept: () => true }).map((p) => [p.name, p.agents]), [['team', 1], ['plain', 0]]);
  assert.deepEqual(discover({ file: join(dir, 'none.json') }), []);
});

test('hidden, system and temporary folders are not offered', () => {
  const home = homedir();
  assert.deepEqual([join(home, 'code/shop'), '/srv/shop', home, join(home, '.claude/x'), join(home, 'Library/x'), join(tmpdir(), 'x')].map(looksLikeProject), [true, true, false, false, false, false]);
});

test('answers at the project list', () => {
  assert.deepEqual(readAnswer('', 3), { done: true });
  assert.deepEqual(readAnswer('1, 3 3', 3), { only: [0, 2] });
  assert.deepEqual(readAnswer('0', 3), { only: [] });
  assert.deepEqual(readAnswer('4', 3), { wrong: true });
  assert.deepEqual(readAnswer("'/a b/c' ", 3), { path: '/a b/c' });
  assert.deepEqual(readAnswer('~/code', 3), { path: join(homedir(), 'code') });
});

test('the plugin has the version of the package, so updates reach it', () => {
  const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8')).version;
  assert.equal(read('../adapters/claude-code/.claude-plugin/plugin.json'), read('../package.json'));
});
