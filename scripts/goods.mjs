// Азық-түлік емес тауарлардың ортаңғы бағасы. satu.kz-тегі ашық ұсыныстардан есептеледі.
// Әр тауарға қатаң сүзгі қойылған, себебі бөлімдерде бөтен тауарлар да араласып жүреді.
const num = (s) => Number(String(s).replace(',', '.'));
const G = [
  { name: 'Памперс, бір қаптама', cat: 'pampers', unit: 'қаптама, 40–100 дана', page: 'Podguzniki', yes: /жаялық|жөргек|подгуз/i, no: /қайта|матадан|жүзу|көп рет/i, qty: /(\d+)\s*(?:дана|шт)/i, lo: 40, hi: 100 },
  { name: 'Памперс, бір данасы', cat: 'pampers', unit: 'дана', page: 'Podguzniki', yes: /жаялық|жөргек|подгуз/i, no: /қайта|матадан|жүзу|көп рет/i, qty: /(\d+)\s*(?:дана|шт)/i, lo: 40, hi: 100, per: true },
  { name: 'Балалар футболкасы', cat: 'kidswear', unit: 'дана', page: 'Detskie-futbolki.html', yes: /балалар.*футболка|футболка.*балалар|балаларға.*футболка/i, no: /логотип|фк|басып|басыл|аниме|fallout|жиынтығ|жаңа жыл|сандық|печать/i },
  { name: 'Балалар колготкиі', cat: 'kidswear', unit: 'дана', page: 'Kolgotki-detskie.html', yes: /балалар|детск|бала/i, no: /гольф|әйел|балет|балаға дейін/i },
  { name: 'Балалар кроссовкасы', cat: 'kidswear', unit: 'жұп', page: 'Detskie-krossovki.html', yes: /(балалар|ұлдар|қыздар).*кроссовка/i, no: /nike|adidas|babolat|asics|jordan|ортопед|ролик|рөлик|led|баскетбол|волейбол/i },
  { name: 'Ерлер кроссовкасы', cat: 'clothes', unit: 'жұп', page: 'Krossovki-muzhskie.html', yes: /ерлер.*кроссовка/i, no: /gucci|mcqueen|dolce|nike|olumbia|north face|asics|balance|қорғаныс|защит|былғары/i },
  { name: 'Ерлер футболкасы', cat: 'clothes', unit: 'дана', page: 'Futbolki-muzhskie', yes: /футболка/i, no: /логотип|басып|кесте|milwaukee|ermenrich/i },
  { name: 'Ерлер джинсысы', cat: 'clothes', unit: 'дана', page: 'Muzhskie-dzhinsy', yes: /ерлер.*джинс|джинс.*ерлер/i, no: /комбинезон|кеудеше/i },
  { name: 'Төсек-орын жиынтығы', cat: 'furniture', unit: 'жиынтық', page: 'Postelnoe-bele', yes: /төсек.*(жиынтығ|жинағ|жабдықтар)|төсектік.*еуро/i, no: /матрас|жұмысшы/i },
  { name: 'Электр шәйнек', cat: 'tech', unit: 'дана', page: 'Elektrochajniki', yes: /электр шәйне/i, no: /термопот/i },
  { name: 'Кір жуатын ұнтақ', cat: 'cosmetics', unit: 'кг', page: 'Stiralnyj-poroshok.html', yes: /кір жуатын ұнтақ|стиральный порошок/i, no: /машина|италмас/i, qty: /(\d+(?:[.,]\d+)?)\s*кг/i, lo: 1, hi: 10, per: true },
  { name: 'Мектеп дәптері, 12 парақ', cat: 'kids', unit: 'дана', page: 'Tetradi-1.html', yes: /дәптер.*(?<!\d)12\s*(л|парақ)|(?<!\d)12\s*(л|парақ).*дәптер/i, no: /маяк|брайль/i },
  { name: 'Цемент, 50 кг қап', cat: 'building', unit: 'қап', page: 'Tsement', yes: /цемент.*50\s*кг|50\s*кг.*цемент/i, no: /ақ цемент|сүзгі/i, minPrice: 1000 },
  { name: 'Ламинат', cat: 'building', unit: 'м²', page: 'Laminat', yes: /ламинат/i, no: /spc|кварц/i, measure: /шаршы/i },
  { name: 'Мотор майы, 4 литр', cat: 'auto', unit: '4 литр', page: 'Motornye-masla', yes: /(?<!\d)4\s*(л|l)/i, no: /marine|қайық/i },
  { name: 'Балалар күртесі', cat: 'kidswear', unit: 'дана', page: 'Kurtki-detskie.html', yes: /балалар.*күрт|балаларға.*күрт/i, no: /логотип|jack wolfskin|burton|4f|мотокросс|жаңбыр|күртке/i },
  { name: 'Әйелдер көйлегі', cat: 'clothes', unit: 'дана', page: 'Zhenskie-platya', yes: /көйле/i, no: /биофотон|medio|латекс/i, minPrice: 3000, maxPrice: 60000 },
  { name: 'Спорттық костюм', cat: 'clothes', unit: 'дана', page: 'Sportivnye-kostyumy', yes: /спортт?ық костюм|спорттық форма/i, no: /reebok|плейн|құрама|шаңғы/i },
  { name: 'Қуат банкі, 10 000 мА·сағ', cat: 'tech', unit: 'дана', page: 'Pauerbanki.html', yes: /10000\s*mah/i, no: /маршрутизатор/i, minPrice: 4000, maxPrice: 40000 },
  { name: 'Шаңсорғыш', cat: 'tech', unit: 'дана', page: 'Pylesosy', yes: /шаңсорғыш|тозаңсорғыш/i, no: /құрылыс|кәсіп|қабырға|12в|airline|lecar|шағын/i, minPrice: 9000, maxPrice: 200000 },
  { name: 'Үтік', cat: 'tech', unit: 'дана', page: 'Utyugi', yes: /үтік|үтіг/i, no: /манекен|каландр|жүйесі|станция|бояу|дәнекер|қорғаныс|генератор|жиналмалы/i, minPrice: 4000, maxPrice: 60000 },
  { name: 'Шаш кептіргіш (фен)', cat: 'tech', unit: 'дана', page: 'Feny', yes: /фен|шаш кептіргіш/i, no: /nordberg|қабырға|қонақ|wahl|tecno|кәсіби/i },
  { name: 'Көрпе, 1,5–2 орынды', cat: 'furniture', unit: 'дана', page: 'Odeyala', yes: /көрпе/i, no: /электр|тізе|иондар|сенсор/i, maxPrice: 60000 },
  { name: 'Жұмсақ жамылғы (плед)', cat: 'furniture', unit: 'дана', page: 'Pledy', yes: /жамылғы|плед|плаид|жүннен тоқылған|көрпе/i, no: /логотип|мақта мата|кесте|құтқару|пикник|қонақ/i, minPrice: 2500, maxPrice: 30000 },
  { name: 'Кәстрөл, 6 литрге дейін', cat: 'furniture', unit: 'дана', page: 'Kastryuli', yes: /(?<![\d.,])[0-6](?:[.,]\d)?\s*(л|литр)/i, no: /luxstahl/i },
  { name: 'Конструктор, 49–120 бөлшек', cat: 'kids', unit: 'дана', page: 'Konstruktory', yes: /конструктор/i, no: /lego|wolfcraft|робот/i, maxPrice: 20000 },
  { name: 'Балалар арбасы', cat: 'kids', unit: 'дана', page: 'Kolyaski', yes: /арба|stroller|bebehoo/i, no: /мүгедек|баскетбол|трансформатор|maxi-cosi|санитар/i, minPrice: 20000 },
  { name: 'Жарықдиодты шам, E27/E14', cat: 'building', unit: 'дана', page: 'Svetodiodnye-lampy', yes: /e27|e14/i, no: /прожектор/i, maxPrice: 5000 },
  { name: 'Жасанды шырша, 1,5–2,1 м', cat: 'othershop', unit: 'дана', page: 'Iskusstvennye-elki.html', yes: /(180|210|150)\s*с|1,[58] м|2,10/i, no: /метр|жалға/i, maxPrice: 140000 },
  { name: 'Шырша әшекейі, бір жинақ', cat: 'othershop', unit: 'жинақ', page: 'Elochnye-ukrasheniya.html', yes: /шырша|ёлоч/i, no: /логотип|тапсырыс/i },
  { name: 'Автокөлік төсеніші', cat: 'auto', unit: 'дана', page: 'Avtomobilnye-kovriki', yes: /кілем|төсе|полик/i, no: /қағаз|газель|жүгіру|autobacs.*полиция/i },
  { name: 'Шұлық, бір жұп', cat: 'clothes', unit: 'жұп', page: 'Noski-muzhskie.html', yes: /шұлық/i, no: /логотип|жиынты|\d+ жұп|дана|емдік|медиц|диабет|моңғол|түйе|pack|корольд|жүн/i, maxPrice: 3000 },
];
const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const quant = (a, q) => [...a].sort((x, y) => x - y)[Math.round((a.length - 1) * q)];
const nice = (n) => (n >= 1000 ? Math.round(n / 50) * 50 : Math.round(n));

