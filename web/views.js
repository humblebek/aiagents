import { nextRun, occurrences } from 'xona/when';
import { agentName, clock, dayName, doing, roomName, shortDate, t } from './i18n.js';
import { byDay, code, planLine, runLine } from './profile.js';
import { changeSchedule } from './source.js';
import { portrait } from './traits.js';
import { h, icon, region } from './ui.js';

const DAY = 86_400_000;
const lang = () => document.documentElement.lang;
const people = (state) => state.agents.filter((a) => a.kind === 'agent' && !a.guest);
const roomOf = (state, key) => state.rooms.find((r) => r.key === key);

/** Header and filters are built once per language, so typing in a filter is never interrupted. */
function frame(el, build) {
  if (el.dataset.lang !== lang()) { el.dataset.lang = lang(); el.replaceChildren(...build()); }
}

// Agents ----------------------------------------------------------------------
const filter = { text: '', room: '', status: '' };
export function agentsView(el, ctx) {
  const { state } = ctx;
  const choose = (key, first, options) => h('select', { 'aria-label': t(first), onchange: (e) => { filter[key] = e.target.value; ctx.render(); } },
    h('option', { value: '', textContent: t(first) }), options.map(([value, textContent]) => h('option', { value, textContent, selected: filter[key] === value })));
  frame(el, () => [
    h('div.head', {}, h('h2', { textContent: t('agents') }), h('span.count')),
    h('div.filters', {}, h('input', { type: 'search', value: filter.text, placeholder: t('search_'), 'aria-label': t('search_'), oninput: (e) => { filter.text = e.target.value; ctx.render(); } }), h('span.slot'), choose('status', 'everyStatus', [['busy', t('busy')], ['resting', t('resting')]])),
    h('div.grid'),
  ]);
  region(el.querySelector('.slot'), [lang(), state.rooms.map((r) => r.key)], () => choose('room', 'everyRoom', state.rooms.map((r) => [r.key, roomName(r)])));
  const text = filter.text.trim().toLowerCase();
  const list = people(state).filter((a) => (!text || `${a.name} ${a.about ?? ''}`.toLowerCase().includes(text)) && (!filter.room || a.home === filter.room || a.at === filter.room) && (!filter.status || (a.status === 'idle') === (filter.status === 'resting')));
  el.querySelector('.count').textContent = t('found', list.length);
  region(el.querySelector('.grid'), [lang(), ctx.picked, list.map((a) => [a.id, a.at, a.status, a.tool])], () => (list.length ? list.map((a) => h('button.person', {
    type: 'button', data: { id: a.id, status: a.status }, 'aria-pressed': String(ctx.picked === a.id), style: { '--hue': ctx.hue(a.home) }, onclick: () => ctx.select(a.id),
  }, h('span.strip', {}, h('small', { textContent: roomName(roomOf(state, a.home)) }), h('small', { textContent: code(a.base) })), h('span.photo', {}, portrait(a)), h('b', { textContent: a.name }), h('span.bio', { textContent: a.about ?? '' }),
  h('span.pill', { data: { status: a.status } }, h('i'), doing(a), a.at !== a.home && ` · ${roomName(roomOf(state, a.at))}`))) : h('p.quiet', { textContent: t('nobody') })));
}

