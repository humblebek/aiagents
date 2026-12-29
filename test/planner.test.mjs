import assert from 'node:assert/strict';
import test from 'node:test';
import { Office } from '../server/office.mjs';
import { Planner } from '../server/planner.mjs';
import { nextRun, occurrences } from '../shared/when.mjs';

const MON = new Date(2026, 11, 28, 8, 0).getTime(); // a Monday
const weekly = { repeat: 'weekly', days: [1, 3], time: '09:30', enabled: true };

test('weekly schedules find their next day', () => {
  assert.equal(nextRun(weekly, MON), new Date(2026, 11, 28, 9, 30).getTime());
  assert.equal(nextRun(weekly, MON + 2 * 3_600_000), new Date(2026, 11, 30, 9, 30).getTime());
  assert.equal(nextRun({ ...weekly, enabled: false }, MON), null);
  assert.equal(occurrences(weekly, MON, MON + 7 * 86_400_000).length, 2);
});

function setup(launch = async () => 'ok') {
  let time = MON;
  const office = new Office({ now: () => time, loadRoster: () => [{ name: 'dev' }] });
  office.addRoom({ key: 'a', name: 'a', root: '/a' });
  const calls = [];
  const planner = new Planner({ office, now: () => time, launch: (...args) => { calls.push(args); return launch(); } });
  return { planner, calls, to: (ts) => { time = ts; planner.tick(); } };
}
const input = { agent: 'a/dev', title: 'T', task: 'Do it', time: '09:30', repeat: 'weekly', days: [1] };

test('an agent starts on time, once, in its own project', async () => {
  const { planner, calls, to } = setup();
  const { id } = planner.save(input);
  to(MON + 3_600_000);
  assert.equal(calls.length, 0);
  to(MON + 5_400_000);
  to(MON + 5_401_000);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][2].root, '/a');
  await new Promise(setImmediate);
  assert.equal(planner.items.get(id).last.status, 'done');
});

test('a one-time schedule switches off, a failure is kept', async () => {
  const { planner, to } = setup(async () => { throw new Error('no claude'); });
  const { id } = planner.save({ ...input, repeat: 'once', date: '2026-12-28' });
  to(MON + 5_400_000);
  await new Promise(setImmediate);
  const s = planner.items.get(id);
  assert.deepEqual([s.enabled, s.next, s.last.status, s.last.note], [false, null, 'error', 'no claude']);
});

test('bad input is refused', () => {
  const { planner } = setup();
  for (const bad of [{ agent: 'x' }, { time: '25:00' }, { days: [] }, { task: ' ' }, { repeat: 'once', date: '2020-01-01' }]) {
    assert.throws(() => planner.save({ ...input, ...bad }));
  }
  assert.throws(() => planner.save({ ...input, agent: 'common/Explore' }), /project/);
});

test('the calendar starts a plan at the moment its timing was set', () => {
  const { planner, to } = setup();
  const first = planner.save(input);
  assert.equal(first.since, MON);
  to(MON + 60_000);
  assert.equal(planner.save({ ...input, id: first.id, title: 'New name' }).since, MON);
  assert.equal(planner.save({ ...input, id: first.id, time: '10:00' }).since, MON + 60_000);
});

test('a scheduled run carries the name of its plan', () => {
  const { planner } = setup();
  const { id } = planner.save(input);
  const send = (type) => planner.office.apply({ v: 1, type, ts: MON, session: 's', schedule: id, room: { key: 'a', name: 'a', root: '/a', git: true }, agent: { id: 'main', type: 'dev' } });
  send('session.start'); send('turn.start'); send('turn.end');
  assert.deepEqual([planner.office.runs.at(-1).title, planner.office.runs.at(-1).schedule], ['T', id]);
});

test('a refused call shows in the last result, and nobody is asked to answer', async () => {
  let office;
  const { planner } = setup(async () => {
    const send = (type, more) => office.apply({ v: 1, type, ts: MON, session: 's', schedule: id, room: { key: 'a', name: 'a', root: '/a', git: true }, agent: { id: 'main', type: 'dev' }, ...more });
    const tool = { id: 't', kind: 'write', label: 'a.txt' };
    send('turn.start'); send('tool.start', { tool });
    assert.equal(send('needs.input', { tool: { kind: 'write', label: 'a.txt' } }), false);
    send('turn.end');
    return 'refused';
  });
  office = planner.office;
  const { id } = planner.save(input);
  planner.start(id);
  await new Promise(setImmediate);
  assert.equal(planner.items.get(id).last.errors, 1);
});
