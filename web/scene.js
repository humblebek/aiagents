import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import * as F from './furniture.js';
import { agentName, doing, roomName } from './i18n.js';
import * as tex from './textures.js';
import { hueOf, portrait, traits } from './traits.js';

const H = 3.6, SLAB = 0.42, D = 6.4, PER_TOWER = 6;          // floor height, slab, depth, floors in one tower
const PODS_X = 5.4, POD = 3.7, MID = 3.1, SEAT = 1.12;       // where desk groups start, their width, their middle line
const BACK = 1.12, FRONT = 5.5, LIFT_X = -0.98, STREET = D + 2.1; // walking lines
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TEAM = ['#cbbcf0', '#bfe2b6', '#f6d791', '#b8d5f6', '#f5c3b2', '#b4e0da'];
const CHAIRS = ['#8f78d6', '#69ab66', '#dfa436', '#5c91d2', '#dd7a5b', '#4aa79d'];
const LED = { idle: '#4a5070', thinking: '#a99bff', working: '#5fe0b4', waiting: '#ffc24d', done: '#a5f0b4' };
const polar = (azimuth, up) => new THREE.Vector3(Math.sin(azimuth) * Math.cos(up), Math.sin(up), Math.cos(azimuth) * Math.cos(up));
const VIEW = { tower: polar(0.44, 0.23), floor: polar(0.46, 0.68) };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const G = {
  plane: new THREE.PlaneGeometry(1, 1),
  flat: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  ring: new THREE.RingGeometry(0.42, 0.52, 36).rotateX(-Math.PI / 2),
  scroll: new THREE.CylinderGeometry(0.07, 0.07, 0.34, 10).rotateZ(Math.PI / 2),
};

/** Materials that fade between lamplight and an empty office after hours. */
class Lights {
  constructor() { this.list = []; this.level = 0; this.target = 0; }
  add(m) { this.list.push(m); this.paint(); return m; }
  paint() { for (const m of this.list) m.color.setRGB(0.47 + 0.53 * this.level, 0.53 + 0.47 * this.level, 0.7 + 0.3 * this.level); }
  step(dt) {
    if (Math.abs(this.level - this.target) < 0.004) return;
    this.level += (this.target - this.level) * Math.min(1, dt * (calm ? 60 : 3));
    this.paint();
  }
}
const matte = (opts) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...opts });

