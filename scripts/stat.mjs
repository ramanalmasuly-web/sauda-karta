// Ұлттық статистика бюросының ай сайынғы кестелері: Шымкент пен Түркістандағы баға және тауар түрлерінің қымбаттауы
import zlib from 'node:zlib';

const ROOT = 'https://stat.gov.kz';
export const STAT_PAGE = ROOT + '/ru/industries/economy/prices/spreadsheets/';
const head = { 'User-Agent': 'Mozilla/5.0 (compatible; price-reader/1.0)' };

// xlsx деген zip: ортасындағы тізімнен файлдарды шығарамыз
function unzip(buf) {
  let e = buf.length - 22;
  while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('xlsx емес');
  const files = {};
  for (let i = 0, p = buf.readUInt32LE(e + 16); i < buf.readUInt16LE(e + 10); i++) {
    const n = buf.readUInt16LE(p + 28), at = buf.readUInt32LE(p + 42), size = buf.readUInt32LE(p + 20), name = buf.toString('utf8', p + 46, p + 46 + n);
    const from = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28), raw = buf.subarray(from, from + size);
    if (/\.xml$/.test(name)) files[name] = buf.readUInt16LE(p + 10) ? zlib.inflateRawSync(raw).toString('utf8') : raw.toString('utf8');
    p += 46 + n + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return files;
}
const text = (s) => s.replace(/<rPh[\s\S]*?<\/rPh>/g, '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
// Барлық парақтың жолдары: [{A: 'Цемент', B: '2835', ...}]
function rows(files) {
  const ss = [...files['xl/sharedStrings.xml'].matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => text(m[1]));
  return Object.keys(files).filter((f) => /worksheets\/sheet\d+\.xml$/.test(f)).map((f) => [...files[f].matchAll(/<row [^>]*>([\s\S]*?)<\/row>/g)].map((r) => Object.fromEntries([...r[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map((c) => {
    const v = c[3]?.match(/<v>(.*?)<\/v>/)?.[1];
    return [c[1], v == null ? '' : /t="s"/.test(c[2]) ? ss[v] : v];
  }))));
}
const num = (s) => { const v = Number(s); return s && isFinite(v) && v > 0 ? v : null; };

const PRICES = {
  'Стиральный порошок, 1 кг.': 'Кір жуатын ұнтақ, 1 кг', 'Шампунь, 200 мл.': 'Сусабын, 200 мл', 'Зубная паста, 75 мл.': 'Тіс пастасы, 75 мл', 'Мыло детское, 100 г.': 'Балалар сабыны, 100 г', 'Мыло хозяйственное 200 г.': 'Кір сабын, 200 г',
  'Цемент, 50 кг': 'Цемент, 50 кг қап', 'Сухие строительные смеси, 25 кг': 'Құрғақ құрылыс қоспасы, 25 кг', 'Краски водоэмульсионные, кг': 'Су эмульсиялық бояу, 1 кг', 'Обои, 10 м': 'Тұсқағаз, 10 м',
  'Картофель': 'Картоп, кг', 'Капуста белокочанная': 'Қырыққабат, кг', 'Лук репчатый': 'Пияз, кг', 'Морковь': 'Сәбіз, кг', 'Огурцы': 'Қияр, кг', 'Помидоры': 'Қызанақ, кг', 'Яблоки': 'Алма, кг',
  'Говядина с костями': 'Сиыр еті, сүйекті, кг', 'Баранина, включая бескостную': 'Қой еті, кг', 'Конина, включая бескостную': 'Жылқы еті, кг', 'Куры': 'Тауық, кг',
  'Мука пшеничная высшего сорта': 'Ұн, кг', 'Рис шлифованный, полированный': 'Күріш, кг', 'Сахар-песок': 'Қант, кг', 'Масло подсолнечное, литр': 'Күнбағыс майы, литр', 'Чай чёрный': 'Қара шай, кг', 'Яйца 1 категория, десяток': 'Жұмыртқа, 10 дана',
};
// Бір жылда қанша пайызға қымбаттағаны керек тауар түрлері
const INFL = ['Непродовольственные товары', 'Продовольственные товары', 'Одежда', 'Одежда для мужчин', 'Одежда для женщин', 'Одежда для мальчиков', 'Одежда для девочек', 'Обувь', 'Детская обувь', 'Школьная форма', 'Текстильные изделия, используемые в домашнем хозяйстве', 'Бытовые приборы', 'Стеклянные и керамические изделия', 'Моющие и чистящие средства', 'Беспроводные наушники', 'Зарядные устройства', 'Канцелярские товары', 'Шампунь', 'Мебель и предметы домашнего обихода', 'Материалы для обслуживания и ремонта жилых помещений', 'Мелкие электробытовые приборы', 'Говядина', 'Баранина', 'Мясо', 'Фрукты и овощи', 'Овощи', 'Запасные части и принадлежности для личных транспортных средств', 'Прочие товары для отдыха', 'Инструменты и приспособления, используемые в быту и садоводстве', 'Товары для декоративного садоводства, домашних животных', 'Другие предметы одежды и аксессуары одежды'];

async function table(html, title) {
  const a = [...html.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1], text(m[2])]).find(([u, t]) => t.startsWith(title) && u.includes('/file/'));
  if (!a) throw new Error('кесте табылмады: ' + title);
  const r = await fetch(ROOT + a[0], { headers: head, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return { url: ROOT + a[0], period: a[1].match(/\(([^)]+?)\s*(?:года|г\.)?\s*\)/)?.[1] ?? '', sheets: rows(unzip(Buffer.from(await r.arrayBuffer()))) };
}

export async function fetchStat() {
  const r = await fetch(STAT_PAGE, { headers: head, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const html = await r.text();
  const p = await table(html, 'Розничные цены на отдельные товары');
  const items = [];
  for (const sh of p.sheets) {
    const h = sh.find((x) => Object.values(x).includes('Шымкент')); if (!h) continue;
    const col = (n) => Object.keys(h).find((k) => h[k] === n), S = col('Шымкент'), T = col('Туркестан'), K = col('Республика Казахстан');
    for (const x of sh) if (PRICES[x.A] && num(x[S])) items.push({ name: PRICES[x.A], shymkent: num(x[S]), turkistan: num(x[T]), kz: num(x[K]) });
  }
  if (items.length < 10) throw new Error('статистика кестесі өзгерген');
  const c = await table(html, 'Индекс потребительских цен и производные'), infl = {};
  for (const sh of c.sheets) {
    const h = sh.find((x) => /ноябр|декабр|январ|феврал|март|апрел|ма[йюя]|июн|июл|август|сентябр|октябр/.test(x.D || '') && /^\S+ 20\d\dг\.$/.test(x.D) && /^\S+ 20\d\dг\.$/.test(x.B || '')); if (!h) continue;
    for (const x of sh) if (INFL.includes(x.A) && !(x.A in infl) && num(x.D)) infl[x.A] = Math.round((num(x.D) - 100) * 10) / 10;
  }
  return { period: p.period, url: p.url, items, infl, inflUrl: c.url, checked: new Date().toISOString() };
}
if (process.env.DEBUG) console.dir(await fetchStat(), { depth: 4, maxArrayLength: 60 });