// Schedule --------------------------------------------------------------------
let week = 0;
export function scheduleView(el, ctx) {
  const { state } = ctx, move = (by) => () => { week = by ? week + by : 0; ctx.render(); };
  frame(el, () => [
    h('div.head', {}, h('h2', { textContent: t('schedule') }), h('button.primary', { type: 'button', onclick: () => ctx.openPlan(null) }, icon('plus'), t('plan'))),
    h('div.split', {}, h('div.card.week', {}, h('div.weekbar', {}, h('b.range'), h('span', {}, h('button.round', { type: 'button', 'aria-label': t('prev'), onclick: move(-1) }, icon('left')), h('button.soft', { type: 'button', textContent: t('today'), onclick: move(0) }), h('button.round', { type: 'button', 'aria-label': t('next'), onclick: move(1) }, icon('right')))), h('div.days')),
      h('div.card.soon', {}, h('h3', { textContent: t('upcoming') }), h('div.list'))),
  ]);
  const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
  const monday = new Date(midnight); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) + week * 7);
  const day = (i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i).getTime();
  el.querySelector('.range').textContent = `${shortDate(day(0))} – ${shortDate(day(6))}`;
  const who = (s) => state.agents.find((a) => a.id === s.agent), minute = Math.floor(Date.now() / 60_000);
  region(el.querySelector('.days'), [lang(), week, minute, state.schedules], () => Array.from({ length: 7 }, (_, i) => {
    const from = day(i), items = state.schedules.flatMap((s) => occurrences(s, Math.max(from, s.since ?? 0), day(i + 1)).map((ts) => [ts, s])).sort((a, b) => a[0] - b[0]);
    return h('div.day', { data: { today: from === midnight.getTime() ? '1' : '' } }, h('p', {}, h('span', { textContent: t('wd')[new Date(from).getDay()] }), h('b', { textContent: new Date(from).getDate() })),
      items.map(([ts, s]) => { const a = who(s); return h('button.slot1', { type: 'button', data: { id: `${s.id}-${i}`, off: s.enabled ? '' : '1', past: ts < Date.now() ? '1' : '' }, style: { '--hue': ctx.hue(s.room) }, onclick: () => ctx.openPlan(s) }, h('time', { textContent: s.time }), h('b', { textContent: s.title }), a && h('span', {}, h('i.photo', {}, portrait(a)), a.name)); }));
  }));
  const soon = state.schedules.map((s) => [nextRun(s, Date.now()), s]).filter(([n]) => n).sort((a, b) => a[0] - b[0]).slice(0, 8);
  region(el.querySelector('.list'), [lang(), minute, state.schedules], () => (soon.length ? soon.map(([n, s]) => {
    const a = who(s);
    return h('div.next', {}, h('p.when', { textContent: `${dayName(n)}, ${clock(n)}` }), planLine(s, ctx, a ? h('i.photo', {}, portrait(a)) : null), h('small', { textContent: `${a?.name ?? s.agent} · ${roomOf(state, s.room)?.name ?? ''}` }));
  }) : h('p.quiet', { textContent: t('noPlans') })));
}

export function planDialog(dialog, ctx, plan, agent) {
  const { state } = ctx, all = people(state), projects = state.rooms.filter((r) => r.key !== 'common'), id = plan?.agent ?? agent?.base ?? all.find((a) => a.home !== 'common')?.id;
  const soon = new Date(Date.now() + 3_600_000), iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const field = (label, control, cls = '') => h(`label.field${cls}`, {}, h('span', { textContent: t(label) }), control);
  const who = h('select', { name: 'agent' }, state.rooms.map((r) => { const team = all.filter((a) => a.home === r.key); return team.length > 0 && h('optgroup', { label: roomName(r) }, team.map((a) => h('option', { value: a.id, textContent: a.name, selected: a.id === id }))); }));
  const where = field('project', h('select', { name: 'room' }, projects.map((r) => h('option', { value: r.key, textContent: r.name, selected: r.key === (plan?.room ?? agent?.at) }))));
  const repeat = plan?.repeat ?? 'weekly', radio = (v) => h('label', {}, h('input', { type: 'radio', name: 'repeat', value: v, checked: repeat === v }), h('span', { textContent: t(v) }));
  const date = field('date', h('input', { type: 'date', name: 'date', value: plan?.date ?? iso(soon), min: iso(new Date()) }));
  const days = h('fieldset', {}, h('legend', { textContent: t('days') }), h('div.pick', {}, [1, 2, 3, 4, 5, 6, 0].map((d) => h('label', {}, h('input', { type: 'checkbox', name: 'days', value: String(d), checked: plan?.repeat === 'weekly' ? plan.days.includes(d) : d > 0 && d < 6 }), h('span', { textContent: t('wd')[d] })))));
  const problem = h('p.bad', { role: 'alert', hidden: true });
  const call = async (method, path, body) => {
    try { await changeSchedule(method, path, body); dialog.close(); } catch (error) {
      problem.hidden = false; problem.textContent = error instanceof TypeError ? t('offline') : error.message;
    }
  };
  const form = h('form', { onsubmit: (e) => {
    e.preventDefault();
    const f = new FormData(form);
    call('POST', '', { id: plan?.id, agent: f.get('agent'), room: f.get('room'), title: f.get('title'), task: f.get('task'), time: f.get('time'), repeat: f.get('repeat'), date: f.get('date'), days: f.getAll('days').map(Number), enabled: f.has('enabled') });
  } },
  h('div.head', {}, h('h2', { textContent: t('planTitle') }), h('button.round', { type: 'button', 'aria-label': t('close'), onclick: () => dialog.close() }, icon('close'))),
  h('div.two', {}, field('who', who), where), field('title', h('input', { name: 'title', required: true, maxLength: 80, value: plan?.title ?? '', placeholder: t('titleHint') })),
  field('task', h('textarea', { name: 'task', required: true, maxLength: 4000, rows: 4, value: plan?.task ?? '', placeholder: t('taskHint') })),
  h('div.two', {}, h('fieldset', {}, h('legend', { textContent: t('repeat') }), h('div.pick', {}, radio('weekly'), radio('once'))), field('at', h('input', { type: 'time', name: 'time', required: true, value: plan?.time ?? clock(soon.setMinutes(0)) }))),
  days, date, h('label.switch', {}, h('input', { type: 'checkbox', name: 'enabled', checked: plan?.enabled ?? true }), h('span', { textContent: t('enabled') })),
  plan?.last && h('div.last', { data: { status: plan.last.errors ? 'error' : plan.last.status } }, h('b', { textContent: `${t('lastResult')}: ${t(plan.last.status === 'error' ? 'failed' : 'ok')}${plan.last.errors ? ` (${t('errors', plan.last.errors)})` : ''}, ${dayName(plan.last.ts)} ${clock(plan.last.ts)}` }), plan.last.note && h('p', { textContent: plan.last.note })),
  h('p.note', { textContent: `${t('planNote')}${state.demo ? ` ${t('demoNote')}` : ''}` }), problem,
  h('div.actions', {}, h('button.primary', { textContent: t('save') }), plan && h('button.soft', { type: 'button', disabled: plan.running, onclick: () => call('POST', `/${plan.id}/run`) }, icon('play'), t(plan.running ? 'running' : 'runNow')), plan && h('button.soft.danger', { type: 'button', textContent: t('remove'), onclick: () => call('DELETE', `/${plan.id}`) })));
  const sync = () => {
    where.hidden = !who.value.startsWith('common/');
    const once = form.elements.repeat.value === 'once';
    days.hidden = once; date.hidden = !once;
  };
  form.onchange = sync; sync();
  dialog.replaceChildren(form); dialog.setAttribute('aria-label', t('planTitle')); dialog.showModal();
  if (!plan) form.elements.title.focus();
}

