// Starts the real program with an empty home, sends one hook event through the plugin and looks for it.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const home = mkdtempSync(join(tmpdir(), 'xona-smoke-')), project = join(home, 'shop');
mkdirSync(join(project, '.git'), { recursive: true });
const env = { ...process.env, XONA_HOME: join(home, 'data') };
delete env.XONA_URL;
const run = (...args) => spawn(process.execPath, args, { env, stdio: ['pipe', 'pipe', 'inherit'] });

const app = run(join(root, 'bin', 'xona.mjs'), '--no-open');
let failed = true;
try {
  const url = await new Promise((ok, fail) => {
    let text = '';
    app.stdout.on('data', (d) => { text += d; const found = text.match(/http:\/\/localhost:\d+/); if (found) ok(found[0]); });
    app.on('exit', () => fail(new Error('Xona did not start')));
    setTimeout(() => fail(new Error('Xona did not start in time')), 20_000).unref();
  });
  for (const path of ['/', '/main.js', '/vendor/three/three.module.js', '/vendor/onest/index.css', '/shared/when.mjs', '/v1/runs']) {
    const { status } = await fetch(url + path);
    if (status !== 200) throw new Error(`${path} answered ${status}`);
  }
  const hook = run(join(root, 'adapters', 'claude-code', 'scripts', 'send.mjs'));
  hook.stdin.end(JSON.stringify({ hook_event_name: 'UserPromptSubmit', session_id: 's', cwd: project, prompt: 'private words' }));
  await new Promise((ok) => hook.on('exit', ok));
  const reader = (await fetch(`${url}/v1/stream`)).body.getReader();
  let text = '';
  while (!text.includes('\n\n')) text += new TextDecoder().decode((await reader.read()).value);
  await reader.cancel();
  const office = JSON.parse(text.match(/^data: (.*)$/m)[1]);
  if (!office.rooms.some((r) => r.name === 'shop')) throw new Error('The project did not get its floor');
  if (!office.agents.some((a) => a.kind === 'lead' && a.status === 'thinking')) throw new Error('The session is not shown');
  if (text.includes('private words')) throw new Error('A prompt left the hook');
  failed = false;
  console.log(`ok: ${url}`);
} catch (error) { console.error(error.message); }
app.removeAllListeners('exit');
app.kill();
await new Promise((ok) => (app.exitCode !== null || app.signalCode ? ok() : app.on('exit', ok)));
rmSync(home, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
