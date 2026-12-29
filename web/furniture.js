import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const bare = (g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; };
const SHAPES = {
  box: bare(new THREE.BoxGeometry(1, 1, 1)),
  soft: bare(new RoundedBoxGeometry(1, 1, 1, 2, 0.12)),
  tube: bare(new THREE.CylinderGeometry(0.5, 0.5, 1, 18)),
  cone: bare(new THREE.CylinderGeometry(0.32, 0.5, 1, 18)),
  pot: bare(new THREE.CylinderGeometry(0.5, 0.36, 1, 14)),
  ball: bare(new THREE.SphereGeometry(0.5, 14, 10)),
  dome: bare(new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)),
  pill: bare(new THREE.CapsuleGeometry(0.5, 1, 5, 12)),
  leaf: bare(new THREE.SphereGeometry(0.5, 8, 6)),
};

/** Collects coloured shapes and melts them into one mesh, so a furnished floor is a single draw call. */
export class Kit {
  constructor() { this.parts = []; this.stack = [new THREE.Matrix4()]; }
  /** Everything drawn inside `draw` is placed relative to this point. */
  at(x, y, z, turn, draw) {
    this.stack.push(this.stack.at(-1).clone().multiply(new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z)));
    draw(this); this.stack.pop();
    return this;
  }
  put(shape, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(w, h, d));
    const g = SHAPES[shape].clone().applyMatrix4(m.premultiply(this.stack.at(-1))), c = new THREE.Color(color), n = g.attributes.position.count;
    const rgb = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(rgb, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    this.parts.push(g);
    return this;
  }
  geometry() { const g = mergeGeometries(this.parts); this.parts.forEach((p) => p.dispose()); this.parts = []; return g; }
}

const WOOD = '#d9ae7c', OAK = '#eccf9f', DARK = '#3b405a', STEEL = '#a9aebb', PAPER = '#fffaf0', GREENS = ['#4f9d5d', '#3c8450', '#6bb371'];
const BOOKS = ['#d96f4e', '#e8c15c', '#4b86c9', '#59a06b', '#8b6bc4', '#f3e6cd', '#2f5c7a'];

export function plant(k, x, z, size = 1, pot = '#c8694a', y = 0) {
  k.at(x, y, z, x * 3.1 + z, () => {
    k.put('pot', pot, 0, 0.2 * size, 0, 0.44 * size, 0.4 * size, 0.44 * size).put('tube', '#5b4334', 0, 0.39 * size, 0, 0.37 * size, 0.04, 0.37 * size);
    for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 6 - ring; i++) {
      const a = (i / (6 - ring)) * Math.PI * 2 + ring * 0.6, tilt = 0.95 - ring * 0.34, len = (0.78 + ring * 0.1) * size;
      const r = Math.sin(tilt) * len * 0.46, up = 0.42 * size + Math.cos(tilt) * len * 0.46;
      k.put('leaf', GREENS[(i + ring) % 3], Math.sin(a) * r, up, Math.cos(a) * r, 0.19 * size, len, 0.05 * size, tilt, a);
    }
  });
}

/** One workplace in the seat's own frame: the chair is at the origin and the desk ahead of it. */
export function workplace(k, color, i) {
  k.put('soft', OAK, 0, 0.74, 0.71, 1.58, 0.07, 0.78);
  for (const x of [-0.68, 0.68]) k.put('box', STEEL, x, 0.37, 0.71, 0.05, 0.7, 0.05).put('box', STEEL, x, 0.03, 0.71, 0.06, 0.05, 0.62);
  k.put('soft', DARK, 0, 1.12, 0.93, 0.78, 0.46, 0.05).put('box', DARK, 0, 0.86, 0.95, 0.06, 0.2, 0.04).put('box', DARK, 0, 0.785, 0.93, 0.26, 0.02, 0.16);
  k.put('box', '#f2f3f6', 0, 0.79, 0.55, 0.46, 0.02, 0.16).put('soft', '#f2f3f6', 0.34, 0.79, 0.55, 0.08, 0.03, 0.12);
  [() => k.put('tube', color, -0.58, 0.83, 0.55, 0.1, 0.13, 0.1), () => plant(k, -0.6, 0.86, 0.34, '#fffaf0', 0.77),
    () => k.put('box', BOOKS[i % 7], -0.56, 0.8, 0.62, 0.26, 0.05, 0.34).put('box', BOOKS[(i + 3) % 7], -0.55, 0.845, 0.62, 0.23, 0.04, 0.3, 0, 0.15),
    () => k.put('tube', DARK, -0.6, 0.79, 0.85, 0.16, 0.03, 0.16).put('box', DARK, -0.6, 0.98, 0.85, 0.025, 0.38, 0.025).put('cone', color, -0.54, 1.17, 0.8, 0.18, 0.12, 0.18, 0.4)][i % 4]();
  if (i % 3 === 0) k.put('box', PAPER, 0.6, 0.785, 0.74, 0.21, 0.015, 0.29, 0, -0.2);
  chair(k, color);
}

