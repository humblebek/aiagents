/** Creates an element. Text always goes in as text, never as markup. */
export function h(tag, props = {}, ...children) {
  const [name, ...classes] = tag.split('.'), el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'data') Object.assign(el.dataset, v);
    else if (k === 'style') for (const [n, value] of Object.entries(v)) el.style.setProperty(n, value);
    else if (k.startsWith('on') || k in el) el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...children.flat(3).filter((c) => c != null && c !== false));
  return el;
}

const seen = new WeakMap();
/** Rebuilds a region only when its inputs changed, and keeps keyboard focus and scroll position. */
export function region(el, inputs, build) {
  const key = JSON.stringify(inputs);
  if (seen.get(el) === key) return;
  seen.set(el, key);
  const id = el.contains(document.activeElement) ? document.activeElement.dataset.id : null, top = el.scrollTop;
  el.replaceChildren(...[build()].flat(3).filter(Boolean));
  el.scrollTop = top;
  if (id) [...el.querySelectorAll('[data-id]')].find((n) => n.dataset.id === id)?.focus();
}

const PATHS = {
  close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', flip: 'M12 3v18M8 7l-5 5 5 5zM16 7l5 5-5 5z',
  left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', repeat: 'M4 11a7 7 0 0112-4l3 3M20 13a7 7 0 01-12 4l-3-3M19 5v5h-5M5 19v-5h5', play: 'M7 5l12 7-12 7z',
  home: 'M4 20V9l8-5 8 5v11zM10 20v-6h4v6', people: 'M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM3 20c0-4 3-6 6-6s6 2 6 6M16 4.500a3.500 3.500 0 010 6.500M18 14.500c2 1 3 3 3 5.500', clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
};
export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), path = document.createElementNS(svg.namespaceURI, 'path');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); svg.classList.add('icon'); path.setAttribute('d', PATHS[name]); svg.append(path);
  return svg;
}