class Floor {
  constructor(room, index, level, pods, x) {
    Object.assign(this, { key: room.key, level, pods, x, y: level * H, offset: 0, goal: 0, lights: new Lights(), group: new THREE.Group(), trash: [] });
    this.podCount = Math.ceil((room.desks + 1) / 4);
    this.meetX = PODS_X + pods * POD + 1.95;
    this.w = this.meetX + 2.3;
    this.group.position.x = x;
    const { w, group } = this, hue = hueOf(room.key, index), k = new F.Kit();
    const add = (geo, mat, px, py, pz, sx = 1, sy = 1, sz = 1) => {
      const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.scale.set(sx, sy, sz); m.receiveShadow = true; m.userData.room = room.key;
      group.add(m); this.trash.push(mat); return m;
    };
    const wall = `hsl(${hue}, 30%, 90%)`, accent = `hsl(${hue}, 38%, 66%)`, top = H - SLAB;
    // Shell: back wall, side wall with an opening for the lift, slab and slim columns. The other two sides are open.
    k.put('box', wall, w / 2, top / 2, -0.08, w + 0.32, top, 0.16).put('box', accent, -0.08, top / 2, (D - 2.1) / 2, 0.16, top, D - 2.1);
    k.put('box', '#fffdf6', w / 2, -SLAB / 2 - 0.02, D / 2, w + 0.32, SLAB, D + 0.32).put('box', accent, w / 2, -0.06, D + 0.17, w + 0.32, 0.08, 0.03);
    k.put('box', '#fffdf6', w / 2, 0.08, 0.03, w, 0.16, 0.06);

    // Lounge: a sofa on even floors, a tapchan on odd ones.
    level % 2 ? F.tapchan(k, hue) : F.sofaCorner(k, hue);
    F.shelf(k, 2.6, 0.26, 2.6); F.lamp(k, 0.55, 0.6); F.plant(k, 0.5, 4.75, 1.15); F.plant(k, 4.75, 0.55, 1.2, '#5b9d77');
    k.put('box', F.WOOD, 2.5, 1.95, 0.03, 1.5, 0.95, 0.06).put('box', F.PAPER, 2.5, 1.95, 0.05, 1.38, 0.83, 0.05);
    k.put('tube', accent, 2.85, 2, 0.075, 0.46, 0.03, 0.46, Math.PI / 2).put('box', '#2f5c7a', 2.2, 1.85, 0.08, 0.36, 0.4, 0.02).put('box', '#f5bb4c', 2.42, 1.65, 0.09, 0.7, 0.13, 0.02);

    // Desk groups on coloured rugs, or something pleasant where the team is small.
    for (let p = 0; p < pods; p++) {
      const cx = PODS_X + (p + 0.5) * POD;
      F.windowPane(k, cx, 1.72, 0.02, 2.7, 1.5);
      if (p >= this.podCount) { k.at(cx, 0, MID, 0, () => F.EXTRAS[(level + p) % F.EXTRAS.length](k)); continue; }
      k.put('box', TEAM[p % 6], cx, 0.02, MID, 3.5, 0.03, 3.7).put('box', CHAIRS[p % 6], cx, 1, MID, 3.1, 0.34, 0.04);
      for (let i = 0; i < 4; i++) { const s = this.seat('agent', p * 4 + i); k.at(s.x, 0, s.z, s.turn, () => F.workplace(k, CHAIRS[p % 6], p * 4 + i)); }
      if (p) F.plant(k, PODS_X + p * POD, 0.5, 0.95);
    }
    // Meeting table where the leads sit, in front of a slatted wall and the blackboard.
    const mx = this.meetX;
    k.put('box', '#bcdcd8', mx, 0.02, MID, 3.9, 0.03, 3.7);
    F.meeting(k, mx, MID);
    for (let i = 0; i < 20; i++) k.put('box', i % 2 ? '#d3a573' : '#c99a68', mx - 1.9 + i * 0.2, top / 2, 0.04, 0.12, top, 0.08);
    k.put('box', F.WOOD, mx, 1.95, 0.1, 2.3, 1.2, 0.06); F.plant(k, w - 0.45, 0.6, 1.25); F.plant(k, w - 0.5, D - 0.75, 1);
    k.put('tube', F.DARK, PODS_X - 0.15, 2.45, 0.05, 0.5, 0.06, 0.5, Math.PI / 2).put('tube', F.PAPER, PODS_X - 0.15, 2.45, 0.08, 0.42, 0.04, 0.42, Math.PI / 2);
    k.put('box', F.DARK, PODS_X - 0.15, 2.52, 0.11, 0.025, 0.16, 0.02).put('box', F.DARK, PODS_X - 0.09, 2.45, 0.11, 0.13, 0.025, 0.02);
    // This floor's piece of the lift shaft.
    for (const dx of [-0.72, 0.72]) for (const dz of [-0.72, 0.72]) k.put('box', '#8d93a8', LIFT_X + dx, H / 2 - SLAB, FRONT + dz, 0.07, H, 0.07);
    for (const dz of [-0.72, 0.72]) k.put('box', '#8d93a8', LIFT_X, -SLAB / 2, FRONT + dz, 1.5, 0.1, 0.07);

    this.geo = k.geometry();
    const post = new F.Kit().put('tube', '#fffdf6', w - 0.08, top / 2, D - 0.08, 0.16, top, 0.16).geometry();
    this.post = add(post, matte({ vertexColors: true }), 0, 0, 0); this.trash.push(post);
    const body = add(this.geo, this.lights.add(matte({ vertexColors: true })), 0, 0, 0); body.castShadow = true;
    const wood = tex.planks(); wood.repeat.set(w / 5, D / 5);
    add(G.flat, this.lights.add(matte({ map: wood })), w / 2, 0.004, D / 2, w, 1, D);
    add(G.flat, this.lights.add(matte({ map: tex.rug(hue) })), 2.35, 0.03, MID, 3.9, 1, 3.3);
    add(G.plane, this.lights.add(matte({ map: tex.board(roomName(room)) })), mx, 1.95, 0.14, 2.16, 1.06);
    const { tex: label, ratio } = tex.sign(roomName(room), '#1d2130');
    add(G.plane, new THREE.MeshBasicMaterial({ map: label, transparent: true, toneMapped: false }), 0.3 + (0.46 * ratio) / 2, -SLAB / 2 - 0.05, D + 0.19, 0.46 * ratio, 0.46);
    this.#screens();
  }

