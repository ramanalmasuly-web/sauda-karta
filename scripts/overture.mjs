// Overture Maps орындарын сайттың түрлеріне бөледі және OSM-мен қайталанғанын алып тастайды
import fs from 'node:fs';
import { overtureFile } from './fetch-overture.mjs';

import { byName } from './names.mjs';

// [санаты, нақты түрі]: ең алғашқы сәйкес келген жол алынады
const RULES = [
  [/childrens_clothing/, 'clothes', 'Балалар киімі'], [/womens_clothing|bridal/, 'clothes', 'Әйелдер киімі'], [/mens_clothing/, 'clothes', 'Ерлер киімі'], [/shoe_store/, 'clothes', 'Аяқкиім'],
  [/lingerie/, 'clothes', 'Іш киім'], [/fabric_store/, 'clothes', 'Мата'], [/luggage|fashion_accessories/, 'clothes', 'Сөмке'], [/clothing|fashion|sportswear/, 'clothes', 'Киім'], [/toy_store/, 'kids', 'Ойыншық'], [/baby/, 'clothes', 'Балалар тауары'],
  [/flower|florist/, 'plants', 'Гүл'], [/nursery_and_garden|garden_store|garden_center/, 'plants', 'Көшет, бақ'], [/pet_store/, 'plants', 'Зообұйым'], [/agricultural_(supply|service)|farm_supply/, 'plants', 'Ауыл шаруашылығы тауары'],
  [/medical_supply/, 'pharmacy', 'Медтехника'], [/vitamin/, 'pharmacy', 'Дәрумен'], [/pharmacy|drugstore/, 'pharmacy', 'Дәріхана'], [/seafood_market/, 'meat', 'Балық'], [/butcher|meat/, 'meat', 'Ет дүкені'], [/fruit|vegetable|farmers_market/, 'veg', 'Көкөніс-жеміс'],
  [/bakery/, 'sweets', 'Наубайхана'], [/candy|dessert|chocolat|patisserie|ice_cream|cupcake/, 'sweets', 'Тәттілер'], [/beer_wine|liquor/, 'drinks', 'Алкоголь'], [/tobacco|vape/, 'drinks', 'Темекі'], [/beverage_store/, 'drinks', 'Сусындар'],
  [/supermarket|superstore/, 'grocery', 'Супермаркет'], [/grocery|convenience|health_food|delicatessen|food_beverage_distributor/, 'grocery', 'Азық-түлік дүкені'],
  [/shopping_mall|department_store/, 'mall', 'Сауда орталығы'], [/flea_market|^market$|bazaar/, 'market', ''],
  [/mobile_phone_store/, 'tech', 'Телефон'], [/computer_store/, 'tech', 'Компьютер'], [/appliance_repair|computer_repair/, 'otherserv', 'Техника жөндеу'], [/appliance_store/, 'tech', 'Тұрмыстық техника'], [/electronics/, 'tech', 'Электроника'],
  [/linen/, 'furniture', 'Төсек-орын'], [/curtain/, 'furniture', 'Перде'], [/carpet_store|rug/, 'furniture', 'Кілем'], [/mattress/, 'furniture', 'Төсек, матрас'], [/lighting/, 'furniture', 'Шам, жарық'], [/furniture_store/, 'furniture', 'Жиһаз'], [/home_goods|kitchen_supply/, 'furniture', 'Ыдыс, үй заты'],
  [/tile_store/, 'building', 'Кафель'], [/paint_store/, 'building', 'Бояу'], [/windows_installation/, 'building', 'Есік, терезе'], [/metal_supplier/, 'building', 'Металл'], [/building_supply|lumber|flooring_store/, 'building', 'Құрылыс материалы'], [/hardware_store/, 'building', 'Шаруашылық тауар'], [/hardware|home_improvement/, 'building', 'Құрылыс дүкені'],
  [/beauty_supply|cosmetic|skin_care/, 'cosmetics', 'Косметика'], [/perfume/, 'cosmetics', 'Иіссу'], [/jewelry_store/, 'jewelry', 'Зергерлік'], [/watch_store/, 'jewelry', 'Сағат'], [/eyewear|optic/, 'jewelry', 'Оптика'],
  [/sporting_goods/, 'kids', 'Спорт тауары'], [/bicycle_shop/, 'auto', 'Велосипед'], [/bookstore/, 'kids', 'Кітап'], [/stationery|office_supply/, 'kids', 'Кеңсе тауары'], [/party_supply/, 'kids', 'Мереке тауары'], [/gift|arts_crafts/, 'kids', 'Сыйлық'],
  [/auto_parts/, 'auto', 'Автобөлшек'], [/tire_dealer/, 'auto', 'Шина'], [/motorcycle_dealer/, 'auto', 'Мотоцикл'], [/auto_dealer|truck_dealer|car_dealer|auto_company/, 'auto', 'Автосалон'],
  [/gas_station|fueling/, 'fuel', 'Жанармай бекеті'], [/car_wash/, 'autoserv', 'Көлік жуу'], [/automotive_repair|oil_change|auto_detailing|truck_repair|automotive_service/, 'autoserv', 'Автосервис'],
  [/discount_store|warehouse_club|^shopping$|specialty_store|retail|wholesaler/, 'othershop', ''],
  [/coffee/, 'food', 'Кофехана'], [/fast_food|pizza|burger|doner|sandwich|food_court/, 'food', 'Фастфуд'], [/restaurant|steakhouse/, 'food', 'Мейрамхана'], [/juice_bar|cafe|tea_room|diner|cafeteria/, 'food', 'Кафе'], [/karaoke/, 'sport', 'Караоке'], [/bar$|pub$|lounge/, 'food', 'Бар'],
  [/barber|hair_salon/, 'beauty', 'Шаштараз'], [/beauty_salon|nail_salon|tattoo|waxing|sugaring/, 'beauty', 'Сұлулық салоны'], [/^(day_|health_)?spa$|massage_therapy/, 'beauty', 'СПА, массаж'],
  [/^gym$|fitness|dance_studio|martial_arts/, 'sport', 'Фитнес, спортзал'], [/movie_theater|bowling|arcade|amusement_park/, 'sport', 'Ойын-сауық'],
  [/pawn_shop/, 'finance', 'Ломбард'], [/^bank$|bank_or_credit/, 'finance', 'Банк'], [/installment_loans/, 'finance', 'Несие'], [/hotel|hostel|lodging|^inn$/, 'hotel', 'Қонақүй'],
  [/dry_cleaning|laundry/, 'otherserv', 'Химтазалау'], [/printing_service|sign_making/, 'otherserv', 'Көшірме, басып шығару'], [/sewing/, 'otherserv', 'Ателье, тігін'], [/photography/, 'otherserv', 'Фото'],
  [/shipping_center|freight/, 'otherserv', 'Карго, жүк жеткізу'], [/travel_service|travel_agen|travel_company|tour_operator/, 'otherserv', 'Турагенттік'], [/language_school|tutoring|traffic_school|music_school|computer_coaching/, 'otherserv', 'Оқу курсы'],
];
const LAT = { а: 'a', ә: 'a', б: 'b', в: 'v', г: 'g', ғ: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', қ: 'k', л: 'l', м: 'm', н: 'n', ң: 'n', о: 'o', ө: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ұ: 'u', ү: 'u', ф: 'f', х: 'h', һ: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'y', і: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya' };
export const key = (s) => (s || '').toLowerCase().replace(/магазин|супермаркет|аптека|рынок|базары?|bazar|шымкент|shymkent|chimkent/g, '').replace(/\p{L}/gu, (c) => LAT[c] ?? c).replace(/[^\p{L}\p{N}]/gu, '');

