// Builds the public site into dist/: a landing page and, in dist/demo, the demo that runs in the browser.
// The result is plain files; any web server can host them, also in a subfolder.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NPX } from '../cli/text.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist'), demo = join(out, 'demo');
const copy = (from, to) => cpSync(join(root, from), join(out, to), { recursive: true });

rmSync(out, { recursive: true, force: true });
mkdirSync(demo, { recursive: true });
copy('web', 'demo');
copy('site/source.js', 'demo/source.js');
copy('shared', 'demo/shared');
for (const file of ['office', 'planner', 'demo']) copy(`server/${file}.mjs`, `demo/server/${file}.mjs`);
for (const file of ['three.module.js', 'three.core.js']) copy(`node_modules/three/build/${file}`, `demo/vendor/three/${file}`);
for (const file of ['geometries/RoundedBoxGeometry', 'utils/BufferGeometryUtils', 'controls/OrbitControls', 'renderers/CSS2DRenderer']) copy(`node_modules/three/examples/jsm/${file}.js`, `demo/vendor/three/addons/${file}.js`);
for (const font of ['onest', 'unbounded']) {
  const from = `node_modules/@fontsource-variable/${font}`, css = readFileSync(join(root, from, 'index.css'), 'utf8');
  copy(`${from}/index.css`, `demo/vendor/${font}/index.css`);
  for (const [, file] of css.matchAll(/url\(\.\/(files\/[^)]+)\)/g)) copy(`${from}/${file}`, `demo/vendor/${font}/${file}`);
}
copy('docs/building.jpg', 'building.jpg');
copy('web/icon.svg', 'icon.svg');
const { repository } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const source = String(repository?.url ?? '').replace(/^git\+|\.git$/g, '');
let page = readFileSync(join(root, 'site/index.html'), 'utf8');
page = source ? page.replaceAll('{{source}}', source) : page.replace(/\s*<a [^>]*\{\{source\}\}[^>]*>.*?<\/a>/g, '');
writeFileSync(join(out, 'index.html'), page.replaceAll('{{command}}', NPX));
console.log(`Built ${out}`);
