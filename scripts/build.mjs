// Шикі OSM дерегін сайтқа арналған data/places.json файлына айналдырады
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AREAS } from './fetch-osm.mjs';
import { overturePlaces } from './overture.mjs';
import { byName } from './names.mjs';

// Түрлерді бөлу ережесі өзгерсе, осы санды өсіреміз: ережеден шыққан айырма «жаңа ашылды» болып көрінбейді
const SCHEMA = 3;

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const data = (f) => path.join(root, 'data', f);
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
export const writeJson = (f, o) => { fs.writeFileSync(f + '.tmp', JSON.stringify(o)); fs.renameSync(f + '.tmp', f); };

// kind: trade — тауар сатады; service — қызмет; infra — маңайдағы нысан
export const CATS = {
  market: ['Базар', 'trade', 'market'], mall: ['Сауда орталығы', 'trade', 'market'],
  grocery: ['Азық-түлік', 'trade', 'food'], veg: ['Көкөніс-жеміс', 'trade', 'food'], meat: ['Ет, балық', 'trade', 'food'],
  sweets: ['Тәтті, нан', 'trade', 'food'], drinks: ['Сусын, алкоголь, темекі', 'trade', 'food'],
  clothes: ['Киім, аяқкиім', 'trade', 'goods'], cosmetics: ['Косметика, химия', 'trade', 'goods'],
  kids: ['Ойыншық, кеңсе, спорт, сыйлық', 'trade', 'goods'], jewelry: ['Зергерлік, оптика', 'trade', 'goods'],
  furniture: ['Жиһаз, үй заттары', 'trade', 'goods'], tech: ['Техника, телефон', 'trade', 'tech'],
  building: ['Құрылыс заттары', 'trade', 'tech'], auto: ['Көлік, автобөлшек', 'trade', 'tech'],
  plants: ['Гүл, өсімдік, ауыл шаруашылығы', 'trade', 'food'], pharmacy: ['Дәріхана', 'trade', 'service'],
  fuel: ['Жанармай', 'trade', 'service'], othershop: ['Басқа дүкен', 'trade', 'goods'],
  pickup: ['Тауар беру пункті', 'service', 'service'], food: ['Кафе, мейрамхана', 'service', 'service'],
  autoserv: ['Автосервис, жуу', 'service', 'service'], beauty: ['Сұлулық салоны', 'service', 'service'], sport: ['Фитнес, ойын-сауық', 'service', 'service'],
  finance: ['Банк, ломбард, несие', 'service', 'service'], hotel: ['Қонақүй', 'service', 'service'],
  otherserv: ['Басқа қызмет', 'service', 'service'], company: ['Кеңсе, компания', 'service', 'service'],
  industry: ['Өндіріс, зауыт', 'service', 'infra'],
  unknown: ['Сауда ғимараты, түрі белгісіз', 'infra', 'infra'], site: ['Салынып жатыр', 'infra', 'market'],
  school: ['Мектеп', 'infra', 'infra'], edu: ['Балабақша, колледж, ЖОО', 'infra', 'infra'],
  med: ['Емхана, аурухана', 'infra', 'infra'], public: ['Мешіт, мекеме, саябақ', 'infra', 'infra'],
  signal: ['Бағдаршам', 'infra', 'infra'],
};