export function chair(k, color) {
  k.put('soft', color, 0, 0.47, -0.02, 0.5, 0.1, 0.48).put('soft', color, 0, 0.82, -0.28, 0.46, 0.5, 0.08, -0.08);
  k.put('box', DARK, 0, 0.56, -0.28, 0.07, 0.24, 0.05).put('tube', DARK, 0, 0.27, 0, 0.07, 0.34, 0.07);
  k.put('box', DARK, 0, 0.08, 0, 0.52, 0.05, 0.06).put('box', DARK, 0, 0.08, 0, 0.06, 0.05, 0.52);
}

export function shelf(k, x, z, w, turn = 0) {
  k.at(x, 0, z, turn, () => {
    k.put('box', WOOD, 0, 0.48, 0, w, 0.92, 0.38).put('box', '#fbeed6', 0, 0.48, 0.02, w - 0.1, 0.8, 0.37).put('box', WOOD, 0, 0.48, 0.03, w, 0.05, 0.38).put('box', OAK, 0, 0.96, 0, w + 0.08, 0.06, 0.44);
    const cells = Math.round(w / 0.8);
    for (let c = 1; c < cells; c++) k.put('box', WOOD, -w / 2 + (c * w) / cells, 0.48, 0.03, 0.05, 0.86, 0.38);
    for (let c = 0; c < cells; c++) for (const row of [0, 1]) {
      const left = -w / 2 + (c * w) / cells + 0.1;
      if ((c + row) % 3 === 2) { k.put('soft', '#efe0c4', left + 0.3, 0.12 + row * 0.42 + 0.13, 0.1, 0.5, 0.26, 0.3); continue; }
      for (let i = 0; i < 5; i++) { const h = 0.24 + ((i * 7 + c) % 3) * 0.035; k.put('box', BOOKS[(i * 3 + c * 2 + row) % 7], left + 0.04 + i * 0.095, 0.1 + row * 0.42 + h / 2, 0.12, 0.075, h, 0.22); }
    }
    k.put('ball', '#f5bb4c', w / 2 - 0.35, 1.12, 0, 0.26, 0.26, 0.26);
    plant(k, -w / 2 + 0.3, 0, 0.55, PAPER, 0.98);
  });
}

export function sofaCorner(k, hue) {
  const main = `hsl(${hue}, 55%, 52%)`, deep = `hsl(${hue}, 50%, 44%)`;
  k.at(0.95, 0, 3, Math.PI / 2, () => { // along the side wall, facing the room
    k.put('soft', deep, 0, 0.26, 0, 2.7, 0.3, 0.95).put('soft', main, 0, 0.68, -0.38, 2.7, 0.72, 0.26);
    for (const x of [-1.27, 1.27]) k.put('soft', main, x, 0.46, 0.02, 0.24, 0.52, 0.95);
    for (const x of [-0.58, 0.58]) k.put('soft', main, x, 0.45, 0.08, 1.12, 0.18, 0.76);
    k.put('soft', '#f5bb4c', -0.92, 0.7, -0.12, 0.44, 0.4, 0.16, -0.3).put('soft', PAPER, 0.9, 0.7, -0.12, 0.44, 0.4, 0.16, -0.3);
  });
  k.put('tube', PAPER, 2.7, 0.5, 3, 1.15, 0.06, 1.15).put('tube', WOOD, 2.7, 0.25, 3, 0.12, 0.46, 0.12).put('tube', WOOD, 2.7, 0.04, 3, 0.6, 0.05, 0.6);
  teaSet(k, 2.7, 0.53, 3);
  k.put('tube', '#5b9d77', 2.4, 0.22, 4.35, 0.72, 0.4, 0.72).put('tube', '#e4a13f', 3.6, 0.22, 3.75, 0.72, 0.4, 0.72);
}