export async function fetchGoods(old = []) {
  const pages = {}, out = [];
  for (const g of G) {
    const url = 'https://satu.kz/kz/' + g.page;
    if (!pages[url]) {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; price-reader/1.0)' }, signal: AbortSignal.timeout(40000) });
      const html = r.ok ? await r.text() : '';
      pages[url] = html.split('"__typename":"Product","is14Plus"').slice(1).map((b) => ({
        name: JSON.parse(`"${b.match(/"name":"((?:[^"\\]|\\.)*)"/)?.[1] ?? ''}"`), price: num(b.match(/"discountedPrice":"([\d.]+)"/)?.[1] ?? 0), measure: b.match(/"measureUnit":"([^"]*)"/)?.[1] ?? '',
      }));
      await new Promise((s) => setTimeout(s, 2000));
    }
    const seen = new Set(), vals = [], names = [];
    for (const p of pages[url]) {
      const id = p.name + p.price;
      if (seen.has(id) || !(p.price > (g.minPrice || 0)) || p.price > (g.maxPrice || Infinity) || !g.yes.test(p.name) || g.no.test(p.name) || (g.measure && !g.measure.test(p.measure))) continue;
      let v = p.price;
      if (g.qty) { const q = num(p.name.match(g.qty)?.[1]); if (!(q >= g.lo && q <= g.hi)) continue; if (g.per) v /= q; }
      seen.add(id); vals.push(v); names.push(`${p.name}=${Math.round(v)}`);
    }
    if (vals.length >= 5) out.push({ name: g.name, cat: g.cat, unit: g.unit, mid: nice(median(vals)), lo: nice(quant(vals, 0.1)), hi: nice(quant(vals, 0.9)), n: vals.length, url, date: new Date().toISOString().slice(0, 10) });
    else { const o = old.find((x) => x.name === g.name); if (o) out.push(o); }
    if (process.env.DEBUG) console.log(`\n# ${g.name}: ${vals.length}\n${names.join('\n')}`);
  }
  if (out.length < 5) throw new Error('satu.kz беті өзгерген, ескі баға қалдырылды');
  return out;
}
if (process.env.DEBUG) console.table(await fetchGoods(), ['name', 'unit', 'mid', 'lo', 'hi', 'n']);
