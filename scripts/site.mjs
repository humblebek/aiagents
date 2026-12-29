// Builds the public site into dist/: a landing page and, in dist/demo, the demo that runs in the browser.
// The result is plain files; any web server can host them, also in a subfolder.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { NPX } from '../cli/text.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist'), demo = join(out, 'demo');
const copy = (from, to) => cpSync(join(root, from), join(out, to), { recursive: true });

rmSync(out, { recursive: true, force: true });
mkdirSync(demo, { recursive: true });
for (const file of ['style.css', 'icon.svg']) copy(`web/${file}`, `demo/${file}`);
// The browser demo is the same page with another data source, packed into two small files.
const { metafile } = await build({
  entryPoints: [join(root, 'web/main.js')], outdir: demo, bundle: true, minify: true, splitting: true, format: 'esm', target: 'es2022', legalComments: 'eof', metafile: true,
  alias: { 'xona/when': join(root, 'shared/when.mjs') },
  plugins: [{ name: 'source', setup: (b) => b.onResolve({ filter: /^\.\/source\.js$/ }, () => ({ path: join(root, 'site/source.js') })) }],
});
const scripts = Object.keys(metafile.outputs).map((file) => `  <link rel="modulepreload" href="./${basename(file)}">\n`).join('');
writeFileSync(join(demo, 'index.html'), readFileSync(join(root, 'web/index.html'), 'utf8').replace(/ *<script type="importmap">.*?<\/script>\n/, scripts));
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
