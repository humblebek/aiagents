// Fictional projects that go through exactly the same event pipeline as real ones.
const A = (name, about, tools = [], model = 'inherit') => ({ name, about, tools, model });
const DEV = ['Read', 'Edit', 'Write', 'Bash', 'Grep'];
const PROJECTS = [
  { name: 'karvon', team: [
    A('architect', 'Keeps the delivery platform simple: module borders, queues and data flow.', ['Read', 'Grep', 'Write'], 'opus'),
    A('backend', 'Builds order, courier and tariff services.', DEV), A('frontend', 'Builds the dispatcher screens.', DEV),
    A('qa-tester', 'Walks through delivery scenarios and writes down what breaks.', ['Read', 'Bash'], 'sonnet'),
    A('devops', 'Looks after builds, releases and monitoring.', ['Bash', 'Read']), A('db-designer', 'Designs tables, indexes and migrations.', DEV),
    A('security', 'Checks access rules and dependencies.', ['Read', 'Grep'], 'opus')] },
  { name: 'choyxona', team: [
    A('bot-builder', 'Writes the booking bot and its dialogs.', DEV), A('ui-designer', 'Draws menu and booking screens.', ['Read', 'Write']),
    A('copywriter', 'Writes short, warm texts for guests.', ['Read', 'Write'], 'haiku'), A('qa-tester', 'Tests bookings from start to finish.', ['Read', 'Bash'], 'sonnet')] },
  { name: 'bozor', team: [
    A('product-manager', 'Turns seller requests into clear tasks.', ['Read', 'Write']), A('laravel-engineer', 'Builds the marketplace API.', DEV),
    A('vue-engineer', 'Builds the storefront.', DEV), A('test-writer', 'Covers checkout and refunds with tests.', DEV, 'sonnet'),
    A('seo', 'Keeps product pages easy to find.', ['Read', 'WebFetch'], 'haiku'), A('payments', 'Owns payment and payout logic.', DEV, 'opus'),
    A('analyst', 'Answers questions about sales with numbers.', ['Read', 'Bash']), A('reviewer', 'Reads every change before it is merged.', ['Read', 'Grep'], 'opus'),
    A('support-bot', 'Drafts answers to common buyer questions.', ['Read'], 'haiku')] },
  { name: 'daftar', team: [
    A('ios-engineer', 'Builds the notes app for iPhone.', DEV), A('sync-engineer', 'Makes notes meet each other on every device.', DEV, 'opus'),
    A('ui-designer', 'Keeps the editor calm and readable.', ['Read', 'Write']), A('tester', 'Tries offline and conflict cases.', ['Read', 'Bash'], 'sonnet'),
    A('docs-writer', 'Writes the help pages.', ['Read', 'Write'], 'haiku')] },
];
const SHARED = [A('code-reviewer', 'Reviews a change for bugs and unclear code.', ['Read', 'Grep'], 'opus'), A('translator', 'Translates interface texts between Uzbek, Russian and English.', ['Read', 'Edit'], 'haiku')];
const TOOLS = [
  ['read', ['OrderService.php', 'routes.ts', 'schema.sql', 'README.md', 'App.vue']],
  ['write', ['CheckoutForm.vue', 'InvoiceTest.php', 'theme.css', 'api.ts', 'migration.sql']],
  ['run', ['npm', 'php', 'git', 'pytest', 'docker']],
  ['search', ['']],
  ['web', ['developer.mozilla.org', 'laravel.com']],
];
const TITLES = ['Fix total on the receipt', 'Add filter by district', 'Review access rules', 'Cover refunds with tests', 'Speed up the order list', 'Clean up old migrations', 'Check mobile layout', 'Update help texts', 'Find slow queries', 'Prepare the weekly report'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const sleep = (a, b = a) => new Promise((r) => setTimeout(r, a + Math.random() * (b - a)));
const HOUR = 3_600_000;

export const demoCommon = SHARED;
export const demoRoster = (root) => PROJECTS.find((p) => `demo:${p.name}` === root)?.team ?? [];
const ROOMS = PROJECTS.map((p) => ({ key: `demo-${p.name}`, name: p.name, root: `demo:${p.name}`, git: true, team: p.team.map((a) => a.name) }));

/** Two weeks of made-up past, so that history has something to show. */
export function demoRuns() {
  const runs = [], today = new Date().setHours(0, 0, 0, 0);
  for (let day = 13; day >= 0; day--) {
    const weekday = new Date(today - day * 24 * HOUR).getDay();
    for (const room of ROOMS) for (const name of room.team) {
      for (let i = weekday % 6 === 0 ? 2 : 0; i < 3; i++) {
        if (Math.random() < 0.55) continue;
        const start = today - day * 24 * HOUR + (8 + Math.random() * 10) * HOUR;
        if (start > Date.now() - HOUR / 4) continue;
        const kinds = {}, items = [];
        for (let n = 0; n < 2 + Math.random() * 5; n++) {
          const [kind, labels] = pick(TOOLS), label = pick(labels);
          kinds[kind] = (kinds[kind] ?? 0) + 1;
          if (label && !items.some((x) => x.label === label)) items.push({ kind, label });
        }
        const status = Math.random() < 0.07 ? 'error' : 'done';
        runs.push({ id: `d${runs.length}`, agent: `${room.key}/${name}`, name, lead: false, room: room.key, roomName: room.name, title: pick(TITLES), start, end: start + (1 + Math.random() * 14) * 60_000, status, errors: status === 'error' ? 1 : 0, kinds, items });
      }
    }
  }
  return runs.sort((a, b) => a.start - b.start);
}

export function demoSchedules() {
  const week = [1, 2, 3, 4, 5];
  const s = (id, room, agent, title, time, days, task = title) => ({ id, agent: `demo-${room}/${agent}`, room: `demo-${room}`, title, task, time, repeat: 'weekly', date: null, days, enabled: true, last: null });
  return [
    s('s1', 'karvon', 'qa-tester', 'Morning delivery check', '09:00', week), s('s2', 'karvon', 'security', 'Dependency check', '22:00', [1, 4]),
    s('s3', 'bozor', 'analyst', 'Weekly sales report', '10:30', [1]), s('s4', 'bozor', 'seo', 'Check broken product links', '07:30', [0, 3]),
    s('s5', 'bozor', 'reviewer', 'Read open changes', '17:00', week), s('s6', 'choyxona', 'copywriter', 'Weekend menu texts', '15:00', [5]),
    s('s7', 'daftar', 'tester', 'Sync conflict test', '20:00', [2, 4, 6]), s('s8', 'daftar', 'docs-writer', 'Refresh help pages', '11:00', [6]),
  ];
}

export function runDemo(office, getPublish) {
  let n = 0;
  ROOMS.forEach((r) => office.addRoom(r));
  const sender = (session, room, schedule) => (type, agent = null, tool) => {
    office.apply({ v: 1, source: 'demo', type, ts: Date.now(), session, room, agent, ...(tool && { tool }), ...(schedule && { schedule }) });
    getPublish()();
  };
  const work = async (send, agent, steps) => {
    for (let i = 0; i < steps; i++) {
      await sleep(700, 2200);
      const [kind, labels] = pick(TOOLS);
      const tool = { id: `t${++n}`, kind, label: pick(labels) };
      send('tool.start', agent, tool);
      if (Math.random() < 0.07) { await sleep(600); send('needs.input', agent, { kind, label: tool.label }); await sleep(5000, 9000); }
      await sleep(1800, 5200);
      send(Math.random() < 0.08 ? 'tool.fail' : 'tool.end', agent, tool);
    }
  };
  const live = async (room, delay) => {
    await sleep(delay);
    for (;;) {
      const send = sender(`demo-${++n}`, room);
      send('session.start');
      for (let turn = 0; turn < 2; turn++) {
        send('turn.start');
        await work(send, null, 1);
        const helpers = [...room.team].sort(() => Math.random() - 0.5).slice(0, 1 + Math.floor(Math.random() * 3));
        if (Math.random() < 0.7) helpers.push(pick([...SHARED.map((a) => a.name), 'Explore', 'Plan']));
        const calls = helpers.map((type) => ({ id: `t${++n}`, kind: 'delegate', label: type, title: pick(TITLES) }));
        await Promise.all(calls.map(async (call) => {
          const agent = { id: `a${++n}`, type: call.label };
          await sleep(200, 2500);
          send('tool.start', null, call);
          send('agent.start', agent);
          await work(send, agent, 2 + Math.floor(Math.random() * 4));
          await sleep(800);
          send('agent.stop', agent);
          send('tool.end', null, call);
        }));
        await work(send, null, 1);
        send('turn.end');
        await sleep(4000, 9000);
      }
      send('session.end');
      await sleep(9000, 26000);
    }
  };
  ROOMS.forEach((room, i) => live(room, i * 5000));

  /** Stands in for the real launcher: the agent works on screen, nothing is started. */
  return async (schedule, agent, room) => {
    const send = sender(`demo-${++n}`, { ...room, git: true }, schedule.id), who = { id: 'main', type: agent.name };
    send('session.start', who);
    send('turn.start', who);
    await work(send, who, 4);
    send('turn.end', who);
    await sleep(7000);
    send('session.end', who);
    return 'Demo run finished.';
  };
}