/** A tapchan: the low wooden tea platform found in Uzbek courtyards. */
export function tapchan(k, hue) {
  k.at(2.15, 0, 3, 0, () => {
    k.put('box', '#a9713f', 0, 0.38, 0, 2.9, 0.12, 2.5);
    for (const x of [-1.36, 1.36]) for (const z of [-1.16, 1.16]) k.put('box', '#8c5a30', x, 0.45, z, 0.14, 0.9, 0.14).put('ball', '#8c5a30', x, 0.95, z, 0.18, 0.18, 0.18);
    k.put('box', '#8c5a30', 0, 0.82, -1.16, 2.7, 0.07, 0.07).put('box', '#8c5a30', -1.36, 0.82, 0, 0.07, 0.07, 2.3).put('box', '#8c5a30', 1.36, 0.82, 0, 0.07, 0.07, 2.3);
    for (let i = 0; i < 9; i++) k.put('box', '#a9713f', -1.15 + i * 0.287, 0.62, -1.16, 0.05, 0.36, 0.05);
    k.put('soft', `hsl(${hue}, 55%, 52%)`, 0, 0.5, -0.8, 2.5, 0.14, 0.62).put('soft', `hsl(${(hue + 165) % 360}, 48%, 56%)`, -0.98, 0.5, 0.2, 0.6, 0.14, 1.4).put('soft', '#f5bb4c', 0.98, 0.5, 0.2, 0.6, 0.14, 1.4);
    k.put('pill', PAPER, -0.7, 0.66, -0.95, 0.2, 0.26, 0.2, 0, 0, Math.PI / 2).put('pill', '#cf6189', 0.7, 0.66, -0.95, 0.2, 0.26, 0.2, 0, 0, Math.PI / 2);
    k.put('soft', OAK, 0, 0.68, 0.22, 0.95, 0.07, 0.85);
    for (const x of [-0.38, 0.38]) for (const z of [-0.1, 0.54]) k.put('box', WOOD, x, 0.55, z, 0.06, 0.22, 0.06);
    teaSet(k, 0, 0.72, 0.22);
  });
}

function teaSet(k, x, y, z) {
  k.put('ball', '#2b5fb0', x, y + 0.12, z, 0.26, 0.23, 0.26).put('ball', PAPER, x, y + 0.24, z, 0.07, 0.07, 0.07).put('cone', '#2b5fb0', x + 0.16, y + 0.14, z, 0.06, 0.16, 0.06, 0, 0, -0.9);
  for (const [dx, dz] of [[-0.28, 0.1], [0.05, 0.3], [0.2, -0.26]]) k.put('pot', PAPER, x + dx, y + 0.045, z + dz, 0.13, 0.08, 0.13);
  k.put('tube', '#f3dca8', x - 0.12, y + 0.02, z - 0.28, 0.3, 0.04, 0.3).put('ball', '#d99a4a', x - 0.12, y + 0.05, z - 0.28, 0.22, 0.07, 0.22);
}

export function lamp(k, x, z) {
  k.put('tube', DARK, x, 0.03, z, 0.36, 0.04, 0.36).put('tube', DARK, x, 0.85, z, 0.04, 1.65, 0.04).put('cone', '#fff3d8', x, 1.72, z, 0.52, 0.4, 0.52);
}

export function meeting(k, x, z) {
  k.put('box', '#f3dca8', x, 0.75, z, 1.9, 0.08, 1.15).put('tube', '#f3dca8', x - 0.95, 0.75, z, 1.15, 0.08, 1.15).put('tube', '#f3dca8', x + 0.95, 0.75, z, 1.15, 0.08, 1.15);
  for (const dx of [-0.7, 0.7]) k.put('tube', WOOD, x + dx, 0.37, z, 0.34, 0.7, 0.34);
  plant(k, x, z, 0.42, '#c8694a', 0.79);
  for (let i = 0; i < 3; i++) for (const side of [-1, 1]) {
    k.put('box', DARK, x + (i - 1) * 0.98, 0.8, z + side * 0.36, 0.36, 0.02, 0.24).put('box', DARK, x + (i - 1) * 0.98, 0.9, z + side * 0.25, 0.36, 0.22, 0.02, side * 0.25);
    k.at(x + (i - 1) * 0.98, 0, z + side * 1.12, side < 0 ? 0 : Math.PI, () => chair(k, '#3f8f8b'));
  }
}

