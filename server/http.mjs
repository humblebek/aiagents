import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkg = (name) => dirname(fileURLToPath(import.meta.resolve(name)));
const here = dirname(fileURLToPath(import.meta.url));
const MOUNTS = [
  ['/vendor/three/addons/', join(pkg('three'), '..', 'examples', 'jsm')],
  ['/vendor/three/', pkg('three')],
  ['/vendor/onest/', pkg('@fontsource-variable/onest/index.css')],
  ['/vendor/unbounded/', pkg('@fontsource-variable/unbounded/index.css')],
  ['/shared/', join(here, '..', 'shared')],
  ['/', join(here, '..', 'web')],
];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

export function serve(office, planner, { port, demo = false, command = 'xona', onEvent = () => {} }) {
  const clients = new Set();
  let timer = null;
  const frame = () => `event: office\ndata: ${JSON.stringify({ ...office.snapshot(), schedules: planner.list(), demo, command })}\n\n`;
  const publish = () => {
    timer ??= setTimeout(() => {
      timer = null;
      const data = frame();
      for (const res of clients) res.write(data);
    }, 80);
  };

  const server = createServer(async (req, res) => {
    const end = (code, body = '') => { res.writeHead(code).end(body); };
    const json = (value) => { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(value)); };
    const body = async () => {
      if (!req.headers['content-type']?.startsWith('application/json')) throw Object.assign(new Error('JSON only'), { code: 415 });
      let raw = '';
      for await (const chunk of req) if ((raw += chunk).length > 64_000) throw Object.assign(new Error('Too large'), { code: 413 });
      return JSON.parse(raw);
    };
    // Only this machine, and only our own page: any other Origin is a site probing localhost.
    const { host = '', origin } = req.headers;
    if (!LOCAL.test(host) || (origin && origin !== `http://${host}`)) return end(403);
    let path;
    try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return end(400); }

    if (path === '/v1/events' && req.method === 'POST') {
      let event;
      try { event = await body(); } catch (error) { return end(error.code ?? 400); }
      if (office.apply(event)) { onEvent(event); publish(); }
      return end(204);
    }
    if (path.startsWith('/v1/schedules') && req.method !== 'GET') {
      // Schedules start programs, so they are accepted from our own page only.
      if (!origin) return end(403);
      const [, id, action] = path.slice('/v1/schedules'.length).split('/');
      try {
        if (req.method === 'DELETE' && id) planner.remove(id);
        else if (req.method === 'POST' && action === 'run') planner.start(id);
        else if (req.method === 'POST' && !id) planner.save(await body());
        else return end(405);
      } catch (error) { return end(error.code ?? 400, error.message); }
      publish();
      return end(204);
    }
    if (req.method !== 'GET') return end(405);
    if (path === '/v1/hello') return json({ app: 'xona', demo });
    if (path === '/v1/runs') return json(office.runs.slice(-1500));
    if (path === '/v1/stream') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      res.write(frame());
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }
    if (path === '/') path = '/index.html';
    const [prefix, dir] = MOUNTS.find(([p]) => path.startsWith(p));
    const file = normalize(join(dir, path.slice(prefix.length)));
    if (!file.startsWith(dir + sep)) return end(404);
    try { if (!statSync(file).isFile()) return end(404); } catch { return end(404); }
    res.writeHead(200, { 'content-type': `${TYPES[extname(file)] ?? 'application/octet-stream'}; charset=utf-8`, 'cache-control': 'no-cache' });
    createReadStream(file).pipe(res);
  });

  return new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(port, '127.0.0.1', () => {
      planner.onChange = publish;
      setInterval(() => { if ([office.tick(), planner.tick()].some(Boolean)) publish(); }, 1000).unref();
      setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 25_000).unref();
      ok({ server, publish });
    });
  });
}