  #screens() {
    const n = this.podCount * 4, m = new THREE.Matrix4();
    this.screenMat = new THREE.MeshBasicMaterial({ map: tex.code(), toneMapped: false });
    this.screens = new THREE.InstancedMesh(G.plane, this.screenMat, n);
    for (let i = 0; i < n; i++) {
      const s = this.seat('agent', i), face = s.turn ? 1 : -1; // towards the person
      m.makeRotationY(face > 0 ? 0 : Math.PI).scale(V(0.7, 0.38, 1)).setPosition(s.x, 1.12, s.z - face * 0.9);
      this.screens.setMatrixAt(i, m); this.screens.setColorAt(i, new THREE.Color(LED.idle));
    }
    this.screens.userData.room = this.key; this.group.add(this.screens); this.trash.push(this.screenMat, this.screens);
  }

  screen(i, status) { if (i < this.screens.count) { this.screens.setColorAt(i, new THREE.Color(LED[status])); this.screens.instanceColor.needsUpdate = true; } }

  /** Seats in floor coordinates. Desk groups hold four, back to back; leads sit around the table. */
  seat(kind, i) {
    if (kind === 'lead') {
      const row = Math.floor(i / 3) % 2, extra = Math.floor(i / 6);
      return { x: this.meetX + ((i % 3) - 1) * 0.98 + extra * 0.3, z: MID + (row ? 1 : -1) * (SEAT + extra * 0.5), turn: row ? Math.PI : 0 };
    }
    const p = Math.floor(i / 4), k = i % 4;
    return { x: PODS_X + (p + 0.5) * POD + (k % 2 ? 0.82 : -0.82), z: MID + (k < 2 ? -SEAT : SEAT), turn: k < 2 ? 0 : Math.PI };
  }

  step(dt) {
    this.lights.step(dt);
    this.offset += (this.goal - this.offset) * (calm ? 1 : 1 - Math.exp(-dt * 5));
    this.group.position.y = this.y + this.offset;
    this.group.visible = Math.abs(this.offset) < 17;
  }
  dispose() { this.group.removeFromParent(); this.geo.dispose(); for (const t of this.trash) { t.map?.dispose(); t.dispose(); } }
}

