import { agentName, clock, doing, lang, roomName, t, toggleLang } from './i18n.js';
import { profile } from './profile.js';
import { connect, getRuns } from './source.js';
import { hueOf, portrait } from './traits.js';
import { h, icon, region } from './ui.js';
import { agentsView, historyView, planDialog, scheduleView } from './views.js';

const $ = (id) => document.getElementById(id);
const VIEWS = { building: 'home', agents: 'people', schedule: 'calendar', history: 'clock' };
const busy = (a) => a.status !== 'idle';
let view = location.hash.slice(1) in VIEWS ? location.hash.slice(1) : 'building';
let scene = null, focus = null;

const ctx = {
  state: null, runs: [], picked: null, at: 0, render, select,
  hue: (key) => hueOf(key, ctx.state.rooms.findIndex((r) => r.key === key)),
  openPlan: (plan, agent) => planDialog($('dialog'), ctx, plan, agent),
  tip(el, text) {
    $('tip').hidden = !el;
    if (!el) return;
    $('tip').textContent = text;
    const r = el.getBoundingClientRect(), w = $('tip').offsetWidth;
    $('tip').style.left = `${Math.min(innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2))}px`; $('tip').style.top = `${r.top - 40}px`;
  },
};

/** Opens an agent's card. In the building it also opens the floor where the agent is. */
function select(id) {
  ctx.picked = id === ctx.picked ? null : id;
  if (scene) scene.picked = ctx.picked;
  const a = ctx.state.agents.find((x) => x.id === ctx.picked);
  if (a && view === 'building' && focus !== a.at) goTo(a.at); else render();
}
function goTo(key) { focus = key; scene?.look(key); render(); }
function show(name) { view = name; history.replaceState(null, '', `#${name}`); render(); }

function side() {
  const el = $('side'), { state } = ctx, a = state.agents.find((x) => x.id === ctx.picked);
  document.body.classList.toggle('wide', view !== 'building' && !a);
  if (a) return profile(el, a, ctx);
  if (view !== 'building') return;
  const waiting = state.agents.filter((x) => x.status === 'waiting'), log = state.log.filter((l) => !focus || view !== 'building' || l.room === focus).slice(-16).reverse();
  const name = (key) => roomName(state.rooms.find((r) => r.key === key));
  region(el, [lang, waiting.map((x) => x.id), state.rooms.map((r) => [r.key, state.agents.filter((x) => x.at === r.key).map((x) => x.status)]), focus, log.map((l) => l.n)], () => [
    waiting.length > 0 && h('section.needs', {}, h('h3', { textContent: t('needs') }), waiting.map((x) => h('button', { type: 'button', data: { id: `need-${x.id}` }, onclick: () => { ctx.picked = null; select(x.id); } }, h('i.photo', {}, portrait(x)), h('span', {}, h('b', { textContent: agentName(x) }), h('small', { textContent: name(x.at) }))))),
    state.rooms.length < 2 && h('section.card', {}, h('h3', { textContent: t('empty') }), h('p.quiet', { textContent: t('emptyText') }), h('pre', { textContent: `${state.command} setup` })),
    h('section.card.floors', {}, state.rooms.map((r, i) => ({ r, i })).reverse().map(({ r, i }) => {
      const team = state.agents.filter((x) => x.at === r.key), on = team.filter(busy).length;
      return h('button', { type: 'button', data: { id: `floor-${r.key}` }, 'aria-pressed': String(focus === r.key), style: { '--hue': ctx.hue(r.key) }, onclick: () => { if (view !== 'building') show('building'); goTo(focus === r.key ? null : r.key); } },
        h('i', { textContent: i + 1 }), h('b', { textContent: roomName(r) }), h('span', { data: { on: on ? '1' : '' }, textContent: `${on} / ${team.length}` }), h('span.dots', {}, team.map((x) => h('i', { data: { status: x.status } }))));
    })),
    log.length > 0 && h('section.card.log', {}, h('h3', { textContent: t('log') }), log.map((l) => h('p', { data: { type: l.type } }, h('time', { textContent: clock(l.ts) }), h('span', {}, h('b', { textContent: agentName(l) }), ' ', l.type === 'tool.start' ? [t(l.kind), l.label].filter(Boolean).join(' · ') : t(l.type))))),
  ]);
}

