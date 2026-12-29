import * as THREE from 'three';

function canvas(w, h, draw, repeat = false) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Ikat rug: diamonds whose edges bleed along the threads. */
export function rug(hue) {
  return canvas(256, 192, (g, w, h) => {
    const bands = [`hsl(${hue} 42% 40%)`, 'hsl(40 60% 90%)', `hsl(${(hue + 165) % 360} 52% 62%)`, `hsl(${hue} 46% 50%)`];
    g.fillStyle = bands[0]; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 2) {
      const mid = Math.abs(((x % 64) - 32) / 32), jag = Math.sin(x * 1.7) * 5 + Math.sin(x * 0.61) * 4;
      [80, 54, 26].forEach((size, i) => {
        const half = (size + jag) * (1 - mid);
        if (half > 1) { g.fillStyle = bands[i + 1]; g.fillRect(x, h / 2 - half, 2, half * 2); }
      });
    }
    g.fillStyle = bands[1]; g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h);
  });
}

export const planks = () => canvas(256, 256, (g, s) => {
  for (let i = 0; i < 8; i++) {
    g.fillStyle = `hsl(34 ${44 + (i * 7) % 8}% ${79 + (i * 5) % 6}%)`; g.fillRect(0, i * 32, s, 32);
    g.fillStyle = 'hsl(31 32% 68%)'; g.fillRect(0, i * 32, s, 1.5); g.fillRect((i * 97) % s, i * 32, 1.5, 32);
  }
}, true);

/** Lines of code. White on dark, so the lamp colour of the screen tints them. */
export const code = () => canvas(128, 80, (g, w, h) => {
  g.fillStyle = '#2c2c2c'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff';
  [[8, 40], [16, 62], [16, 30], [24, 54], [24, 76], [16, 20], [8, 48]].forEach(([x, len], i) => g.fillRect(x, 9 + i * 9.5, len, 4));
});

export const board = (text) => canvas(512, 256, (g, w, h) => {
  g.fillStyle = '#23423d'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#f3efe0'; g.font = "600 52px 'Onest Variable', sans-serif"; g.fillText(text, 34, 76, w - 68);
  g.strokeStyle = 'rgba(243,239,224,.55)'; g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(36, 222); g.lineTo(476, 222); g.stroke();
  ['#f5bb4c', '#8fd6b4', '#f5bb4c', '#f3a58f', '#8fd6b4', '#f5bb4c'].forEach((c, i) => { const v = 34 + ((i * 37) % 70); g.fillStyle = c; g.fillRect(56 + i * 70, 214 - v, 34, v); });
});

export function sign(text, color) {
  const font = "700 64px 'Unbounded Variable', sans-serif";
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = font;
  const w = Math.ceil(probe.measureText(text).width) + 16;
  return { ratio: w / 88, tex: canvas(w, 88, (g) => { g.font = font; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(text, 8, 46); }) };
}