class Person {
  constructor(agent, onPick) {
    this.id = agent.id;
    this.lights = new Lights(); this.lights.level = 1;
    this.mat = this.lights.add(matte({ vertexColors: true }));
    const t = traits(agent), k = new F.Kit();
    this.root = new THREE.Group(); this.rig = new THREE.Group(); this.root.add(this.rig);
    this.geos = [];
    const part = (parent, x, y, z) => {
      const geo = k.geometry(), pivot = new THREE.Mesh(geo, this.mat); pivot.position.set(x, y, z); pivot.castShadow = true;
      this.geos.push(geo); parent.add(pivot); return pivot;
    };
    k.put('pill', t.cloth, 0, 0.7, 0, 0.46, 0.37, 0.38).put('tube', t.skin, 0, 1.03, 0, 0.15, 0.12, 0.15);
    if (t.lead) k.put('box', F.PAPER, 0, 0.88, 0.17, 0.13, 0.2, 0.04).put('box', '#c0392f', 0, 0.84, 0.195, 0.05, 0.2, 0.02);
    part(this.rig, 0, 0, 0);
    this.legs = [-0.11, 0.11].map((x) => { k.put('pill', '#454b6b', 0, -0.17, 0, 0.17, 0.2, 0.17).put('soft', '#2b2f45', 0, -0.36, 0.05, 0.16, 0.1, 0.26); return part(this.rig, x, 0.46, 0); });
    this.arms = [-0.27, 0.27].map((x) => { k.put('pill', t.cloth, 0, -0.13, 0, 0.14, 0.17, 0.14).put('ball', t.skin, 0, -0.33, 0, 0.13, 0.13, 0.13); return part(this.rig, x, 0.92, 0); });
    k.put('ball', t.skin, 0, 0.17, 0, 0.5, 0.52, 0.48).put('ball', '#2b2433', -0.09, 0.17, 0.225, 0.055, 0.065, 0.04).put('ball', '#2b2433', 0.09, 0.17, 0.225, 0.055, 0.065, 0.04);
    k.put('dome', t.hair, 0, 0.2, -0.025, 0.56, 0.52, 0.54, -0.28);
    if (t.style === 1) k.put('soft', t.hair, 0, 0.08, -0.15, 0.54, 0.44, 0.26);
    if (t.style === 2) k.put('ball', t.hair, 0, 0.5, -0.1, 0.24, 0.24, 0.24);
    if (t.style === 3) for (const [x, y, z] of [[-0.2, 0.32, 0.05], [0.2, 0.32, 0.05], [0, 0.4, 0.08], [-0.18, 0.28, -0.17], [0.18, 0.28, -0.17], [0, 0.4, -0.14]]) k.put('ball', t.hair, x, y, z, 0.26, 0.26, 0.26);
    if (t.glasses) k.put('box', '#2b2f45', 0, 0.18, 0.245, 0.3, 0.02, 0.02).put('box', '#2b2f45', -0.09, 0.14, 0.245, 0.13, 0.02, 0.02).put('box', '#2b2f45', 0.09, 0.14, 0.245, 0.13, 0.02, 0.02);
    if (t.lead) { // a do'ppi for the lead
      k.put('box', '#191d33', 0, 0.44, -0.03, 0.4, 0.17, 0.4);
      for (const [x, z, a] of [[0, 0.175, 0], [0, -0.235, 0], [0.205, -0.03, 1.57], [-0.205, -0.03, 1.57]]) for (const s of [-0.1, 0.1]) k.put('ball', '#fbf6ea', x + (a ? 0 : s), 0.45, z + (a ? s : 0), a ? 0.02 : 0.1, 0.11, a ? 0.1 : 0.02);
    }
    this.head = part(this.rig, 0, 1.06, 0);

    this.ringMat = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false });
    this.ring = new THREE.Mesh(G.ring, this.ringMat); this.ring.position.y = 0.06; this.root.add(this.ring);
    const el = this.el = document.createElement('div'); el.className = 'pin';
    const face = document.createElement('button'); face.type = 'button'; face.tabIndex = -1; face.className = 'face'; face.append(portrait(agent)); face.onclick = () => onPick(agent.id);
    this.say = document.createElement('p'); this.nameEl = document.createElement('b'); this.doEl = document.createElement('span');
    this.say.append(this.nameEl, this.doEl); el.append(this.say, face);
    this.tag = new CSS2DObject(el); this.tag.center.set(0.5, 1); this.tag.position.set(0, 1.78, 0); this.root.add(this.tag);
    this.root.traverse((o) => { o.userData.agent = agent.id; });
    this.pose = { arm: 0, head: 0, lean: 0, sit: 1 };
    this.phase = Math.random() * 6; this.path = []; this.base = V(0, 0, 0); this.turn = 0;
  }

  place({ x, y, z, turn }) { this.path = []; this.base.set(x, y, z); this.turn = turn; this.root.rotation.y = turn; }

  step(dt, time, floor, picked) {
    const p = this.base;
    const walking = this.path.length > 0;
    let riding = false;
    if (walking) {
      let left = this.speed * dt;
      while (left > 0 && this.path.length) {
        const to = this.path[0], way = V(to.x - p.x, to.y - p.y, to.z - p.z), dist = way.length();
        riding = Math.abs(way.y) > 0.01;
        if (dist <= left) { p.set(to.x, to.y, to.z); left -= dist; this.path.shift(); } else {
          p.addScaledVector(way, left / dist); left = 0;
          this.heading = riding ? Math.PI / 2 : Math.atan2(way.x, way.z);
        }
      }
    }
    this.riding = riding;
    let turn = (this.path.length ? this.heading : this.turn) - this.root.rotation.y;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    this.root.rotation.y += turn * Math.min(1, dt * 10);
    this.root.position.set(p.x, p.y + (walking ? 0 : floor.offset), p.z);

    const s = riding ? 'ride' : walking ? 'walk' : this.status, t = calm ? 0 : time + this.phase, k = Math.min(1, dt * 7), q = this.pose;
    const goal = {
      ride: { arm: 0, head: 0, lean: 0, sit: 0 }, walk: { arm: 0, head: 0, lean: 0.06, sit: 0 }, idle: { arm: -1.05, head: 0.6, lean: 0.3, sit: 1 },
      thinking: { arm: -0.5, head: -0.16, lean: -0.05, sit: 1 }, working: { arm: -1.25, head: 0.12, lean: 0.1, sit: 1 },
      waiting: { arm: -0.3, head: -0.2, lean: 0, sit: 0 }, done: { arm: -2.7, head: -0.2, lean: 0, sit: 0 },
    }[s];
    for (const key in q) q[key] += (goal[key] - q[key]) * k;
    const typing = s === 'working' && this.kind !== 'read' && this.kind !== 'web', swing = s === 'walk' ? Math.sin(t * 11) : 0;
    this.rig.position.y = q.sit * 0.14 + (s === 'done' ? Math.abs(Math.sin(t * 6)) * 0.12 : s === 'walk' ? Math.abs(swing) * 0.05 : s === 'idle' ? Math.sin(t * 1.4) * 0.012 : 0);
    this.rig.rotation.x = q.lean;
    this.head.rotation.x = q.head;
    this.head.rotation.y = s === 'thinking' ? Math.sin(t * 0.9) * 0.4 : s === 'working' && !typing ? Math.sin(t * 2.2) * 0.22 : 0;
    this.arms[0].rotation.x = q.arm + (typing ? Math.sin(t * 17) * 0.12 : 0) + swing * 0.7;
    this.arms[1].rotation.x = (s === 'waiting' ? -2.9 + Math.sin(t * 5) * 0.15 : q.arm) + (typing ? Math.cos(t * 15) * 0.12 : 0) - swing * 0.7;
    this.legs[0].rotation.x = -1.35 * q.sit - swing * 0.6; this.legs[1].rotation.x = -1.35 * q.sit + swing * 0.6;
    this.ring.visible = picked || s === 'waiting';
    if (this.ring.visible) {
      const f = calm || s !== 'waiting' ? 0.15 : (time * 0.8) % 1;
      this.ringMat.color.set(s === 'waiting' ? '#f0a020' : '#2b50c8'); this.ring.scale.setScalar(1 + f * 0.9); this.ringMat.opacity = 1 - f;
    }
    this.lights.target = walking ? 1 : floor.lights.target;
    this.lights.step(dt);
  }
  dispose() { this.el.remove(); this.root.removeFromParent(); this.mat.dispose(); this.ringMat.dispose(); this.geos.forEach((g) => g.dispose()); }
}