function render() {
  document.documentElement.lang = lang;
  const wait = ctx.state?.agents.filter((a) => a.status === 'waiting').length ?? 0;
  region($('nav'), [lang, view, wait], () => Object.entries(VIEWS).map(([name, pic]) => h('button', { type: 'button', data: { id: name }, 'aria-current': view === name ? 'page' : null, onclick: () => show(name) }, icon(pic), h('span', { textContent: t(name) }), name === 'building' && view !== name && wait > 0 && h('em', { textContent: wait, 'aria-label': t('needs') }))));
  for (const name in VIEWS) $(name).hidden = view !== name;
  $('lang').textContent = lang === 'uz' ? 'EN' : 'UZ'; $('lang').ariaLabel = lang === 'uz' ? 'Switch to English' : 'O‘zbekchaga o‘tish';
  $('demo').textContent = t('demo'); $('no3d').textContent = t('no3d');
  const { state } = ctx;
  if (!state) return;
  $('demo').hidden = !state.demo;
  const on = state.agents.filter(busy);
  $('summary').textContent = t('summary', on.length, new Set(on.map((a) => a.at)).size);
  const level = state.rooms.findIndex((r) => r.key === focus), here = state.agents.filter((a) => !focus || a.at === focus);
  region($('where'), [lang, focus, here.filter(busy).length, here.length], () => [h('h2', { textContent: focus ? roomName(state.rooms[level]) : t('building') }), h('span', { textContent: `${here.filter(busy).length} / ${here.length}` }), focus && h('small', { textContent: t('floor', level + 1) })]);
  region($('lift'), [lang, focus, state.rooms.map((r) => [r.key, state.agents.some((a) => a.at === r.key && busy(a)), state.agents.some((a) => a.at === r.key && a.status === 'waiting')])], () => [
    ...state.rooms.map((r, i) => h('button', { type: 'button', data: { id: `lift-${r.key}`, on: state.agents.some((a) => a.at === r.key && busy(a)) ? '1' : '', wait: state.agents.some((a) => a.at === r.key && a.status === 'waiting') ? '1' : '' }, title: roomName(r), 'aria-label': `${i + 1}. ${roomName(r)}`, 'aria-pressed': String(focus === r.key), textContent: i + 1, onclick: () => goTo(r.key) })).reverse(),
    focus && h('button', { type: 'button', data: { id: 'lift-all' }, title: t('all'), 'aria-label': t('all'), onclick: () => goTo(null) }, icon('home')),
  ]);
  region($('tools'), [lang], () => [['fit', 'fit', () => scene?.look(focus)], ['minus', 'zoomOut', () => scene?.zoom(0.8)], ['plus', 'zoomIn', () => scene?.zoom(1.25)]].map(([pic, label, onclick]) => h('button', { type: 'button', 'aria-label': t(label), title: t(label), onclick }, icon(pic))));
  side();
  ({ agents: agentsView, schedule: scheduleView, history: historyView })[view]?.($(view), ctx);
}

// The scene paints names on walls and boards, so it needs these two fonts first. The text picks the subsets to load.
const fonts = Promise.all(["700 64px 'Unbounded Variable'", "600 52px 'Onest Variable'"].map((f) => document.fonts.load(f, 'AaЯя'))).catch(() => {});
try {
  const [{ OfficeScene }] = await Promise.all([import('./scene.js'), fonts]);
  scene = new OfficeScene($('canvas'), $('labels'), { onRoom: goTo, onAgent: select });
} catch (error) {
  console.error(error);
  $('no3d').hidden = false;
}

$('lang').onclick = () => { toggleLang(); if (ctx.state) scene?.update(ctx.state); render(); };
$('dialog').onclick = (e) => { if (e.target === $('dialog')) $('dialog').close(); };
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || $('dialog').open || !ctx.state) return;
  if (ctx.picked) select(null); else if (focus) goTo(null);
});

let version = null;
async function onState(state) {
  Object.assign(ctx, { state, at: performance.now() });
  $('summary').classList.remove('off');
  if (!state.rooms.some((r) => r.key === focus)) focus = null;
  if (!state.agents.some((a) => a.id === ctx.picked)) { ctx.picked = null; if (scene) scene.picked = null; }
  scene?.update(state);
  render();
  if (state.runsVersion !== version) {
    version = state.runsVersion;
    ctx.runs = await getRuns().catch(() => ctx.runs);
    render();
  }
}
const onLost = () => { version = null; $('summary').textContent = t('offline'); $('summary').classList.add('off'); };
connect({ onState, onLost });
setInterval(() => { if (ctx.state && ctx.picked && !$('summary').classList.contains('off')) render(); }, 1000);
render();
