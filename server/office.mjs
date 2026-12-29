// The office: a pure state machine. Events go in, a snapshot comes out.
export const COMMON = 'common';
const BUILT_IN = [
  { name: 'Explore', about: 'Searches a codebase and reports what it finds. Read-only.' },
  { name: 'Plan', about: 'Designs an implementation plan before code is written.' },
  { name: 'general-purpose', about: 'Handles multi-step tasks that fit no other agent.' },
];
const KEEP_RUNS = 3000;
const MIN = 60_000;
const GLIMPSE = 1500; // most reads take a few milliseconds; they stay visible at least this long

export class Office {
  constructor({ now = Date.now, loadRoster = () => [], loadCommon = () => [], runs = [], onRun = () => {} } = {}) {
    this.now = now;
    this.loadRoster = loadRoster;
    this.loadCommon = loadCommon;
    this.scheduleTitle = () => ''; // the planner knows the names of its jobs
    this.rooms = new Map();
    this.agents = new Map();
    this.instances = new Map(); // `${session}:${agentId}` -> office agent id
    this.stopped = new Map();   // same key -> time it stopped
    this.titles = new Map();    // session -> [{ type, title }] waiting for their agent to start
    this.runs = runs.slice(-KEEP_RUNS);
    this.runsVersion = 1;
    this.onRun = onRun;
    this.log = [];
    this.seq = 0;
    this.#common();
  }

  #common() { this.#room({ key: COMMON, name: COMMON }, [...this.loadCommon(), ...BUILT_IN]); }

  addRoom(room) { return this.#room(room, this.loadRoster(room.root)); }

  #room({ key, name, root = null }, roster) {
    let room = this.rooms.get(key);
    if (!room) this.rooms.set(key, room = { key, name, root, desks: 0, leads: 0 });
    for (const a of roster) {
      const id = `${key}/${a.name}`;
      if (!this.agents.has(id)) this.#agent({ id, name: a.name, color: a.color ?? null, about: a.about ?? null, model: a.model ?? null, skills: a.tools ?? [], home: key });
    }
    return room;
  }

