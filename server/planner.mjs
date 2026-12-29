import { nextRun } from '../shared/when.mjs';
import { COMMON } from './office.mjs';

const refuse = (message) => { throw Object.assign(new Error(message), { code: 400 }); };

/** Keeps the schedules and starts agents when their time comes. `launch` does the actual start. */
export class Planner {
  constructor({ office, launch, schedules = [], persist = () => {}, now = Date.now }) {
    Object.assign(this, { office, launch, persist, now, onChange: () => {}, items: new Map() });
    this.running = new Set();
    office.scheduleTitle = (id) => this.items.get(id)?.title;
    for (const s of schedules) this.items.set(s.id, { ...s, next: nextRun(s, now()) });
  }

  list() { return [...this.items.values()].map((s) => ({ ...s, running: this.running.has(s.id) })); }

  #store() {
    this.persist(this.list().map(({ next, running, ...s }) => s));
    this.onChange();
  }

  save(input) {
    const agent = this.office.agents.get(input.agent);
    if (!agent || agent.kind !== 'agent' || agent.guest) refuse('Unknown agent');
    const room = this.office.rooms.get(agent.home === COMMON ? input.room : agent.home);
    if (!room?.root) refuse('Choose a project');
    const title = String(input.title ?? '').trim().slice(0, 80), task = String(input.task ?? '').trim().slice(0, 4000);
    if (!title || !task) refuse('Title and task are required');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)) refuse('Bad time');
    const repeat = input.repeat === 'once' ? 'once' : 'weekly';
    if (repeat === 'once' && !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) refuse('Bad date');
    const days = [...new Set(input.days ?? [])].filter((d) => Number.isInteger(d) && d >= 0 && d < 7).sort();
    if (repeat === 'weekly' && !days.length) refuse('Choose at least one day');
    const old = this.items.get(input.id);
    const s = {
      id: old?.id ?? Math.random().toString(36).slice(2, 10), agent: agent.id, room: room.key, title, task, time: input.time, repeat,
      date: repeat === 'once' ? input.date : null, days: repeat === 'weekly' ? days : [], enabled: input.enabled !== false, last: old?.last ?? null,
    };
    // The calendar draws nothing before `since`, so a new plan does not look as if it had already run.
    const timing = (x) => JSON.stringify([x?.time, x?.repeat, x?.date, x?.days]);
    s.since = timing(old) === timing(s) ? old.since : this.now();
    s.next = nextRun(s, this.now());
    if (s.repeat === 'once' && s.enabled && !s.next) refuse('That time has passed');
    this.items.set(s.id, s);
    this.#store();
    return s;
  }

  remove(id) { if (this.items.delete(id)) this.#store(); }

  start(id) {
    const s = this.items.get(id);
    if (!s) refuse('Unknown schedule');
    if (this.running.has(id)) return; // still busy with the previous run
    const agent = this.office.agents.get(s.agent), room = this.office.rooms.get(s.room);
    const begun = this.now();
    const finish = (status, note = '') => {
      this.running.delete(id);
      const errors = this.office.runs.findLast((r) => r.schedule === id && r.start >= begun)?.errors ?? 0;
      s.last = { ts: begun, status, errors, note: String(note).trim().replace(/^([^]{600})[^]+$/, '$1…') };
      this.#store();
    };
    if (!agent || !room) return finish('error', 'The agent or its project is no longer here');
    this.running.add(id);
    this.launch(s, agent, room).then((note) => finish('done', note), (error) => finish('error', error.message));
    this.onChange();
  }

  /** Times that passed while Xona was closed are skipped, not caught up. */
  tick() {
    const now = this.now();
    let changed = false;
    for (const s of this.items.values()) {
      if (!s.next || s.next > now) continue;
      s.next = nextRun(s, now + 1000);
      if (s.repeat === 'once') s.enabled = false;
      this.start(s.id);
      changed = true;
    }
    return changed;
  }
}
