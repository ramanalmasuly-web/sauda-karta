// OpenStreetMap-тен шикі деректі жүктейді: data/raw/<аймақ>.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const rawDir = path.join(root, 'data', 'raw');

export const AREAS = { shymkent: 3389772, zhetisay: 8768984, maqtaaral: 3407205 };
const SERVERS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

const query = (id) => `[out:json][timeout:180];rel(${id})->.r;.r map_to_area->.a;
(nwr[shop](area.a);nwr[amenity](area.a);nwr[office](area.a);nwr[craft](area.a);
nwr[healthcare](area.a);nwr[tourism](area.a);nwr[industrial](area.a);nwr[man_made=works](area.a);
nwr[landuse~"^(retail|commercial|industrial|construction)$"](area.a);
nwr[building~"^(retail|supermarket|commercial|construction|kiosk)$"](area.a);
nwr[leisure~"^(fitness_centre|park|sports_centre)$"](area.a);
nwr[building][name~"магазин|дүкен|дукен|базар|оптов|торговля|склад|кафе|тойхана|ателье|мебель",i](area.a);
node[highway=traffic_signals](area.a);nwr[place](area.a););
out tags center;.r out geom;`;

async function fetchArea(id) {
  let last;
  for (let i = 0; i < 6; i++) {
    try {
      const r = await fetch(SERVERS[i % SERVERS.length], {
        method: 'POST',
        headers: { 'User-Agent': 'osm-map-builder/1.0', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(query(id)),
        signal: AbortSignal.timeout(200000),
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      // Overpass қатені 200 кодымен де қайтара береді
      if (j.remark && /error/i.test(j.remark)) throw new Error(j.remark);
      if (j.elements.length < 20) throw new Error('дерек тым аз: ' + j.elements.length);
      return j;
    } catch (e) {
      last = e;
      await new Promise((s) => setTimeout(s, 15000 * (i + 1))); // сервер бос емес болса, күту ұзара береді
    }
  }
  throw last;
}

export async function fetchAll(log = console.log) {
  fs.mkdirSync(rawDir, { recursive: true });
  const got = {};
  for (const [k, id] of Object.entries(AREAS)) {
    log(`Жүктелуде: ${k}...`);
    got[k] = await fetchArea(id);
    log(`  ${k}: ${got[k].elements.length} нысан`);
  }
  // Үшеуі де сәтті келгенде ғана жазамыз, ескі дерек жартылай бұзылмасын
  for (const k in got) fs.writeFileSync(path.join(rawDir, k + '.json'), JSON.stringify(got[k]));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await fetchAll();
