// The demo without a server: the same office and planner run inside the page.
import { demoCommon, demoRoster, demoRuns, demoSchedules, runDemo } from '../server/demo.mjs';
import { Office } from '../server/office.mjs';
import { Planner } from '../server/planner.mjs';

const office = new Office({ loadRoster: demoRoster, loadCommon: () => demoCommon, runs: demoRuns() });
let timer = null, show = () => {};
const publish = () => { timer ??= setTimeout(() => { timer = null; show(structuredClone({ ...office.snapshot(), schedules: planner.list(), demo: true })); }, 80); };
const planner = new Planner({ office, launch: runDemo(office, () => publish), schedules: demoSchedules() });
planner.onChange = publish;
setInterval(() => { if ([office.tick(), planner.tick()].some(Boolean)) publish(); }, 1000);

export function connect({ onState }) { show = onState; publish(); }
export const getRuns = async () => office.runs.slice(-1500);
export async function changeSchedule(method, path, body) {
  const [, id, action] = path.split('/');
  if (method === 'DELETE') planner.remove(id);
  else if (action === 'run') planner.start(id);
  else planner.save(body);
  publish();
}