// Шекара сызықтарының реті маңызды емес: сәуленің қиылысу санын санаймыз
export function inside(lines, lat, lon) {
  let odd = false;
  for (const l of lines) for (let i = 1; i < l.length; i++) {
    const [y1, x1] = l[i - 1], [y2, x2] = l[i];
    if (y1 > lat !== y2 > lat && lon < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) odd = !odd;
  }
  return odd;
}

export function overturePlaces(osm, borders, dist) {
  let O;
  try { O = JSON.parse(fs.readFileSync(overtureFile, 'utf8')); } catch { return { release: null, list: [] }; }
  const at = (r) => r.bbox.xmin.toFixed(4) + ',' + r.bbox.ymin.toFixed(4);
  const same = {};
  for (const r of O.rows) same[at(r)] = (same[at(r)] || 0) + 1;
  const named = osm.filter((p) => p.name).map((p) => ({ p, k: key(p.name) })).filter((x) => x.k.length > 1);
  const list = [], drop = { сенімсіз: 0, 'ортақ нүкте': 0, 'түрі керек емес': 0, 'аймақтан тыс': 0, қайталанған: 0 };
  for (const r of O.rows) {
    const name = r.names?.primary?.trim();
    if (!name || r.confidence < 0.5 || (r.operating_status && r.operating_status !== 'open') || /^(казахстан|қазақстан|г\.?|город)[\s,]*(город)?\s*(шымкент|чимкент)$/i.test(name)) { drop.сенімсіз++; continue; }
    // Бір нүктеге үйілген беттер: нақты мекенжай емес, қала орталығы деп қойыла салған
    if (same[at(r)] > 4) { drop['ортақ нүкте']++; continue; }
    const t = r.taxonomy?.primary || '';
    let m = RULES.find((x) => x[0].test(t)), named1 = false;
    if (!m || m[1] === 'othershop') { const n = byName(name); if (n && !(n[2] === 'Балалар тауары' && t && !m)) { m = n; named1 = true; } }
    if (!m) { drop['түрі керек емес']++; continue; }
    const p = { lat: Math.round(r.bbox.ymin * 1e5) / 1e5, lon: Math.round(r.bbox.xmin * 1e5) / 1e5 };
    const area = Object.keys(borders).find((a) => inside(borders[a], p.lat, p.lon));
    if (!area) { drop['аймақтан тыс']++; continue; }
    const k = key(name);
    const eq = (o) => o === k || (Math.min(o.length, k.length) >= 5 && (o.includes(k) || k.includes(o)));
    if (named.some((x) => eq(x.k) && dist(x.p, p) < 300)) { drop.қайталанған++; continue; }
    const q = { id: 'o' + r.id, area, cat: m[1], ...p, name, src: 'ov', conf: Math.round(r.confidence * 100) };
    if (m[2]) q.sub = m[2];
    if (named1) q.byName = true;
    if (q.cat === 'auto' && /(?<!\p{L})шин|tyre|tire/iu.test(name)) q.sub = 'Шина';
    if (r.addresses?.[0]?.freeform) q.addr = r.addresses[0].freeform;
    if (r.phones?.[0]) q.phone = r.phones[0];
    const link = r.websites?.[0] || r.socials?.[0];
    if (/^https?:\/\//.test(link || '')) q.link = link;
    const s = r.sources?.find((x) => x.property === '');
    q.seen = (s?.update_time || '').slice(0, 10);
    q.from = s?.dataset;
    named.push({ p: q, k }); list.push(q);
  }
  return { release: O.release, list, drop };
}