// History ---------------------------------------------------------------------
export function historyView(el, ctx) {
  frame(el, () => [
    h('div.head', {}, h('h2', { textContent: t('history') })),
    h('div.card.chart', {}, h('div.weekbar', {}, h('h3', { textContent: t('perDay') }), h('small', { textContent: t('perDayHint') }), h('span.legend', {}, h('span', {}, h('i.good'), t('good')), h('span', {}, h('i.badfill'), t('bad')))), h('div.bars')),
    h('div.card', {}, h('h3', { textContent: t('recent') }), h('div.runs')),
  ]);
  const midnight = new Date().setHours(0, 0, 0, 0);
  region(el.querySelector('.bars'), [lang(), midnight, ctx.runs.length, ctx.runs.at(-1)?.id], () => {
    const days = Array.from({ length: 14 }, (_, i) => ({ ts: new Date(midnight).setDate(new Date(midnight).getDate() - 13 + i), good: 0, bad: 0 }));
    for (const r of ctx.runs) { const d = days.findLast((x) => r.start >= x.ts); if (d) d[r.status === 'error' ? 'bad' : 'good']++; }
    const max = Math.max(1, ...days.map((d) => d.good + d.bad)), pct = (n) => `${(n / max) * 100}%`;
    return days.map((d) => {
      const all = d.good + d.bad, text = `${dayName(d.ts)}: ${t('good')} ${d.good}, ${t('bad')} ${d.bad}`;
      const bar = h('div.col', { tabIndex: 0, role: 'img', 'aria-label': text }, h('div.stack', {}, h('span', { textContent: all || '' }), d.bad > 0 && h('i.badfill', { style: { height: pct(d.bad) } }), d.good > 0 && h('i.good', { style: { height: pct(d.good) } })), h('small', { textContent: new Date(d.ts).getDate() }));
      bar.onpointerenter = bar.onfocus = () => ctx.tip(bar, text); bar.onpointerleave = bar.onblur = () => ctx.tip(null);
      return bar;
    });
  });
  region(el.querySelector('.runs'), [lang(), ctx.runs.length, ctx.runs.at(-1)?.id], () => (ctx.runs.length ? byDay(ctx.runs.slice(-80).reverse(), (r) => runLine(r, { who: true })) : h('p.quiet', { textContent: t('noRuns') })));
}
