import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMON, Office } from '../server/office.mjs';

const A = { key: 'a', name: 'a', root: '/a', git: true };
const B = { key: 'b', name: 'b', root: '/b', git: true };

function setup() {
  let time = 1_000_000;
  const office = new Office({ now: () => time, loadRoster: (root) => (root === '/a' ? [{ name: 'dev' }, { name: 'qa' }] : []) });
  const send = (type, { session = 's', room = A, agent = null, tool, ts } = {}) => office.apply({ v: 1, type, session, room, agent, tool, ts: ts ?? (time += 10) });
  const get = (id) => office.snapshot().agents.find((x) => x.id === id);
  return { office, send, get, wait: (ms) => { time += ms; office.tick(); }, time: () => time };
}

test('a project agent works at its own desk, then rests', () => {
  const { send, get, wait } = setup();
  send('agent.start', { agent: { id: '1', type: 'dev' } });
  send('tool.start', { agent: { id: '1', type: 'dev' }, tool: { id: 't', kind: 'run', label: 'npm' } });
  assert.deepEqual([get('a/dev').status, get('a/dev').tool.label, get('a/dev').lead], ['working', 'npm', 'lead/s']);
  send('agent.stop', { agent: { id: '1', type: 'dev' } });
  assert.equal(get('a/dev').status, 'done');
  wait(7000);
  assert.equal(get('a/dev').status, 'idle');
});

test('a shared agent visits the project and goes home', () => {
  const { send, get, wait } = setup();
  send('agent.start', { room: B, agent: { id: '1', type: 'Explore' } });
  assert.equal(get('common/Explore').at, 'b');
  send('agent.stop', { room: B, agent: { id: '1', type: 'Explore' } });
  wait(7000);
  assert.equal(get('common/Explore').at, COMMON);
});

test('a busy agent gets a temporary twin at a free desk', () => {
  const { send, get, wait } = setup();
  send('agent.start', { agent: { id: '1', type: 'dev' } });
  send('agent.start', { agent: { id: '2', type: 'dev' } });
  assert.equal(get('a/dev#2').seat, 2);
  send('agent.stop', { agent: { id: '2', type: 'dev' } });
  wait(7000);
  assert.equal(get('a/dev#2'), undefined);
});

test('late and reordered events do not revive or freeze an agent', () => {
  const { send, get, wait } = setup();
  const agent = { id: '1', type: 'dev' };
  send('agent.start', { agent });
  send('tool.end', { agent, tool: { id: 't', kind: 'read' } });
  send('tool.start', { agent, tool: { id: 't', kind: 'read' } });
  wait(2000);
  assert.equal(get('a/dev').status, 'thinking');
  send('agent.stop', { agent });
  assert.equal(send('tool.start', { agent, tool: { id: 'u', kind: 'read' } }), false);
  assert.equal(get('a/dev').status, 'done');
});

test('permission request waits until the call finishes', () => {
  const { send, get, wait } = setup();
  const tool = { id: 't', kind: 'run', label: 'npm' };
  send('tool.start', { tool });
  send('needs.input', { tool: { kind: 'run', label: 'npm' } });
  assert.equal(get('lead/s').status, 'waiting');
  send('tool.end', { tool });
  wait(2000);
  assert.equal(get('lead/s').status, 'thinking');
});

test('session end clears the lead and sends helpers home', () => {
  const { send, get } = setup();
  send('session.start');
  send('agent.start', { agent: { id: '1', type: 'dev' } });
  send('session.end');
  assert.equal(get('lead/s'), undefined);
  assert.equal(get('a/dev').status, 'idle');
});

test('outside a repository a cd does not open a new room', () => {
  const { office, send } = setup();
  send('session.start', { room: { key: 'x', name: 'x', root: '/x', git: false } });
  send('turn.start', { room: { key: 'y', name: 'y', root: '/x/y', git: false } });
  assert.deepEqual(office.snapshot().rooms.map((r) => r.key), [COMMON, 'x']);
});

test('a finished helper leaves a run with its title and what it touched', () => {
  const { office, send } = setup();
  const agent = { id: '1', type: 'dev' };
  send('tool.start', { tool: { id: 'd', kind: 'delegate', label: 'dev', title: 'Fix totals' } });
  send('agent.start', { agent });
  send('tool.start', { agent, tool: { id: 't', kind: 'write', label: 'a.php' } });
  send('tool.fail', { agent, tool: { id: 't', kind: 'write', label: 'a.php' } });
  send('agent.stop', { agent });
  const run = office.runs.at(-1);
  assert.deepEqual([run.agent, run.title, run.status, run.errors, run.kinds, run.items], ['a/dev', 'Fix totals', 'done', 1, { write: 1 }, [{ kind: 'write', label: 'a.php' }]]);
});

test('a title that arrives after the agent started still reaches the run', () => {
  const { send, get } = setup();
  send('agent.start', { agent: { id: '1', type: 'dev' } });
  send('tool.start', { tool: { id: 'd', kind: 'delegate', label: 'dev', title: 'Late' } });
  assert.equal(get('a/dev').run.title, 'Late');
});

test('a session started as a named agent has no lead', () => {
  const { office, send, get, wait } = setup();
  const agent = { id: 'main', type: 'qa' };
  send('session.start', { agent });
  send('turn.start', { agent });
  assert.equal(get('a/qa').status, 'thinking');
  assert.equal(get('lead/s'), undefined);
  send('turn.end', { agent });
  assert.equal(office.runs.at(-1).agent, 'a/qa');
  wait(7000);
  assert.equal(get('a/qa').status, 'idle');
});

test('a tool that lasts a few milliseconds is still seen, and counted once in any order', () => {
  const { send, get, wait, office } = setup();
  const agent = { id: '1', type: 'dev' }, tool = (id, label) => ({ agent, tool: { id, kind: 'read', label } });
  send('agent.start', { agent });
  send('tool.start', tool('t1', 'a.js'));
  send('tool.end', tool('t1', 'a.js'));
  assert.deepEqual([get('a/dev').status, get('a/dev').tool.label], ['working', 'a.js']);
  wait(2000);
  assert.deepEqual([get('a/dev').status, get('a/dev').tool], ['thinking', null]);
  send('tool.end', tool('t2', 'b.js')); // the end overtakes the start
  send('tool.start', tool('t2', 'b.js'));
  send('tool.start', tool('t2', 'b.js'));
  assert.equal(get('a/dev').tool.label, 'b.js');
  send('agent.stop', { agent });
  assert.equal(get('a/dev').status, 'done');
  assert.deepEqual(office.runs.at(-1).kinds, { read: 2 });
});

test('an agent file added while the office is open is found at the next session', () => {
  const files = ['dev'];
  const office = new Office({ loadRoster: () => files.map((name) => ({ name })) });
  office.addRoom(A);
  files.push('new');
  office.apply({ v: 1, type: 'session.start', ts: Date.now(), session: 's', room: A, agent: null });
  assert.ok(office.agents.has('a/new'));
});

test('a refused call counts as an error of the run', () => {
  const { send, office } = setup();
  send('turn.start');
  send('tool.start', { tool: { id: 't', kind: 'write', label: 'a.txt' } });
  send('turn.end');
  assert.equal(office.runs.at(-1).errors, 1);
});
