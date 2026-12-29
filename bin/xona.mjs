#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { findRoom } from '../adapters/claude-code/scripts/map.mjs';
import { connected, disconnect, manualRemove, refresh } from '../cli/plugin.mjs';
import { sharedAgents } from '../cli/projects.mjs';
import { bold, dim, setup } from '../cli/setup.mjs';
import { command as typed, t } from '../cli/text.mjs';
import { demoCommon, demoRoster, demoRuns, demoSchedules, runDemo } from '../server/demo.mjs';
import { serve } from '../server/http.mjs';
import { launcher } from '../server/launch.mjs';
import { Office } from '../server/office.mjs';
import { Planner } from '../server/planner.mjs';
import { readRoster } from '../server/roster.mjs';
import { createStore } from '../server/store.mjs';

const options = {
  port: { type: 'string' }, project: { type: 'string', multiple: true, default: [] },
  yes: { type: 'boolean', short: 'y' }, 'no-open': { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
};
let args;
try { args = parseArgs({ allowPositionals: true, options }); } catch (error) { console.error(`${error.message}\n\n${t.help}`); process.exit(1); }
const { values, positionals } = args;
const command = values.help ? 'help' : positionals[0] ?? 'start';
const home = process.env.XONA_HOME ?? join(homedir(), '.xona');
const terminal = process.stdin.isTTY && process.stdout.isTTY;

function openBrowser(url) {
  if (values['no-open'] || !process.stdout.isTTY) return;
  const [program, ...rest] = { darwin: ['open'], win32: ['cmd', '/c', 'start', ''] }[process.platform] ?? ['xdg-open'];
  spawn(program, [...rest, url], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

async function start(demo) {
  const store = createStore(demo ? null : home);
  if (!demo) {
    const first = !existsSync(join(home, 'setup.json'));
    // Without a terminal nobody can agree to the plugin, so only --yes may install it.
    if ((first || command === 'setup') && (terminal || values.yes)) await setup({ home, store, yes: values.yes, projects: values.project });
    else if (store.read('setup.json').connected) { if (refresh(home)) console.log(t.updated); }
    else if (terminal) { // perhaps connected by hand since then
      if (connected()) store.write('setup.json', { connected: true });
      else console.log(dim(t.later));
    }
  }
  const known = store.read('rooms.json');
  const office = new Office(demo
    ? { loadRoster: demoRoster, loadCommon: () => demoCommon, runs: demoRuns() }
    : { loadRoster: readRoster, loadCommon: sharedAgents, runs: store.readLines('runs.jsonl'), onRun: (run) => store.append('runs.jsonl', run) });
  const remember = (path) => {
    if (demo || !path || known.includes(path)) return;
    known.push(path);
    store.write('rooms.json', known);
  };
  if (!demo) {
    for (const path of new Set([...known, ...values.project.map((p) => resolve(p))])) {
      if (!existsSync(path)) { console.error(t.missing(path)); continue; }
      const room = findRoom(path);
      office.addRoom(room);
      remember(room.root);
    }
  }

  const wanted = Number(values.port ?? process.env.PORT ?? 0);
  let port = wanted || 4777, publish = () => {};
  const planner = new Planner({
    office,
    launch: demo ? runDemo(office, () => publish) : (...job) => launcher(port)(...job),
    schedules: demo ? demoSchedules() : store.read('schedules.json'),
    persist: (list) => store.write('schedules.json', list),
  });
  for (;; port++) {
    const url = `http://localhost:${port}`;
    try {
      ({ publish } = await serve(office, planner, { port, demo, command: typed, onEvent: (e) => { if (e.room.git) remember(e.room.root); } }));
      if (!demo) store.write('port', port); // the plugin reads this
      console.log(`\n${bold(t.open(url))}${demo ? '  (demo)' : ''}\n${dim(t.stop)}`);
      return openBrowser(url);
    } catch (error) {
      if (error.code !== 'EADDRINUSE') { console.error(error.message); process.exit(1); }
      const other = await fetch(`${url}/v1/hello`, { signal: AbortSignal.timeout(1000) }).then((r) => r.json()).catch(() => null);
      if (other?.app === 'xona' && Boolean(other.demo) === demo) {
        console.log(`\n${bold(t.already(url))}${values.project.length || command === 'setup' ? `\n${t.restart}` : ''}`);
        openBrowser(url);
        process.exit(0);
      }
      if (wanted || port >= 4790) { console.error(t.busy(port)); process.exit(1); }
    }
  }
}

if (['start', 'setup', 'demo'].includes(command)) await start(command === 'demo');
else if (command === 'remove') {
  if (disconnect()) { createStore(home).write('setup.json', { connected: false }); console.log(t.removed(home)); }
  else { console.error(`${t.removeFailed}\n\n  ${manualRemove.join('\n  ')}`); process.exitCode = 1; }
} else {
  console.log(t.help);
  process.exitCode = command === 'help' ? 0 : 1;
}