export class OfficeScene {
  constructor(canvas, labels, { onRoom, onAgent }) {
    Object.assign(this, { canvas, onRoom, onAgent, floors: new Map(), people: new Map(), towers: [], papers: [], focusKey: null, picked: null });
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.labels = new CSS2DRenderer({ element: labels });
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#e8d9c4', 2.3));
    this.sun = new THREE.DirectionalLight('#fff0d6', 1.7); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03; this.sun.shadow.intensity = 0.55;
    this.scene.add(this.sun, this.sun.target);
    this.camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 1, 500);
    this.controls = new OrbitControls(this.camera, canvas);
    // The back and side walls stay behind the furniture at every allowed angle.
    Object.assign(this.controls, { enableDamping: !calm, minPolarAngle: 0.35, maxPolarAngle: 1.45, minAzimuthAngle: 0.04, maxAzimuthAngle: 1.3, minZoom: 0.1, maxZoom: 6, screenSpacePanning: true });
    this.controls.enableZoom = window.top === window; // inside another page the wheel belongs to that page
    this.controls.addEventListener('start', () => { this.goal = null; this.manual = true; });
    this.scrollMat = new THREE.MeshBasicMaterial({ color: '#e0a93c', toneMapped: false });
    this.#listen();
    new ResizeObserver(() => this.#resize()).observe(canvas.parentElement);
    this.#resize();
    let last = performance.now();
    this.renderer.setAnimationLoop((now) => { const dt = Math.min(0.1, (now - last) / 1000); last = now; this.#frame(dt, now / 1000); });
  }

  #resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false); this.labels.setSize(w, h);
    this.camera.left = (-10 * w) / h; this.camera.right = (10 * w) / h; this.camera.updateProjectionMatrix();
    if (this.floors.size && !this.manual) this.look(this.focusKey, true);
  }

  #listen() {
    const ray = new THREE.Raycaster(), at = new THREE.Vector2(), el = this.canvas;
    const hit = (e) => {
      const r = el.getBoundingClientRect();
      at.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
      ray.setFromCamera(at, this.camera);
      const seen = [...[...this.floors.values()].map((f) => f.group), ...[...this.people.values()].map((p) => p.root)].filter((g) => g.visible);
      return ray.intersectObjects(seen, true).map((x) => x.object.userData).find((d) => d.room || d.agent) ?? {};
    };
    let down = null;
    el.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    el.addEventListener('pointerup', (e) => {
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) {
        const { agent, room } = hit(e);
        if (agent) this.onAgent(agent); else if (room && room !== this.focusKey) this.onRoom(room);
      }
      down = null;
    });
    let queued = false;
    el.addEventListener('pointermove', (e) => {
      if (e.buttons || queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; const h = hit(e); this.hover = h.agent; el.style.cursor = h.agent || (h.room && h.room !== this.focusKey) ? 'pointer' : ''; });
    });
    el.addEventListener('pointerleave', () => { this.hover = null; });
  }

  #layout(rooms) {
    const podsOf = (r) => Math.max(2, Math.ceil((r.desks + 1) / 4));
    const signature = JSON.stringify(rooms.map((r) => [r.key, roomName(r), podsOf(r)]));
    if (signature === this.signature) return false;
    this.signature = signature;
    const lit = new Map([...this.floors].map(([key, f]) => [key, f.lights.level]));
    for (const f of this.floors.values()) f.dispose();
    for (const t of this.towers) { t.group.removeFromParent(); t.trash.forEach((d) => d.dispose()); }
    this.floors = new Map(); this.towers = [];
    let x = 0;
    for (let start = 0; start < rooms.length; start += PER_TOWER) {
      const part = rooms.slice(start, start + PER_TOWER), pods = Math.max(...part.map(podsOf));
      const floors = part.map((room, level) => {
        const f = new Floor(room, start + level, level, pods, x);
        f.lights.level = lit.get(room.key) ?? 0; f.lights.paint();
        this.floors.set(room.key, f); this.scene.add(f.group);
        return f;
      });
      const tower = this.#tower(x, floors); floors.forEach((f) => { f.tower = tower; });
      this.towers.push(tower); x += floors[0].w + 8;
    }
    const box = this.#bounds(null), c = box.getCenter(V()), r = box.getSize(V()).length() / 2 + 4;
    this.sun.target.position.copy(c); this.sun.position.copy(c).add(V(0.55, 0.62, 1).normalize().multiplyScalar(r * 2));
    Object.assign(this.sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: r * 4 }); this.sun.shadow.camera.updateProjectionMatrix();
    return true;
  }

  /** Everything of a building that is not a floor: grounds, roof terrace and the lift cabin. */
  #tower(x, floors) {
    const { w } = floors[0], group = new THREE.Group(), trash = [];
    group.position.x = x; this.scene.add(group);
    const mesh = (kit, parent, shadow = true, mat = matte({ vertexColors: true })) => {
      const geo = kit.geometry(), m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.castShadow = shadow; parent.add(m); trash.push(geo, m.material); return m;
    };
    const k = new F.Kit(), y = -SLAB;
    k.put('soft', '#cfe3bd', w / 2 - 0.4, y - 0.2, D / 2 + 0.7, w + 7.5, 0.34, D + 7.4).put('soft', '#efe8d8', w / 2 - 0.9, y - 0.12, STREET, w + 5.4, 0.28, 1.9);
    k.put('box', '#efe8d8', LIFT_X, y - 0.11, FRONT + 0.6, 2, 0.26, 3.4);
    for (let i = 0; i < 7; i++) k.put('box', '#ddd3bd', -1.6 + (i * (w + 2)) / 6, y + 0.025, STREET, 0.05, 0.01, 1.8);
    k.at(0, y, 0, 0, () => {
      F.tree(k, w + 2.2, 1.4, 1.5); F.tree(k, w + 2.3, 4.7, 1.15); F.tree(k, -3.1, 1.6, 1.35); F.tree(k, -3.2, 4.4, 1);
      for (let i = 0; i < 5; i++) k.put('ball', i % 2 ? '#6fb07a' : '#7fbd84', w * 0.3 + i * (w * 0.15), 0.2, D + 0.72, 1.1, 0.62, 0.6);
      k.put('soft', F.WOOD, w * 0.62, 0.45, STREET + 1.35, 1.9, 0.08, 0.5).put('box', F.DARK, w * 0.62 - 0.7, 0.22, STREET + 1.35, 0.08, 0.42, 0.4).put('box', F.DARK, w * 0.62 + 0.7, 0.22, STREET + 1.35, 0.08, 0.42, 0.4);
    });
    const land = mesh(k, group);

    const roof = new THREE.Group(), r = new F.Kit(); group.add(roof);
    r.put('box', '#fffdf6', w / 2, -0.2, D / 2, w + 0.5, 0.4, D + 0.5).put('box', '#e9dfc9', w / 2, 0.02, D / 2, w, 0.05, D);
    for (const [px, pz, pw, pd] of [[w / 2, 0, w + 0.5, 0.16], [w / 2, D, w + 0.5, 0.16], [w, D / 2, 0.16, D], [0, D / 2, 0.16, D]]) r.put('box', '#fffdf6', px, 0.22, pz, pw, 0.44, pd);
    for (let i = 0; i < 4; i++) r.put('box', '#34558f', w - 2 - i * 1.75, 0.62, 2, 1.55, 0.06, 2.1, 0.45).put('box', F.STEEL, w - 2 - i * 1.75, 0.3, 1.6, 0.08, 0.55, 0.08);
    r.put('soft', '#c9a27a', 2.2, 0.28, 1.3, 3, 0.46, 1.1);
    for (let i = 0; i < 4; i++) F.plant(r, 1.15 + i * 0.72, 1.3, 1, '#c8694a', 0.2);
    r.put('tube', F.WOOD, 5.6, 1.1, 3.6, 0.08, 2.2, 0.08).put('cone', '#e8795a', 5.6, 2.25, 3.6, 2.7, 0.42, 2.7).put('tube', F.PAPER, 5.6, 0.6, 3.6, 1.1, 0.06, 1.1);
    for (const [dx, dz, c] of [[-1, 0.2, '#5b9d77'], [1, 0.1, '#f5bb4c'], [0.1, 1, '#4b86c9']]) r.put('tube', c, 5.6 + dx, 0.25, 3.6 + dz, 0.5, 0.42, 0.5);
    F.tree(r, w * 0.55, 4.4, 0.75);
    r.put('soft', '#fffdf6', LIFT_X, 0.35, FRONT, 1.9, 1.1, 1.9);
    // The roof stays out of the shadow pass: it would only darken the open rooms below.
    mesh(r, roof, false);

    const cabin = new THREE.Group(), c = new F.Kit(); group.add(cabin);
    c.put('box', '#f5bb4c', 0, 0.02, 0, 1.3, 0.08, 1.3).put('box', '#fffdf6', 0, 2.3, 0, 1.3, 0.08, 1.3).put('box', '#fff3d2', 0, 1.15, -0.62, 1.3, 2.25, 0.05);
    for (const dx of [-0.62, 0.62]) c.put('box', '#8d93a8', dx, 1.15, 0.62, 0.05, 2.25, 0.05);
    mesh(c, cabin, false); cabin.position.set(LIFT_X, 0, FRONT);
    return { x, w, floors, group, land, roof, cabin, trash, offset: 0, goal: 0, top: floors.length * H };
  }

  #bounds(floor) {
    const box = new THREE.Box3();
    if (floor) return box.set(V(floor.x - 1.9, floor.y - SLAB, 0), V(floor.x + floor.w, floor.y + H * 0.82, D));
    for (const t of this.towers) { box.expandByPoint(V(t.x - 3.4, -SLAB, 0)); box.expandByPoint(V(t.x + t.w + 2.6, t.top + 1.9, D + 2.6)); }
    return box;
  }

  #spot(a) {
    const f = this.floors.get(a.at), s = f.seat(a.kind, a.seat);
    return { x: f.x + s.x, y: f.y, z: s.z, turn: s.turn };
  }

  /** From a chair to the lift: behind the desks, through the gap by the lounge, along the front. */
  #exit(f, from) {
    const back = from.z < MID, lane = back ? BACK : FRONT, gap = f.x + PODS_X - 0.4;
    return [
      { x: from.x, z: lane }, ...(back ? [{ x: gap, z: BACK }, { x: gap, z: FRONT }] : []), { x: f.x + LIFT_X, z: FRONT },
    ].map((q) => ({ ...q, y: f.y }));
  }

  #walk(p, fromKey, to, end) {
    const A = this.floors.get(fromKey), B = this.floors.get(to), path = [];
    const lift = (f, y) => ({ x: f.x + LIFT_X, y, z: FRONT });
    if (A === B) path.push({ x: p.base.x, y: B.y, z: FRONT }, { x: end.x, y: B.y, z: FRONT });
    else {
      if (A) {
        path.push(...this.#exit(A, p.base));
        if (A.tower !== B.tower) path.push(lift(A, 0), { x: A.x + LIFT_X, y: 0, z: STREET }, { x: B.x + LIFT_X, y: 0, z: STREET }, lift(B, 0));
      } else path.push(lift(B, 0));
      path.push(lift(B, B.y), ...this.#exit(B, end).reverse().slice(1));
    }
    path.push(end);
    let length = 0, prev = p.base;
    for (const q of path) { length += Math.hypot(q.x - prev.x, q.y - prev.y, q.z - prev.z); prev = q; }
    p.path = path; p.turn = end.turn; p.speed = Math.max(3.6, length / 6.5);
  }

  update(state) {
    const moved = this.#layout(state.rooms), seen = new Set();
    for (const f of this.floors.values()) {
      f.lights.target = state.agents.some((a) => a.at === f.key && a.status !== 'idle') ? 1 : 0;
      for (let i = 0; i < f.screens.count; i++) f.screen(i, 'idle');
    }
    for (const a of state.agents) {
      seen.add(a.id);
      const spot = this.#spot(a);
      let p = this.people.get(a.id);
      if (!p) {
        p = new Person(a, this.onAgent); this.people.set(a.id, p); this.scene.add(p.root);
        if (this.ready && !calm && (a.guest || a.kind === 'lead')) { // newcomers come in from the street
          const f = this.floors.get(a.at);
          p.base.set(f.x - 1.5, 0, STREET); this.#walk(p, null, a.at, spot);
        } else p.place(spot);
      } else if (moved || (calm && (p.at !== a.at || p.seat !== a.seat))) p.place(spot);
      else if (p.at !== a.at || p.seat !== a.seat) this.#walk(p, p.at, a.at, spot);
      if (this.ready && a.lead && p.status) {
        if (p.status === 'idle' && a.status !== 'idle') this.#hand(a.lead, a.id);
        if (p.status !== 'done' && a.status === 'done') this.#hand(a.id, a.lead);
      }
      Object.assign(p, { at: a.at, seat: a.seat, status: a.status, kind: a.tool?.kind });
      p.el.dataset.status = a.status; p.nameEl.textContent = agentName(a); p.doEl.textContent = a.status === 'idle' ? '' : doing(a);
      if (a.kind !== 'lead') this.floors.get(a.at).screen(a.seat, a.status);
    }
    for (const [id, p] of this.people) if (!seen.has(id)) { p.dispose(); this.people.delete(id); }
    if (moved && !this.floors.has(this.focusKey)) this.focusKey = null;
    if (moved) this.#open(!this.ready);
    if (moved && !this.manual) this.look(this.focusKey, !this.ready);
    this.ready = true;
  }

  /** A scroll flies between the lead and a helper when work is handed over. */
  #hand(from, to) {
    if (calm || !this.people.has(from) || !this.people.has(to)) return;
    const mesh = new THREE.Mesh(G.scroll, this.scrollMat); this.scene.add(mesh);
    this.papers.push({ mesh, from, to, t: 0 });
  }

  /** Slides the other storeys away and leaves the chosen floor on its own. */
  #open(instant) {
    const focus = this.floors.get(this.focusKey);
    for (const t of this.towers) {
      for (const f of t.floors) {
        f.goal = !focus || f === focus ? 0 : f.tower === focus.tower && f.level > focus.level ? 18 : -18;
        f.post.visible = !focus;
        if (instant) f.offset = f.goal;
      }
      t.goal = focus ? 18 : 0; if (instant) t.offset = t.goal;
    }
  }

  look(key, instant = false) {
    this.focusKey = key; this.manual = false;
    this.#open(instant);
    const focus = this.floors.get(key), view = focus ? VIEW.floor : VIEW.tower;
    const box = this.#bounds(focus), target = box.getCenter(V());
    const right = V().crossVectors(V(0, 1, 0), view).normalize(), up = V().crossVectors(view, right);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      const v = V(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(target), x = v.dot(right), y = v.dot(up);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    const zoom = Math.min((this.camera.right * 2) / (x1 - x0), 20 / (y1 - y0)) * 0.95;
    this.goal = { target, position: target.clone().addScaledVector(view, 160), zoom };
    if (instant || calm) this.#ease(1);
  }
  zoom(by) { this.goal = null; this.manual = true; this.camera.zoom = THREE.MathUtils.clamp(this.camera.zoom * by, 0.1, 6); this.camera.updateProjectionMatrix(); }

  #ease(k) {
    const { target, position, zoom } = this.goal;
    this.controls.target.lerp(target, k); this.camera.position.lerp(position, k);
    this.camera.zoom += (zoom - this.camera.zoom) * k; this.camera.updateProjectionMatrix();
    if (k === 1 || Math.abs(zoom - this.camera.zoom) + this.controls.target.distanceTo(target) < 0.005) this.goal = null;
  }

  #frame(dt, time) {
    if (!this.canvas.clientWidth) return; // another tab of the page is open
    if (this.goal) this.#ease(1 - Math.exp(-dt * 5));
    this.controls.update();
    for (const f of this.floors.values()) f.step(dt);
    const focus = this.floors.get(this.focusKey);
    this.labels.domElement.classList.toggle('near', Boolean(focus));
    for (const t of this.towers) {
      t.offset += (t.goal - t.offset) * (calm ? 1 : 1 - Math.exp(-dt * 5));
      t.roof.position.y = t.top - SLAB + 0.4 + t.offset; t.roof.visible = t.offset < 17; t.land.position.y = -t.offset; t.land.visible = t.offset < 17;
    }
    for (const p of this.people.values()) {
      const f = this.floors.get(p.at), hidden = focus && (p.path.length ? Math.abs(p.base.y - focus.y) > 1.5 || Math.abs(p.base.x - focus.x - focus.w / 2) > focus.w / 2 + 2.5 : f !== focus);
      p.step(dt, time, f, p.id === this.picked);
      p.root.visible = !hidden;
      if (p.riding) f.tower.cabin.position.y = p.base.y;
      p.tag.visible = !hidden && (focus ? p.at === focus.key : p.status !== 'idle' || p.id === this.picked || p.id === this.hover);
      p.el.classList.toggle('open', p.id === this.hover || p.id === this.picked);
    }
    for (const t of this.towers) t.cabin.visible = !focus || (focus.tower === t && Math.abs(t.cabin.position.y - focus.y) < 1.5);
    this.papers = this.papers.filter((s) => {
      const a = this.people.get(s.from)?.root.position, b = this.people.get(s.to)?.root.position;
      s.t += dt / 1.1;
      if (!a || !b || s.t >= 1) { s.mesh.removeFromParent(); return false; }
      s.mesh.position.lerpVectors(a, b, s.t); s.mesh.position.y += 1.4 + Math.sin(s.t * Math.PI) * 0.9; s.mesh.rotation.y = s.t * 9;
      return true;
    });
    this.renderer.render(this.scene, this.camera); this.labels.render(this.scene, this.camera);
  }
}
