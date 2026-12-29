import { nextRun } from 'xona/when';
import { agentName, clock, dayName, doing, roomName, span, t } from './i18n.js';
import { hash, portrait } from './traits.js';
import { h, icon, region } from './ui.js';

let tab = 'about', flipped = false, shown = null;

/** Stripes made from the agent's name: decoration that is still the agent's own. */
function stripes(text) {
  const bars = [];
  for (let i = 0, n = hash(text); i < 34; i++) { n = Math.imul(n ^ (n >>> 13), 1540483477) >>> 0; bars.push(h('i', { style: { width: `${1 + (n % 3)}px`, 'margin-right': `${1 + ((n >>> 5) % 2)}px` } })); }
  return h('div.stripes', { 'aria-hidden': 'true' }, bars);
}
export const code = (id) => `X-${String(hash(id) % 10_000).padStart(4, '0')}`;

export function runLine(run, { who = false } = {}) {
  const bad = run.status === 'error', title = run.title || t(run.lead ? 'leadTask' : 'untitled');
  const kinds = Object.entries(run.kinds).sort((a, b) => b[1] - a[1]);
  return h('details.run', { data: { status: run.status } },
    h('summary', { data: { id: run.id } }, h('time', { textContent: clock(run.start) }),
      h('span.what', {}, h('b', { textContent: title }), who && h('small', { textContent: `${agentName(run)} · ${run.room === 'common' ? t('common') : run.roomName}` })),
      h('span.how', {}, h('span', { textContent: span(run.end - run.start) }), h('span.mark', { textContent: t(bad ? 'failed' : run.status === 'stopped' ? 'stopped' : 'ok') }))),
    h('div.more', {},
      run.schedule && h('p', { textContent: t('scheduled') }), run.errors > 0 && h('p.bad', { textContent: t('errors', run.errors) }),
      kinds.length > 0 && h('p', { textContent: kinds.map(([k, n]) => `${n} × ${t(`n.${k}`)}`).join(', ') }),
      run.items.length > 0 && h('div.chips', { 'aria-label': t('touched') }, run.items.map((x) => h('span', { textContent: x.label, title: t(`n.${x.kind}`) })))));
}

export function byDay(runs, line) {
  const out = [];
  let day = null;
  for (const r of runs) { const d = dayName(r.start); if (d !== day) out.push(h('h4', { textContent: day = d })); out.push(line(r)); }
  return out;
}

export function planLine(s, { openPlan }, extra) {
  const days = s.repeat === 'once' ? t('once') : s.days.length === 7 ? t('weekly') : s.days.map((d) => t('wd')[d]).join(', ');
  return h('button.plan', { type: 'button', data: { id: `plan-${s.id}`, off: s.enabled ? '' : '1' }, onclick: () => openPlan(s) },
    extra ?? h('time', { textContent: s.time }), h('span', {}, h('b', { textContent: s.title }), h('small', { textContent: s.running ? t('running') : !s.enabled ? t('off') : days })));
}

