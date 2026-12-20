// Интернетке қойылатын нұсқаны dist/ папкасына жинайды.
// data/my.json (өз жазбаларыңыз) ешқашан қосылмайды: тек төмендегі тізімдегі файлдар ғана көшіріледі.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dist = path.join(root, 'dist'), at = (...p) => path.join(root, ...p);
const DATA = ['places', 'prices', 'facts', 'changes', 'trade'];
const COPY = {
  'style.css': 'public/style.css', 'types.js': 'public/types.js', 'niches.js': 'public/niches.js', 'app.js': 'public/app.js', 'advice.js': 'public/advice.js', 'manifest.webmanifest': 'public/manifest.webmanifest',
  'icons/192.png': 'public/icons/192.png', 'icons/512.png': 'public/icons/512.png', 'icons/mask.png': 'public/icons/mask.png', 'icons/apple.png': 'public/icons/apple.png',
  'vendor/leaflet/leaflet.js': 'node_modules/leaflet/dist/leaflet.js', 'vendor/leaflet/leaflet.css': 'node_modules/leaflet/dist/leaflet.css',
  'vendor/cluster/leaflet.markercluster.js': 'node_modules/leaflet.markercluster/dist/leaflet.markercluster.js', 'vendor/cluster/MarkerCluster.css': 'node_modules/leaflet.markercluster/dist/MarkerCluster.css',
};

const json = Object.fromEntries(DATA.map((n) => [n, JSON.parse(fs.readFileSync(at('data', n + '.json'), 'utf8'))]));
// Бүлінген дерек жұмыс істеп тұрған сайттың үстіне түспесін
if (!(json.places.places?.length > 2000) || !json.prices.rates?.CNY || !(json.prices.items?.length > 10) || !json.facts.economy) throw new Error('Дерек толық емес, сайт жиналмады');

fs.rmSync(dist, { recursive: true, force: true });
const put = (to, body) => { const f = path.join(dist, to); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, body); };
const html = fs.readFileSync(at('public/index.html'), 'utf8').replace('<html lang="kk">', '<html lang="kk" data-web>').replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="robots" content="noindex">');
if (!html.includes('data-web') || !html.includes('noindex')) throw new Error('index.html өзгерген');
const files = { 'index.html': Buffer.from(html) };
for (const [to, from] of Object.entries(COPY)) files[to] = fs.readFileSync(at(from));
const tpl = fs.readFileSync(at('scripts/sw.template.js'), 'utf8');
const hash = crypto.createHash('sha256').update(tpl);
for (const [to, body] of Object.entries(files)) { put(to, body); hash.update(to).update(body); }
for (const n of DATA) put(`data/${n}.json`, JSON.stringify(json[n]));
put('sw.js', tpl.replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(['./', ...Object.keys(COPY)])).replace('__DATA__', JSON.stringify(DATA.map((n) => `data/${n}.json`))));
put('.nojekyll', '');
console.log('Дайын: dist/, дерек ' + json.places.updated);
