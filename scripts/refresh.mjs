// Барлық деректі жаңартады: карта, азық-түлік бағасы, валюта бағамы
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchAll } from './fetch-osm.mjs';
import { fetchOverture } from './fetch-overture.mjs';
import { fetchGoods } from './goods.mjs';
import { fetchStat } from './stat.mjs';
import { fetchTrade } from './trade.mjs';
import { build, writeJson } from './build.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const file = path.join(root, 'data', 'prices.json');
const read = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return { items: [], history: [] }; } };

const KK = {
  'Рис': 'Күріш', 'Гречка': 'Қарақұмық', 'Мука': 'Ұн', 'Хлеб': 'Нан', 'Рожки': 'Макарон (рожки)', 'Говядина с костями': 'Сиыр еті, сүйекті', 'Говядина без костей': 'Сиыр еті, сүйексіз',
  'Конина': 'Жылқы еті', 'Баранина': 'Қой еті', 'Куры': 'Тауық', 'Окорочка': 'Тауық саны', 'Фарш': 'Тартылған ет', 'Рыба': 'Балық', 'Молоко': 'Сүт', 'Сыр': 'Ірімшік (сыр)', 'Творог': 'Сүзбе',
  'Сметана': 'Қаймақ', 'Кефир': 'Айран (кефир)', 'Яйца': 'Жұмыртқа', 'Масло сливочное': 'Сары май', 'Яблоки': 'Алма', 'Капуста': 'Қырыққабат', 'Огурцы': 'Қияр', 'Помидоры': 'Қызанақ', 'Лук': 'Пияз',
  'Морковь': 'Сәбіз', 'Картофель': 'Картоп', 'Масло подсолнечное': 'Күнбағыс майы', 'Сахар': 'Қант', 'Соль': 'Тұз', 'Чай': 'Шай',
};
const UNIT = { 'кг': 'кг', 'литр': 'литр', 'десяток': '10 дана' };
const get = async (u) => {
  const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; price-reader/1.0)' }, signal: AbortSignal.timeout(40000) });
  if (!r.ok) throw new Error(`${u}: HTTP ${r.status}`);
  return r.text();
};

// Кестенің әр жолы: <th>атауы <span>₸ за кг</span></th><td>баға</td>...
export function parsePrices(html) {
  const res = {};
  for (const tr of html.match(/<tr[\s\S]*?<\/tr>/g) || []) {
    const txt = tr.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '|').replace(/&nbsp;|\u00a0|\u202f/g, ' ').split('|').map((s) => s.trim()).filter(Boolean);
    const ui = txt.findIndex((s) => /^₸ за /.test(s));
    if (ui < 1 || !KK[txt[ui - 1]] || res[txt[ui - 1]]) continue;
    const v = Number((txt[ui + 1] || '').replace(/[ ₸]/g, '').replace(',', '.'));
    if (v > 0) res[txt[ui - 1]] = { v, unit: UNIT[txt[ui].replace('₸ за ', '')] || txt[ui] };
  }
  const date = html.replace(/<!--[\s\S]*?-->/g, '').match(/на (\d{1,2} [а-я]+ 20\d\d) года/)?.[1];
  return { res, date };
}

export async function refreshPrices() {
  const base = 'https://qazatlas.kz/ru/';
  const urls = { shymkent: base + 'city/shymkent/tseny-na-produkty', turkistan: base + 'city/turkistan/tseny-na-produkty', kz: base + 'prices' };
  const got = {};
  for (const k in urls) got[k] = parsePrices(await get(urls[k]));
  if (Object.keys(got.shymkent.res).length < 15) throw new Error('Баға беті өзгерген, ескі баға қалдырылды');
  const items = Object.entries(got.shymkent.res).map(([ru, o]) => ({ name: KK[ru], unit: o.unit, shymkent: o.v, turkistan: got.turkistan.res[ru]?.v ?? null, kz: got.kz.res[ru]?.v ?? null }));
  const old = read();
  const history = (old.history || []).filter((h) => h.date !== got.shymkent.date);
  history.push({ date: got.shymkent.date, shymkent: Object.fromEntries(items.map((i) => [i.name, i.shymkent])) });
  writeJson(file, { ...old, date: got.shymkent.date, urls, items, history: history.slice(-104) });
}

export async function refreshRates() {
  const xml = await get('https://nationalbank.kz/rss/rates_all.xml');
  const rates = {};
  for (const it of xml.match(/<item>[\s\S]*?<\/item>/g) || []) {
    const f = (n) => it.match(new RegExp(`<${n}>(.*?)</${n}>`))?.[1];
    if (['CNY', 'USD', 'EUR'].includes(f('title'))) { rates[f('title')] = Number(f('description')) / Number(f('quant') || 1); rates.date = f('pubDate'); }
  }
  if (!rates.CNY || !rates.USD) throw new Error('Валюта бағамы оқылмады');
  writeJson(file, { ...read(), rates });
}

// Баяу көз бүкіл жаңартуды тоқтатып қоймасын
const limit = (p, min) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(min + ' минутта үлгермеді')), min * 60e3); })]).finally(() => clearTimeout(t)); };

export async function refreshAll(log = console.log) {
  const errors = [];
  const step = async (name, fn) => { try { log(name + '...'); await fn(); } catch (e) { errors.push(`${name}: ${e.message}`); log('ҚАТЕ ' + errors.at(-1)); } };
  await step('Валюта бағамы', refreshRates);
  await step('Азық-түлік бағасы', refreshPrices);
  await step('Киім, памперс, құрылыс бағасы', async () => {
    const old = read();
    // Бұл бағалар аптасына бір рет қана жиналады
    if (old.goods?.length && Date.now() - Date.parse(old.goodsDate) < 7 * 864e5) return;
    const goods = await fetchGoods(old.goods);
    writeJson(file, { ...read(), goods, goodsDate: new Date().toISOString() });
  });
  await step('Статистика бюросының бағасы', async () => {
    const old = read();
    if (old.stat && Date.now() - Date.parse(old.stat.checked) < 3 * 864e5) return;
    const stat = await fetchStat();
    writeJson(file, { ...read(), stat });
  });
  await step('Импорт статистикасы', async () => {
    const f = path.join(root, 'data', 'trade.json');
    try { if (Date.now() - Date.parse(JSON.parse(fs.readFileSync(f, 'utf8')).checked) < 14 * 864e5) return; } catch {}
    writeJson(f, await fetchTrade());
  });
  await step('Қосымша дүкендер', () => limit(fetchOverture(log), 20));
  await step('Карта дерегі', () => fetchAll(log));
  await step('Біріктіру', () => build());
  return errors;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const e = await refreshAll();
  console.log(e.length ? 'Кейбір дерек жаңармады.' : 'Бәрі жаңарды.');
  process.exit(0); // үлгермеген жүктеулерді күтпейміз
}