  #agent(props) {
    const agent = {
      kind: 'agent', at: props.home, guest: false, color: null, about: null, model: null, skills: [], session: null, run: null,
      status: 'idle', since: this.now(), seen: this.now(), last: 0, error: 0, tools: new Map(), ended: new Map(), recent: null, ...props,
    };
    this.agents.set(agent.id, agent);
    agent.homeSeat = agent.seat = this.#seat(agent, agent.at);
    return agent;
  }

  /** Lowest free seat. A desk stays reserved for its owner while they visit another room. */
  #seat(agent, roomKey) {
    const taken = new Set();
    for (const a of this.agents.values()) {
      if (a === agent || a.kind !== agent.kind) continue;
      if (a.at === roomKey) taken.add(a.seat);
      if (a.home === roomKey) taken.add(a.homeSeat);
    }
    let seat = 0;
    while (taken.has(seat)) seat++;
    const room = this.rooms.get(roomKey);
    const size = agent.kind === 'lead' ? 'leads' : 'desks';
    room[size] = Math.max(room[size], seat + 1);
    return seat;
  }

  #lead(room, session, move) {
    const id = `lead/${session}`;
    const lead = this.agents.get(id) ?? this.#agent({ id, name: 'lead', kind: 'lead', home: room.key, session });
    if (move && lead.at !== room.key) { // the session moved to another project
      lead.at = lead.home = room.key;
      lead.seat = lead.homeSeat = this.#seat(lead, room.key);
    }
    return lead;
  }

  #worker(room, session, { id: agentId, type }) {
    const key = `${session}:${agentId}`;
    const known = this.agents.get(this.instances.get(key));
    if (known) return known;
    if (!type) return null; // Claude Code's internal helpers have no name
    const free = (a) => a && (!a.session || a.status === 'done');
    const own = this.agents.get(`${room.key}/${type}`);
    const shared = this.agents.get(`${COMMON}/${type}`);
    let agent = [own, shared].find(free);
    if (!agent) {
      const base = own ?? shared;
      agent = base
        // Everyone with this name is busy, so a temporary twin joins.
        ? this.#agent({ id: `${base.id}#${agentId}`, name: base.name, color: base.color, about: base.about, model: base.model, skills: base.skills, home: room.key, guest: true, twin: base.id })
        : this.#agent({ id: `${COMMON}/${type}`, name: type, home: COMMON });
    }
    agent.session = session;
    if (agent.at !== room.key) { agent.at = room.key; agent.seat = this.#seat(agent, room.key); }
    this.instances.set(key, agent.id);
    return agent;
  }

  #open(agent, room, e, title = '') {
    // The same turn reported twice (two copies of the plugin) stays one run.
    if (agent.run && this.now() - agent.run.start < 1000) return;
    this.#close(agent);
    agent.run = {
      id: `${this.now().toString(36)}-${++this.seq}`, agent: agent.twin ?? agent.id, name: agent.name, lead: agent.kind === 'lead',
      room: room.key, roomName: room.name, title: title || (e.schedule && e.agent?.id === 'main' && this.scheduleTitle(e.schedule)) || '', start: this.now(), end: null, status: 'done', errors: 0, kinds: {}, items: [],
      ...(e.schedule && { schedule: e.schedule }),
    };
  }

  #close(agent, status = 'done') {
    const { run } = agent;
    if (!run) return;
    agent.run = null;
    this.addRun({ ...run, status, end: this.now() });
  }

  addRun(run) {
    this.runs.push(run);
    if (this.runs.length > KEEP_RUNS) this.runs.shift();
    this.runsVersion++;
    this.onRun(run);
  }

  /** The lead's description and the agent's start travel separately and in any order. */
  #title(session, type, title) {
    const waiting = [...this.agents.values()].find((a) => a.run && !a.run.title && a.session === session && a.name === type && a.kind !== 'lead');
    if (waiting) { waiting.run.title = title; return; }
    const queue = this.titles.get(session) ?? [];
    queue.push({ type, title });
    this.titles.set(session, queue.slice(-20));
  }

  #takeTitle(session, type) {
    const queue = this.titles.get(session) ?? [];
    const i = queue.findIndex((t) => t.type === type);
    return i < 0 ? '' : queue.splice(i, 1)[0].title;
  }

  #release(agent) {
    this.#close(agent, 'stopped');
    for (const [key, id] of this.instances) if (id === agent.id) this.instances.delete(key);
    if (agent.guest || agent.kind === 'lead') { this.agents.delete(agent.id); return; }
    Object.assign(agent, { session: null, at: agent.home, seat: agent.homeSeat });
    agent.tools.clear();
    agent.ended.clear();
    this.#set(agent, 'idle');
  }

  #set(agent, status) {
    if (agent.status !== status) { agent.status = status; agent.since = this.now(); }
  }

  #settle(agent) {
    const running = [...agent.tools.values()];
    this.#set(agent, running.some((t) => t.waiting) ? 'waiting' : running.length ? 'working' : 'thinking');
  }

  #count(run, { kind, label }) {
    run.kinds[kind] = (run.kinds[kind] ?? 0) + 1;
    if (label && run.items.length < 16 && !run.items.some((x) => x.kind === kind && x.label === label)) run.items.push({ kind, label });
  }

  /** A call still open when the work ends was refused: Claude Code sends no event for that. */
  #refused(agent) {
    if (!agent.run || !agent.tools.size) return;
    agent.run.errors += agent.tools.size;
    agent.error = this.now();
  }

  #glimpse(agent) {
    return agent.status === 'thinking' && agent.recent?.until > this.now() ? agent.recent : null;
  }

  #note(type, room, agent, tool) {
    this.log.push({
      n: ++this.seq, ts: this.now(), type, room: room.key, name: agent.name, agent: agent.id,
      ...(tool && { kind: tool.kind, label: tool.label }),
    });
    if (this.log.length > 120) this.log.shift();
  }

  /** Returns true when the event changed the office. */
  apply(e) {
    if (e?.v !== 1 || !e.session || !e.room?.key || !e.type) return false;
    if (e.type === 'needs.input' && e.schedule) return false; // nobody can answer a scheduled run
    const key = e.agent && `${e.session}:${e.agent.id}`;
    if (key) {
      // Hooks run in parallel processes, so a tool event may land after the stop.
      if (e.type === 'agent.start') this.stopped.delete(key);
      else if (e.ts < (this.stopped.get(key) ?? 0) + 1500) return false;
      if (e.type === 'agent.stop' && !this.instances.has(key)) return false;
    }
    const main = e.agent?.id === 'main'; // the whole session runs as a named agent, so there is no lead
    if (e.type === 'session.end' && !this.agents.has(main ? this.instances.get(key) : `lead/${e.session}`)) return false;

    // Outside a repository every `cd` would look like a new project, so the session stays put.
    const current = !e.room.git && this.rooms.get(this.agents.get(main ? this.instances.get(key) : `lead/${e.session}`)?.at);
    if (e.type === 'session.start' && !current) { this.#common(); this.addRoom(e.room); } // agent files may be new
    const room = current || this.rooms.get(e.room.key) || this.addRoom(e.room);
    const lead = main ? null : this.#lead(room, e.session, !e.agent);
    const agent = e.agent ? this.#worker(room, e.session, e.agent) : lead;
    if (!agent) return false;
    agent.seen = this.now();
    if (lead) lead.seen = this.now();
    // For turn-level changes an older event must not override a newer one.
    const fresh = e.ts >= agent.last;
    if (fresh) agent.last = e.ts;

    switch (e.type) {
      case 'session.start':
        this.#note(e.type, room, agent);
        break;
      case 'session.end':
        this.#note(e.type, room, agent);
        this.titles.delete(e.session);
        for (const a of [...this.agents.values()]) if (a.session === e.session) this.#release(a);
        break;
      case 'turn.start':
        if (fresh) { agent.tools.clear(); this.#set(agent, 'thinking'); }
        this.#open(agent, room, e);
        this.#note(e.type, room, agent);
        break;
      case 'turn.end':
      case 'turn.fail':
        if (fresh) { this.#refused(agent); agent.tools.clear(); this.#set(agent, 'done'); }
        if (e.type === 'turn.fail') agent.error = this.now();
        this.#close(agent, e.type === 'turn.fail' ? 'error' : 'done');
        this.#note(e.type, room, agent);
        break;
      case 'agent.start':
        this.#set(agent, 'thinking');
        this.#open(agent, room, e, this.#takeTitle(e.session, e.agent.type));
        this.#note(e.type, room, agent);
        break;
      case 'agent.stop':
        this.stopped.set(key, e.ts);
        this.#refused(agent);
        agent.tools.clear();
        this.instances.delete(key);
        this.#close(agent);
        this.#set(agent, 'done');
        this.#note(e.type, room, agent);
        break;
      case 'tool.start':
      case 'needs.input': {
        const id = e.tool?.id ?? 'prompt';
        if (agent.ended.has(id)) { // a fast tool: its end overtook its start
          if (agent.ended.get(id) || !agent.run || e.type !== 'tool.start') return false;
          agent.ended.set(id, true);
          this.#count(agent.run, e.tool);
          agent.recent = { kind: e.tool.kind, label: e.tool.label, until: this.now() + GLIMPSE };
          this.#note(e.type, room, agent, e.tool);
          return true;
        }
        if (!fresh && ['done', 'idle'].includes(agent.status)) return false;
        const waiting = e.type === 'needs.input';
        if (e.tool?.title) this.#title(e.session, e.tool.label, e.tool.title);
        if (!agent.run) this.#open(agent, room, e); // the office opened in the middle of the work
        if (e.tool?.id && !agent.tools.has(id)) this.#count(agent.run, e.tool);
        // PermissionRequest has no tool_use_id: mark the matching running call instead.
        const match = waiting && !e.tool?.id && [...agent.tools.values()].reverse()
          .find((t) => !e.tool || (t.kind === e.tool.kind && t.label === e.tool.label));
        if (match) match.waiting = true;
        else agent.tools.set(id, { kind: e.tool?.kind ?? 'ask', label: e.tool?.label ?? '', waiting: waiting || agent.tools.get(id)?.waiting, start: agent.tools.get(id)?.start ?? this.now() });
        this.#settle(agent);
        this.#note(e.type, room, agent, e.tool);
        break;
      }
      case 'tool.end':
      case 'tool.fail': {
        const id = e.tool?.id, tool = agent.tools.get(id);
        if (tool) agent.recent = { kind: tool.kind, label: tool.label, until: tool.start + GLIMPSE };
        if (id) {
          agent.ended.set(id, Boolean(tool) || agent.ended.get(id) === true); // true: already counted
          if (agent.ended.size > 200) agent.ended.delete(agent.ended.values().next().value);
        }
        agent.tools.delete(id);
        agent.tools.delete('prompt');
        if (e.type === 'tool.fail') {
          agent.error = this.now();
          if (agent.run) agent.run.errors++;
          this.#note(e.type, room, agent, e.tool);
        }
        if (agent.status !== 'done' && agent.status !== 'idle') this.#settle(agent);
        break;
      }
      default:
        return false;
    }
    return true;
  }

  /** Time-based changes: finished agents go home, silent ones are not shown as busy forever. */
  tick() {
    const now = this.now();
    let changed = false;
    for (const a of [...this.agents.values()]) {
      const quiet = now - a.seen;
      if (a.recent && a.recent.until <= now) { a.recent = null; changed = true; }
      if (a.status === 'done' && now - a.since > 6000) {
        a.kind === 'lead' ? this.#set(a, 'idle') : this.#release(a);
        changed = true;
      } else if (a.kind === 'lead' && a.status === 'thinking' && quiet > 5 * MIN) {
        this.#close(a, 'stopped');
        this.#set(a, 'idle'); // older Claude Code versions do not report interrupted turns
        changed = true;
      } else if (a.session && quiet > (a.tools.size ? 60 : 20) * MIN) {
        this.#release(a);
        changed = true;
      }
    }
    for (const [key, ts] of this.stopped) if (now - ts > 5 * MIN) this.stopped.delete(key);
    return changed;
  }

  snapshot() {
    return {
      now: this.now(),
      rooms: [...this.rooms.values()].map(({ key, name, desks, leads }) => ({ key, name, desks, leads })),
      agents: [...this.agents.values()].map((a) => {
        const tool = [...a.tools.values()].findLast((t) => t.waiting) ?? [...a.tools.values()].at(-1) ?? this.#glimpse(a);
        return {
          id: a.id, base: a.twin ?? a.id, name: a.name, kind: a.kind, about: a.about, model: a.model, skills: a.skills, color: a.color, home: a.home, at: a.at, seat: a.seat, guest: a.guest,
          lead: a.session && a.kind !== 'lead' ? `lead/${a.session}` : null,
          status: this.#glimpse(a) ? 'working' : a.status, since: a.since, error: a.error, tool: tool ? { kind: tool.kind, label: tool.label } : null,
          run: a.run && { title: a.run.title, start: a.run.start, schedule: Boolean(a.run.schedule) },
        };
      }),
      runsVersion: this.runsVersion,
      log: this.log.slice(-60),
    };
  }
}
