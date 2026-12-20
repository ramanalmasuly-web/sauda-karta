// Overture Maps ашық базасынан осы аймақтағы орындарды алады: data/raw/overture.json
// Файл өте үлкен, сондықтан тек біздің аймаққа қатысты бөліктері ғана оқылады.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { asyncBufferFromUrl, parquetMetadataAsync, parquetReadObjects } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const overtureFile = path.join(root, 'data', 'raw', 'overture.json');
const BOXES = [[69.3, 42.1, 69.94, 42.48], [67.97, 40.56, 68.67, 41.09]]; // Шымкент; Жетісай мен Мақтаарал
const hit = (x0, y0, x1, y1) => BOXES.some((b) => x0 <= b[2] && x1 >= b[0] && y0 <= b[3] && y1 >= b[1]);
const S3 = 'https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/';
const again = async (fn, n = 4) => { for (let i = 1; ; i++) { try { return await fn(); } catch (e) { if (i >= n) throw e.cause ? new Error(e.message + ': ' + (e.cause.code || e.cause.message)) : e; await new Promise((s) => setTimeout(s, 3000 * i)); } } };
const get = (u) => again(() => get1(u));
const get1 = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(u + ' HTTP ' + r.status); return r; };

export async function fetchOverture(log = console.log) {
  const { latest } = await (await get('https://stac.overturemaps.org/catalog.json')).json();
  if (!/^[\d.-]+$/.test(latest || '')) throw new Error('Overture нұсқасы табылмады');
  try { if (JSON.parse(fs.readFileSync(overtureFile, 'utf8')).release === latest) return log(`  Overture ${latest}: өзгеріс жоқ`); } catch {}
  const xml = await (await get(`${S3}?list-type=2&prefix=release/${latest}/theme=places/type=place/`)).text();
  const files = [...xml.matchAll(/<Key>(.*?\.parquet)<\/Key>/g)].map((m) => m[1]);
  if (!files.length) throw new Error('Overture файлдары табылмады');
  const rows = [];
  for (const f of files) {
    const file = await again(() => asyncBufferFromUrl({ url: S3 + f }));
    const meta = await again(() => parquetMetadataAsync(file));
    let start = 0;
    for (const g of meta.row_groups) {
      const n = Number(g.num_rows);
      const st = (k) => g.columns.find((c) => c.meta_data.path_in_schema.join('.') === 'bbox.' + k)?.meta_data.statistics;
      const lo = (k) => st(k)?.min_value ?? -Infinity, hi = (k) => st(k)?.max_value ?? Infinity;
      if (hit(lo('xmin'), lo('ymin'), hi('xmax'), hi('ymax'))) {
        const part = await again(() => parquetReadObjects({ file, metadata: meta, compressors, rowStart: start, rowEnd: start + n,
          columns: ['id', 'bbox', 'names', 'taxonomy', 'confidence', 'addresses', 'phones', 'websites', 'socials', 'sources', 'operating_status', 'basic_category'].filter((c) => meta.schema.some((s) => s.name === c)) }));
        for (const p of part) if (hit(p.bbox.xmin, p.bbox.ymin, p.bbox.xmin, p.bbox.ymin)) rows.push(p);
      }
      start += n;
    }
  }
  if (rows.length < 100) throw new Error('Overture дерегі тым аз: ' + rows.length);
  fs.mkdirSync(path.dirname(overtureFile), { recursive: true });
  fs.writeFileSync(overtureFile, JSON.stringify({ release: latest, rows }, (k, v) => (typeof v === 'bigint' ? Number(v) : v)));
  log(`  Overture ${latest}: ${rows.length} орын`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await fetchOverture();
