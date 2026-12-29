// One source for how an agent looks, used by the 3D figure and by the drawn portrait.
const NAMED = { red: '#d9534a', blue: '#4b7be0', green: '#4fa863', yellow: '#e3b53f', purple: '#8d64cf', orange: '#e58438', pink: '#dd6fa0', cyan: '#3fb3c4', magenta: '#c653a8' };
const CLOTHES = ['#d96f4e', '#4b86c9', '#59a06b', '#d9a83f', '#8b6bc4', '#cf6189', '#3f9f9b', '#a8794f', '#6b78a8'];
const SKIN = ['#f0c6a0', '#e2ac80', '#c98d62', '#f5d3b3', '#a87048'];
const HAIR = ['#2a2030', '#4a2f24', '#1d2233', '#7a4a2a', '#8a8f9e'];
const HUES = [206, 14, 268, 142, 338, 186, 44, 306, 96];

export const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
export const hueOf = (key, index) => (key === 'common' ? 34 : HUES[(index + HUES.length - 1) % HUES.length]);

export function traits(agent) {
  const h = hash(agent.name + (agent.home ?? '')), lead = agent.kind === 'lead';
  return {
    lead,
    skin: SKIN[h % 5], hair: HAIR[(h >>> 4) % 5], style: lead ? 0 : (h >>> 8) % 4, glasses: !lead && (h >>> 12) % 4 === 0,
    cloth: NAMED[agent.color] ?? (lead ? '#27418f' : CLOTHES[hash(agent.name) % CLOTHES.length]),
  };
}

const cache = new Map();
/** Portrait as an <svg> element. Only values from the tables above reach the markup. */
export function portrait(agent) {
  const t = traits(agent), id = JSON.stringify(t);
  if (!cache.has(id)) {
    const back = [
      '', `<path d="M15 30c0-14 7-21 17-21s17 7 17 21v13H15z" fill="${t.hair}"/>`,
      `<circle cx="32" cy="8" r="6.5" fill="${t.hair}"/>`,
      `<g fill="${t.hair}"><circle cx="18" cy="23" r="7"/><circle cx="46" cy="23" r="7"/><circle cx="24" cy="14" r="8"/><circle cx="40" cy="14" r="8"/><circle cx="32" cy="11" r="8"/></g>`,
    ][t.style];
    const fringe = ['M18 27c0-11 5-17 14-17s14 6 14 17c-3-6-6-8-9-8-6 2-14 1-19 8z', 'M18 29c0-13 5-18 14-18s14 5 14 18c-2-7-5-10-14-10s-12 3-14 10z', 'M18 27c0-11 5-16 14-16s14 5 14 16c-4-6-9-8-14-8s-10 2-14 8z', 'M18 26c1-8 6-13 14-13s13 5 14 13c-4-5-8-6-14-6s-10 1-14 6z'][t.style];
    const cap = t.lead ? '<path d="M18 21c0-9 5-13 14-13s14 4 14 13z" fill="#191d33"/><g fill="none" stroke="#fbf6ea" stroke-width="2" stroke-linecap="round"><path d="M23 18c0-4 4-5 4-2"/><path d="M30 17c0-5 5-5 4-1"/><path d="M38 18c0-4 4-4 4-1"/></g>' : '';
    const glasses = t.glasses ? '<g fill="none" stroke="#2b2f45" stroke-width="1.4"><circle cx="26" cy="31" r="4.4"/><circle cx="38" cy="31" r="4.4"/><path d="M30.4 31h3.2"/></g>' : '';
    const box = document.createElement('template');
    box.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="${t.cloth}" opacity=".22"/>${back}
      <path d="M10 64c1-13 9-18 22-18s21 5 22 18z" fill="${t.cloth}"/><path d="M27 40h10v8c0 3-10 3-10 0z" fill="${t.skin}"/><path d="M27 43c3 2 7 2 10 0v3c-3 2-7 2-10 0z" opacity=".12"/>
      <ellipse cx="32" cy="30" rx="13.5" ry="14.5" fill="${t.skin}"/><path d="${fringe}" fill="${t.hair}"/>${cap}
      <g fill="#2b2433"><circle cx="26.5" cy="31" r="1.7"/><circle cx="37.5" cy="31" r="1.7"/></g><path d="M28 37.5c2.4 2 5.600 2 8 0" fill="none" stroke="#2b2433" stroke-width="1.6" stroke-linecap="round"/>${glasses}</svg>`;
    cache.set(id, box.content.firstElementChild);
  }
  return cache.get(id).cloneNode(true);
}
