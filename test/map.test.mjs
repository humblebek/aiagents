import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import test from 'node:test';
import { findRoom, programName, toEvent } from '../adapters/claude-code/scripts/map.mjs';

const base = { session_id: 's1', cwd: tmpdir() };

test('prompts, commands, contents and errors never reach the event', () => {
  const secret = 'S3CRET';
  const payloads = [
    { hook_event_name: 'UserPromptSubmit', prompt: secret },
    { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: `TOKEN=${secret} curl -H ${secret} x`, description: secret } },
    { hook_event_name: 'PreToolUse', tool_name: 'Write', tool_input: { file_path: '/a/b.txt', content: secret } },
    { hook_event_name: 'PreToolUse', tool_name: 'Grep', tool_input: { pattern: secret } },
    { hook_event_name: 'PreToolUse', tool_name: 'WebFetch', tool_input: { url: `https://u:${secret}@example.com/?k=${secret}` } },
    { hook_event_name: 'PreToolUse', tool_name: 'mcp__db__query', tool_input: { sql: secret } },
    { hook_event_name: 'PostToolUseFailure', tool_name: 'Bash', tool_input: { command: 'ls' }, error: secret },
    { hook_event_name: 'SubagentStop', agent_id: 'a', agent_type: 'x', last_assistant_message: secret },
  ];
  for (const p of payloads) {
    const event = toEvent({ ...base, ...p });
    assert.ok(event, p.hook_event_name);
    assert.ok(!JSON.stringify(event).includes(secret), p.hook_event_name + JSON.stringify(event));
  }
});

test('program name skips variables and strange tokens', () => {
  assert.equal(programName('A=1 /usr/bin/git push'), 'git');
  assert.equal(programName('C:\\tools\\git.exe push'), 'git');
  assert.equal(programName('"$(cat key)" x'), '');
});

test('a linked worktree shares the room of its main repository', () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'xona-')));
  mkdirSync(join(dir, 'app/.git/worktrees/beta'), { recursive: true });
  mkdirSync(join(dir, 'app/src'));
  mkdirSync(join(dir, 'app-beta'));
  writeFileSync(join(dir, 'app-beta/.git'), `gitdir: ${dir.replaceAll(sep, '/')}/app/.git/worktrees/beta\n`);
  const main = findRoom(join(dir, 'app/src'));
  assert.equal(main.name, 'app');
  assert.equal(findRoom(join(dir, 'app-beta')).key, main.key);
});