const inv = (o) => Object.fromEntries(Object.entries(o).flatMap(([c, s]) => s.split(' ').map((x) => [x, c])));
const SHOP = inv({
  mall: 'mall department_store', grocery: 'convenience supermarket general grocery food kiosk dairy frozen_food wholesale deli spices',
  veg: 'greengrocer farm nuts', meat: 'butcher seafood fishmonger', sweets: 'confectionery bakery pastry chocolate ice_cream',
  drinks: 'alcohol beverages tobacco water tea coffee wine e-cigarette',
  clothes: 'clothes shoes boutique fashion bag fabric baby_goods leather fashion_accessories sewing second_hand wool safety_equipment',
  cosmetics: 'cosmetics chemist perfumery', kids: 'toys stationery books sports gift outdoor bicycle party games art music musical_instrument fishing hunting weapons newsagent craft',
  jewelry: 'jewelry optician watches', furniture: 'furniture houseware interior_decoration carpet curtain kitchen bed lighting variety_store household_linen window_blind frame antiques',
  tech: 'electronics mobile_phone computer appliance hifi video_games radiotechnics', building: 'doityourself hardware paint tiles trade building_materials doors flooring bathroom_furnishing glaziery electrical plumbing metal',
  auto: 'car_parts tyres car motorcycle truck', autoserv: 'car_repair motorcycle_repair truck_repair', fuel: 'fuel gas', pharmacy: 'medical_supply hearing_aids nutrition_supplements',
  plants: 'florist garden_centre agrarian pet', pickup: 'outpost', beauty: 'hairdresser beauty massage tattoo hairdresser_supply', finance: 'pawnbroker money_lender',
  otherserv: 'dry_cleaning laundry copyshop travel_agency photo ticket tailor storage_rental rental shoe_repair repair bookmaker lottery funeral_directors',
});
const AMEN = inv({
  market: 'marketplace', food: 'cafe restaurant fast_food bar pub biergarten food_court nightclub wedding_hall', sweets: 'ice_cream', sport: 'cinema', pharmacy: 'pharmacy', fuel: 'fuel',
  autoserv: 'car_wash vehicle_inspection car_rental truck_service', finance: 'bank bureau_de_change money_transfer', school: 'school',
  edu: 'kindergarten college university music_school language_school', med: 'hospital clinic doctors dentist',
  public: 'place_of_worship townhall police post_office bus_station theatre library courthouse community_centre fire_station',
  otherserv: 'public_bath internet_cafe driving_school veterinary', hotel: 'hotel',
});
const SUB = {
  convenience: 'Азық-түлік дүкені', supermarket: 'Супермаркет', greengrocer: 'Көкөніс-жеміс', farm: 'Ферма өнімі', butcher: 'Ет дүкені', seafood: 'Балық',
  confectionery: 'Тәттілер', bakery: 'Наубайхана', pastry: 'Тәттілер', alcohol: 'Алкоголь', beverages: 'Сусындар', tobacco: 'Темекі', clothes: 'Киім', shoes: 'Аяқкиім',
  boutique: 'Бутик', fabric: 'Мата', bag: 'Сөмке', baby_goods: 'Балалар тауары', cosmetics: 'Косметика', chemist: 'Тұрмыстық химия', perfumery: 'Иіссу', toys: 'Ойыншық',
  stationery: 'Кеңсе тауары', books: 'Кітап', sports: 'Спорт тауары', gift: 'Сыйлық', outdoor: 'Туризм тауары', bicycle: 'Велосипед', jewelry: 'Зергерлік', optician: 'Оптика',
  watches: 'Сағат', furniture: 'Жиһаз', houseware: 'Ыдыс, үй заты', carpet: 'Кілем', curtain: 'Перде', kitchen: 'Ас үй жиһазы', lighting: 'Шам, жарық',
  variety_store: 'Арзан ұсақ-түйек', electronics: 'Электроника', mobile_phone: 'Телефон', computer: 'Компьютер', appliance: 'Тұрмыстық техника',
  doityourself: 'Құрылыс дүкені', hardware: 'Шаруашылық тауар', paint: 'Бояу', tiles: 'Кафель', doors: 'Есік, терезе', electrical: 'Электр тауары', trade: 'Құрылыс материалы',
  car_parts: 'Автобөлшек', tyres: 'Шина', car: 'Автосалон', motorcycle: 'Мотоцикл', florist: 'Гүл', garden_centre: 'Көшет, бақ', agrarian: 'Ауыл шаруашылығы тауары', pet: 'Зообұйым',
  mall: 'Сауда орталығы', department_store: 'Әмбебап дүкен', outpost: 'Тапсырыс беру пункті', hairdresser: 'Шаштараз', beauty: 'Сұлулық салоны', pawnbroker: 'Ломбард',
  money_lender: 'Несие', car_repair: 'Автосервис', cafe: 'Кафе', restaurant: 'Мейрамхана', fast_food: 'Фастфуд', bar: 'Бар', car_wash: 'Көлік жуу', bank: 'Банк',
  pharmacy: 'Дәріхана', fuel: 'Жанармай бекеті', kindergarten: 'Балабақша', college: 'Колледж', university: 'Университет', hospital: 'Аурухана', clinic: 'Емхана',
  doctors: 'Дәрігер', dentist: 'Стоматолог', place_of_worship: 'Мешіт/ғибадатхана', townhall: 'Әкімдік', police: 'Полиция', post_office: 'Пошта', bus_station: 'Автобекет',
  theatre: 'Театр', library: 'Кітапхана', wholesale: 'Көтерме сауда', copyshop: 'Көшірме, басып шығару', travel_agency: 'Турагенттік', dry_cleaning: 'Химтазалау',
  bed: 'Төсек, матрас', household_linen: 'Төсек-орын', coffee: 'Шай, кофе', tea: 'Шай, кофе', spices: 'Дәмдеуіш', nuts: 'Дәмдеуіш', kiosk: 'Дүңгіршек', grocery: 'Азық-түлік дүкені', dairy: 'Сүт өнімдері', wine: 'Алкоголь', ice_cream: 'Балмұздақ',
  medical_supply: 'Медтехника', hearing_aids: 'Медтехника', nutrition_supplements: 'Дәрумен', radiotechnics: 'Радиобөлшек', safety_equipment: 'Арнайы жұмыс киімі', newsagent: 'Газет-журнал', craft: 'Қолөнер', weapons: 'Аңшылық', hunting: 'Аңшылық', fishing: 'Аңшылық',
  musical_instrument: 'Музыкалық аспап', truck_repair: 'Автосервис', truck_service: 'Автосервис', car_rental: 'Көлік жалдау', building_materials: 'Құрылыс материалы', bathroom_furnishing: 'Сантехника', plumbing: 'Сантехника', metal: 'Металл',
  pub: 'Бар', nightclub: 'Бар', biergarten: 'Бар', food_court: 'Фастфуд', wedding_hall: 'Тойхана', public_bath: 'Монша', veterinary: 'Ветеринар', driving_school: 'Оқу курсы', language_school: 'Оқу курсы', fitness: 'Фитнес, спортзал', cinema: 'Кинотеатр',
  hotel: 'Қонақүй', hostel: 'Қонақүй', guest_house: 'Қонақүй', motel: 'Қонақүй', shoe_repair: 'Аяқкиім жөндеу', shoemaker: 'Аяқкиім жөндеу', carpenter: 'Ағаш шебері', joiner: 'Ағаш шебері', photographer: 'Фото', electronics_repair: 'Техника жөндеу',
  upholsterer: 'Жиһаз жөндеу', window_construction: 'Есік, терезе', key_cutter: 'Кілт жасау', watchmaker: 'Сағат жөндеу', dressmaker: 'Ателье, тігін', telecom: 'Байланыс салоны', notary: 'Нотариус', lawyer: 'Заңгер',
  ticket: 'Билет', photo: 'Фото', park: 'Саябақ', tailor: 'Ателье, тігін', bureau_de_change: 'Айырбас пункті', money_transfer: 'Ақша аудару',
};