/** Smaller teams share the building's width; these fill the places where a desk group would stand. */
export const EXTRAS = [
  (k) => { // table tennis
    k.put('box', '#2f6fb0', 0, 0.74, 0, 2.5, 0.06, 1.4).put('box', PAPER, 0, 0.775, 0, 2.5, 0.01, 0.03).put('box', PAPER, 0, 0.85, 0, 0.03, 0.16, 1.5);
    for (const x of [-1, 1]) for (const z of [-0.5, 0.5]) k.put('box', DARK, x, 0.36, z, 0.07, 0.72, 0.07);
    k.put('tube', '#d9534a', 0.7, 0.79, 0.3, 0.2, 0.02, 0.2).put('ball', PAPER, -0.4, 0.81, -0.2, 0.06, 0.06, 0.06);
    plant(k, 1.5, -1.4, 1.1); plant(k, -1.5, 1.3, 0.8, '#5b9d77');
  },
  (k) => { // indoor garden
    k.put('soft', '#c9a27a', 0, 0.2, 0, 2.7, 0.38, 2).put('box', '#5b4334', 0, 0.39, 0, 2.5, 0.03, 1.8);
    [[-0.9, -0.5, 1.2], [0, -0.6, 1.5], [0.9, -0.4, 1.1], [-0.5, 0.4, 0.9], [0.5, 0.45, 1]].forEach(([x, z, s], i) => plant(k, x, z, s, ['#c8694a', PAPER, '#5b9d77'][i % 3], 0.2));
    k.put('soft', WOOD, 0, 0.42, 1.45, 2.2, 0.08, 0.45).put('box', WOOD, -0.9, 0.2, 1.45, 0.1, 0.4, 0.38).put('box', WOOD, 0.9, 0.2, 1.45, 0.1, 0.4, 0.38);
  },
  (k) => { // reading corner
    shelf(k, -0.75, -0.7, 1.6); shelf(k, 0.95, -0.7, 1.6); lamp(k, 1.55, 0.5);
    for (const [x, c, r] of [[-0.75, '#8b6bc4', 0.4], [0.75, '#d96f4e', -0.4]]) k.at(x, 0, 0.75, Math.PI + r, () => k.put('soft', c, 0, 0.32, 0, 0.8, 0.34, 0.76).put('soft', c, 0, 0.68, -0.32, 0.8, 0.6, 0.2));
  },
];

export function tree(k, x, z, s = 1) {
  k.put('tube', '#8c6239', x, 0.6 * s, z, 0.18 * s, 1.2 * s, 0.18 * s);
  [[0, 1.75, 0, 1.5], [-0.42, 1.45, 0.2, 1], [0.45, 1.5, -0.1, 1.05], [0.1, 2.3, 0.05, 1]].forEach(([dx, y, dz, r], i) => k.put('ball', ['#6fb07a', '#5a9f69', '#7fbd84', '#67a974'][i], x + dx * s, y * s, z + dz * s, r * s, r * s, r * s));
}

export function windowPane(k, x, y, z, w, h, turn = 0) {
  k.at(x, y, z, turn, () => {
    k.put('box', '#ffffff', 0, 0, 0, w, h, 0.06).put('box', '#bfe0ef', 0, 0, 0.02, w - 0.12, h - 0.12, 0.05).put('box', '#e2f3f9', -w * 0.18, 0, 0.026, w * 0.12, h - 0.14, 0.05);
    const n = Math.max(2, Math.round(w / 0.8));
    for (let i = 1; i < n; i++) k.put('box', '#ffffff', -w / 2 + (i * w) / n, 0, 0.04, 0.05, h, 0.05);
    k.put('box', '#ffffff', 0, h * 0.18, 0.04, w, 0.05, 0.05).put('box', '#ffffff', 0, -h / 2 - 0.03, 0.08, w + 0.12, 0.06, 0.18);
  });
}
export { PAPER, WOOD, OAK, DARK, STEEL };
