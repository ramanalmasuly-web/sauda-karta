// Сайттың жергілікті сервері. Тек осы компьютерден ашылады.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { refreshAll } from './scripts/refresh.mjs';
import { writeJson } from './scripts/build.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 4173;
const url = `http://localhost:${PORT}`;
const openBrowser = process.argv.includes('--open');
const DAY = 24 * 3600e3;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json','.png': 'image/png', '.svg': 'image/svg+xml' };
const STATIC = { '/vendor/leaflet/': 'node_modules/leaflet/dist/', '/vendor/cluster/': 'node_modules/leaflet.markercluster/dist/', '/': 'public/' };
const status = { running: false, message: '', errors: [] };

async function refresh() {
  if (status.running) return;
  Object.assign(status, { running: true, errors: [] });
  try { status.errors = await refreshAll((m) => { status.message = m; console.log(m); }); }
  catch (e) { status.errors = [e.message]; }
  status.running = false;
}
const age = () => { try { return Date.now() - Date.parse(JSON.parse(fs.readFileSync(path.join(root, 'data/places.json'), 'utf8')).updated); } catch { return Infinity; } };

const send = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(typeof obj === 'string' ? obj : JSON.stringify(obj)); };

const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, url).pathname);
  if (req.method === 'POST') {
    // Бөтен сайттар бұл серверге жаза алмасын
    const o = req.headers.origin;
    if (o !== url && o !== `http://127.0.0.1:${PORT}`) return send(res, 403, { error: 'origin' });
    if (p === '/api/refresh') { refresh(); return send(res, 202, status); }
    if (p === '/api/my') {
      let body = '';
      for await (const c of req) { body += c; if (body.length > 5e6) return send(res, 413, { error: 'size' }); }
      try {
        const j = JSON.parse(body);
        if (!Array.isArray(j.places) || !Array.isArray(j.prices) || typeof j.notes !== 'object') throw 0;
        writeJson(path.join(root, 'data/my.json'), j);
        return send(res, 200, { ok: true });
      } catch { return send(res, 400, { error: 'json' }); }
    }
    return send(res, 404, {});
  }
  if (p === '/api/status') return send(res, 200, status);
  const api = p.match(/^\/api\/(places|prices|changes|facts|my|trade)$/);
  if (api) {
    const empty = { changes: '[]', my: '{"places":[],"prices":[],"notes":{}}' }[api[1]] || 'null';
    const f = path.join(root, 'data', api[1] + '.json');
    return send(res, 200, fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : empty);
  }
  const pre = Object.keys(STATIC).find((k) => p.startsWith(k));
  const dir = path.join(root, STATIC[pre]);
  const f = path.join(dir, p === '/' ? 'index.html' : p.slice(pre.length));
  if (!f.startsWith(dir) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'Content-Type': (TYPES[path.extname(f)] || 'application/octet-stream') + (/\.(html|js|css)$/.test(f) ? '; charset=utf-8' : ''), 'Cache-Control': 'no-cache' });
  fs.createReadStream(f).pipe(res);
});

const show = () => { if (openBrowser) exec(`start "" ${url}`); };
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') { console.log('Сайт бұрыннан қосулы: ' + url); show(); } else throw e;
});
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Сайт дайын: ${url}\nБұл терезені жаппаңыз. Жапсаңыз, сайт тоқтайды.`);
  show();
  const check = () => { if (age() > DAY) refresh(); };
  check();
  setInterval(check, 3600e3);
});