const MARKET_NAME = /(^|[\s"«-])(рынок|авторынок|базар(ы|лары)?|bazar|bazaar)(?![\p{L}])/iu;

function classify(t) {
  const b = t.building, l = t.landuse;
  const sellingPlace = t.shop || ['retail', 'commercial'].includes(b) || ['retail', 'commercial'].includes(l);
  if (t.amenity === 'marketplace' || (sellingPlace && MARKET_NAME.test(t.name || '') && !/продуктов/i.test(t.name))) return ['market', 'marketplace'];
  if (t.shop && !['no', 'vacant'].includes(t.shop)) return t.shop === 'yes' ? ['othershop', ''] : [SHOP[t.shop] || 'othershop', t.shop];
  if (l === 'construction' || b === 'construction') return ['site', ''];
  if (AMEN[t.amenity]) return [AMEN[t.amenity], t.amenity];
  if (t.healthcare) return t.healthcare === 'pharmacy' ? ['pharmacy', 'pharmacy'] : ['med', t.healthcare];
  if (['hotel', 'hostel', 'guest_house', 'motel'].includes(t.tourism)) return ['hotel', t.tourism];
  if (t.highway === 'traffic_signals') return ['signal', ''];
  if (/shoemaker|tailor|dressmaker|carpenter|joiner|photographer|electronics_repair|upholsterer|key_cutter|watchmaker/.test(t.craft)) return ['otherserv', t.craft];
  if (t.craft === 'window_construction') return ['building', t.craft];
  if (t.craft) return ['industry', t.craft];
  if (['fitness_centre', 'sports_centre'].includes(t.leisure)) return ['sport', 'fitness'];
  if (t.office === 'telecommunication') return ['otherserv', 'telecom'];
  if (['notary', 'lawyer'].includes(t.office)) return ['otherserv', t.office];
  if (t.man_made === 'works' || t.industrial || l === 'industrial') return ['industry', ''];
  if (t.office) return t.office === 'government' ? ['public', ''] : [['financial_advisor', 'insurance'].includes(t.office) ? 'finance' : 'company', ''];
  if (t.leisure === 'park') return ['public', 'park'];
  if (['retail', 'commercial', 'supermarket', 'kiosk'].includes(b) || ['retail', 'commercial'].includes(l)) return ['unknown', ''];
  if (b && t.name && !t.place && !t.historic) {
    if (byName(t.name)) return ['unknown', ''];
    if (/магазин|дүкен|дукен|торговля/i.test(t.name)) return ['othershop', ''];
  }
  return null;
}

export function dist(a, b) {
  const x = (b.lon - a.lon) * Math.cos(((a.lat + b.lat) * Math.PI) / 360), y = b.lat - a.lat;
  return Math.hypot(x, y) * 111320;
}
const r5 = (n) => Math.round(n * 1e5) / 1e5;
const norm = (s) => (s || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

// елді мекен немесе шағын аудан — ең жақын орталығы бойынша (шамамен)
function nearestQuarter(list, p) {
  let best = null, bd = 1e9;
  for (const q of list) {
    const d = dist(p, q) / ({ city: 2.5, town: 1.7 }[q.type] || 1);
    if (d < bd) { bd = d; best = q; }
  }
  return best && bd < 4000 ? best.name : undefined;
}

export function build() {
  const prev = readJson(data('places.json'), null);
  const seen = new Set(), all = [], borders = {}, quarters = {};
  let osmTime = '';
  for (const area of Object.keys(AREAS)) {
    const raw = readJson(path.join(root, 'data', 'raw', area + '.json'), null);
    if (!raw) throw new Error('Шикі дерек жоқ: ' + area);
    osmTime = raw.osm3s?.timestamp_osm_base || osmTime;
    const els = raw.elements.map((e) => ({ e, t: e.tags || {}, lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon }));
    borders[area] = raw.elements.filter((e) => e.type === 'relation' && e.id === AREAS[area] && e.members?.some((m) => m.geometry))
      .flatMap((e) => e.members.filter((m) => m.geometry && m.role !== 'inner').map((m) => m.geometry.map((p) => [r5(p.lat), r5(p.lon)])));
    const kinds = area === 'shymkent' ? ['quarter', 'neighbourhood', 'suburb', 'village', 'hamlet'] : ['city', 'town', 'village', 'hamlet'];
    const qs = new Map();
    for (const p of els) {
      const name = [p.t['name:kk'], p.t.name].find((n) => n && !n.includes('='));
      if (kinds.includes(p.t.place) && name && p.lat && !/^улица|әкімдігі/i.test(name) && !qs.has(norm(name))) qs.set(norm(name), { name, type: p.t.place, lat: r5(p.lat), lon: r5(p.lon) });
    }
    // Теміржол вокзалының маңы OSM-да жеке ауданша болып белгіленбеген
    if (area === 'shymkent') qs.set('вокзал', { name: 'Теміржол вокзалы', type: 'quarter', lat: 42.29871, lon: 69.6103 });
    quarters[area] = [...qs.values()];
    for (const { e, t, lat, lon } of els) {
      const id = e.type[0] + e.id;
      if (!lat || seen.has(id)) continue;
      const c = classify(t);
      if (!c) continue;
      seen.add(id);
      const p = { id, area, cat: c[0], lat: r5(lat), lon: r5(lon) };
      if (t.name || t.brand) p.name = t['name:kk'] || t.name || t.brand;
      if (SUB[c[1]]) p.sub = SUB[c[1]];
      // Түрі жалпы жазылған орындарды атауындағы анық сөзбен нақтылаймыз
      const vague = ['othershop', 'unknown', 'company', 'industry'].includes(p.cat) || (p.cat === 'otherserv' && !p.sub);
      const n = vague || ['grocery', 'mall'].includes(p.cat) ? byName(p.name) : null;
      if (n && (vague || ['Балық', 'Ет дүкені', 'Сүт өнімдері', 'Музыкалық аспап'].includes(n[2]))) { p.cat = n[1]; p.sub = n[2]; p.byName = true; }
      const addr = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(', ');
      if (addr) p.addr = addr;
      if (t.opening_hours) p.hours = t.opening_hours;
      const ph = t.phone || t['contact:phone'];
      if (ph) p.phone = ph;
      p.q = nearestQuarter(quarters[area], p);
      all.push(p);
    }
  }
  // Бір нысан картада нүкте әрі ғимарат болып екі рет сызылса, біреуін қалдырамыз
  const out = [];
  const byKey = new Map();
  for (const p of all) {
    if (p.name && p.cat !== 'signal') {
      const k = p.cat + norm(p.name).replace(/рынок|базары?|bazar/g, '');
      const same = (byKey.get(k) || []).find((o) => dist(o, p) < 150);
      if (same) { for (const f of ['addr', 'hours', 'phone', 'sub']) if (!same[f] && p[f]) same[f] = p[f]; continue; }
      byKey.set(k, [...(byKey.get(k) || []), p]);
    }
    out.push(p);
  }
  const ov = overturePlaces(out, borders, dist);
  // Қосымша база жүктелмесе, бұрынғы нүктелер жоғалмасын
  if (!ov.release && prev?.overture) { const ids = new Set(out.map((p) => p.id)); ov.release = prev.overture; ov.list = prev.places.filter((p) => p.src === 'ov' && !ids.has(p.id)); }
  for (const p of ov.list) p.q = nearestQuarter(quarters[p.area], p);
  out.push(...ov.list);
  if (process.env.DEBUG) console.log('Overture', ov.list.length, ov.drop);
  // Өзгерістер журналы
  const changes = readJson(data('changes.json'), []);
  const business = (p) => ['trade', 'service'].includes(CATS[p.cat][1]) || p.cat === 'site';
  if (prev?.schema === SCHEMA) {
    const lite = (p) => ({ id: p.id, name: p.name, cat: p.cat, area: p.area, q: p.q, lat: p.lat, lon: p.lon });
    // Жаңа база алғаш қосылғанда мыңдаған нүкте «жаңа ашылды» болып көрінбесін
    const hadOv = prev.places.some((p) => p.src === 'ov');
    const a = new Set(prev.places.map((p) => p.id)), b = new Set(out.map((p) => p.id));
    const added = out.filter((p) => !a.has(p.id) && business(p) && (hadOv || p.src !== 'ov')).map(lite);
    const removed = prev.places.filter((p) => !b.has(p.id) && business(p)).map(lite);
    if (added.length || removed.length) { changes.unshift({ date: new Date().toISOString(), added, removed }); writeJson(data('changes.json'), changes.slice(0, 60)); }
  }
  writeJson(data('places.json'), { schema: SCHEMA, updated: new Date().toISOString(), osmTime, overture: ov.release, cats: CATS, borders, quarters, places: out });
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const o = build(), c = {};
  for (const p of o) (c[p.area] ??= {})[p.cat] = (c[p.area][p.cat] || 0) + 1;
  console.log(o.length, c);
  console.log(o.filter((p) => p.cat === 'market').map((p) => `${p.area}: ${p.name || '?'} (${p.q})`).join('\n'));
}