export function profile(el, a, ctx) {
  if (shown !== a.id) { shown = a.id; flipped = false; }
  const { state, runs, openPlan, select, hue } = ctx;
  const room = state.rooms.find((r) => r.key === a.at), mine = runs.filter((r) => (a.kind === 'lead' ? r.lead && r.room === a.at : r.agent === a.base));
  const plans = state.schedules.filter((s) => s.agent === a.base), next = plans.map((s) => nextRun(s, Date.now())).filter(Boolean).sort((x, y) => x - y)[0];
  if (!el.querySelector('.profile')) region(el, ['profile', Math.random()], () => h('div.profile', {}, h('div.badgebox'), h('div.live'), h('div.tabs'), h('div.body')));
  const [box, live, tabs, body] = el.firstElementChild.children;
  const lang = document.documentElement.lang;

  region(box, [a.id, lang, room.name], () => {
    const name = agentName(a), role = a.kind === 'lead' ? t('leadRole') : roomName(state.rooms.find((r) => r.key === a.home));
    box.style.setProperty('--hue', hue(a.at));
    const badge = h('button.badge', { type: 'button', 'aria-label': t('flip'), data: { id: 'badge' }, onclick: () => { flipped = !flipped; badge.classList.toggle('back', flipped); } },
      h('span.face1', {}, h('span.band', {}, h('b', { textContent: 'Xona' }), h('small', { textContent: code(a.base) })), h('span.photo', {}, portrait(a)), h('strong', { textContent: name }), h('em', { textContent: role }), stripes(a.base)),
      h('span.face2', {}, h('b', { textContent: roomName(room) }), h('small', { textContent: name }), stripes(a.base + '*')));
    badge.classList.toggle('back', flipped);
    box.onpointermove = (e) => { const r = box.getBoundingClientRect(); badge.style.setProperty('--tilt', `${((e.clientX - r.left) / r.width - 0.5) * 22}deg`); };
    box.onpointerleave = () => badge.style.setProperty('--tilt', '0deg');
    return [h('span.strap'), h('span.clip'), h('div.hang', {}, badge), h('button.round.shut', { type: 'button', 'aria-label': t('close'), title: t('close'), onclick: () => select(null) }, icon('close'))];
  });

  const lasted = a.status === 'idle' ? '' : span(state.now + (performance.now() - ctx.at) - (a.run?.start ?? a.since));
  region(live, [a.status, a.tool, a.run, lasted, lang], () => [
    h('p.now', { data: { status: a.status } }, h('i'), h('span', {}, h('b', { textContent: doing(a) }), a.run && h('small', { textContent: a.run.title || t(a.kind === 'lead' ? 'leadTask' : 'untitled') })), h('time', { textContent: lasted })),
    a.kind !== 'lead' && h('button.primary', { type: 'button', data: { id: 'plan' }, onclick: () => openPlan(null, a) }, icon('calendar'), t('plan')),
  ]);

  const list = a.kind === 'lead' ? ['about', 'history'] : ['about', 'history', 'schedule'];
  if (!list.includes(tab)) tab = 'about';
  region(tabs, [tab, lang, list, mine.length, plans.length], () => list.map((x) => h('button', {
    type: 'button', data: { id: `tab-${x}` }, 'aria-pressed': String(tab === x), onclick: () => { tab = x; ctx.render(); },
  }, t(x), x !== 'about' && h('small', { textContent: x === 'history' ? mine.length : plans.length }))));

  region(body, [tab, lang, a.id, a.at, a.about, mine.length, plans, next && Math.floor(Date.now() / 60_000)], () => {
    if (tab === 'history') return mine.length ? byDay(mine.slice(-60).reverse(), (r) => runLine(r)) : h('p.quiet', { textContent: t('noRuns') });
    if (tab === 'schedule') return plans.length ? plans.map((s) => { const n = nextRun(s, Date.now()); return h('div', {}, planLine(s, ctx), n && h('p.when', { textContent: `${dayName(n)}, ${clock(n)}` })); }) : h('p.quiet', { textContent: t('noPlans') });
    const row = (k, v) => h('div', {}, h('dt', { textContent: t(k) }), h('dd', { textContent: v })), last = mine.at(-1);
    return [
      h('p.bio', { textContent: a.kind === 'lead' ? t('leadAbout') : a.about ?? t('noAbout') }),
      h('dl', {}, row('jobs', String(mine.length)), row('time', mine.length ? span(mine.reduce((s, r) => s + r.end - r.start, 0)) : t('never')),
        row('lastSeen', last ? `${dayName(last.end)}, ${clock(last.end)}` : t('never')), a.kind !== 'lead' && row('nextJob', next ? `${dayName(next)}, ${clock(next)}` : t('never')),
        row('room', roomName(room)), a.kind !== 'lead' && row('scope', t(a.home === 'common' ? 'shared' : 'own')), a.kind !== 'lead' && row('model', !a.model || a.model === 'inherit' ? t('inherit') : a.model)),
      a.kind !== 'lead' && h('div', {}, h('h4', { textContent: t('tools') }), h('div.chips', {}, (a.skills.length ? a.skills : [t('allTools')]).map((x) => h('span', { textContent: x })))),
    ];
  });
}
