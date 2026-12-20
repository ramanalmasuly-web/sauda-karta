'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
// OSM атаулары мен пайдаланушы мәтіні HTML-ге тек осы арқылы кіреді
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 0) => (n == null || !isFinite(n) ? '–' : n.toLocaleString('ru-RU', { maximumFractionDigits: d, minimumFractionDigits: d }));
const AREA = { shymkent: 'Шымкент', zhetisay: 'Жетісай ауданы', maqtaaral: 'Мақтаарал ауданы' };
const GROUPS = { market: 'Базар және сауда орталығы', food: 'Азық-түлік пен өсімдік', goods: 'Киім, үй, күнделікті тауар', tech: 'Техника, құрылыс, көлік', service: 'Қызмет', infra: 'Маңайдағы нысандар' };
const VIEW = { all: [[40.57, 67.97], [42.48, 69.94]], shymkent: [[42.25, 69.48], [42.42, 69.72]], zhetisay: [[40.745, 68.295], [40.802, 68.354]], maqtaaral: [[40.57, 68.23], [41.05, 68.66]] };
const OFF = ['signal', 'public', 'company', 'unknown', 'industry', 'edu', 'med', 'hotel', 'otherserv'];
const PLAIN = ['school', 'signal']; // басылмайтын нүктелер
const ICON = { market: '🏪', mall: '🏬', grocery: '🛒', veg: '🥕', meat: '🥩', sweets: '🍰', drinks: '🥤', clothes: '👕', cosmetics: '🧴', kids: '🧸', jewelry: '💍', furniture: '🛋️', tech: '📱', building: '🧱', auto: '🚗', plants: '💐', pharmacy: '💊', fuel: '⛽', othershop: '🛍️', pickup: '📦', food: '🍽️', autoserv: '🔧', beauty: '💇', sport: '🏋️', finance: '🏦', hotel: '🛏️', otherserv: '🧰', company: '💼', industry: '🏭', unknown: '❔', site: '🏗️', school: '🏫', edu: '🎓', med: '🏥', public: '🏛️' };
// Түрлердің тізімі types.js файлында
const ALLT = Object.entries(TYPES).flatMap(([g, l]) => l.map(([name, q, also = '']) => ({ g, name, q, cat: also.startsWith('cat:') ? also.slice(4) : null, names: [name, ...(also.startsWith('cat:') ? [] : also.split('|').filter(Boolean))] })));
const SUBICON = { 'Аяқкиім': '👟', 'Аяқкиім жөндеу': '👞', 'Балалар киімі': '🧸', 'Балалар тауары': '🧸', 'Әйелдер киімі': '👗', 'Сөмке': '👜', 'Оптика': '👓', 'Ателье, тігін': '🧵', 'Ет дүкені': '🥩', 'Балық': '🐟', 'Наубайхана': '🍞', 'Шина': '🛞', 'Компьютер': '💻', 'Тұрмыстық техника': '🔌', 'Есік, терезе': '🚪', 'Кітап': '📚', 'Кеңсе тауары': '✏️', 'Спорт тауары': '⚽', 'Сыйлық': '🎁', 'Фото': '📷', 'Карго, жүк жеткізу': '🚚', 'Кофехана': '☕', 'Бар': '🍺', 'Монша': '🧖', 'Зообұйым': '🐾' };
const icon = (p) => SUBICON[kinds(p)[0]] || ICON[p.cat] || '';
const typeOf = (n) => ALLT.find((t) => t.name === n);
const kinds = (p) => MY.goods[p.id] || (p.sub ? [p.sub] : []);
const isType = (p, t) => (t.cat ? p.cat === t.cat : kinds(p).some((k) => t.names.includes(k)));
const inGroup = (p, g) => ALLT.some((t) => t.g === g && isType(p, t));
const GOODS = [...new Set(ALLT.filter((t) => !t.cat).map((t) => t.name))];

let D, P, F, CH, MY, places = [], cats = {};
let chip = null, type = null, showOv = true, markers = new Map();
let area = 'shymkent', on = new Set(), map, cluster, plain, mode = null, circle;

// Интернеттегі нұсқада (scripts/build-web.mjs жасайды) сервер жоқ: дерек дайын файлдан оқылады, жазбалар осы құрылғыда сақталады
const WEB = document.documentElement.hasAttribute('data-web');
const MYKEY = 'sauda-my', emptyMy = () => ({ places: [], prices: [], notes: {}, goods: {} });
const dataUrl = (x) => (WEB ? `data/${x}.json` : '/api/' + x);
const loadMy = () => {
  if (!WEB) return api('/api/my');
  const s = localStorage.getItem(MYKEY);
  return s ? { ...emptyMy(), ...JSON.parse(s) } : emptyMy();
};
const api = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };
const post = (u, b) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) });
function toast(t) { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (e.hidden = true), 4000); }
const catName = (c) => cats[c]?.[0] || c;
const color = (c) => `var(--${cats[c]?.[2] || 'infra'})`;
const isTrade = (p) => cats[p.cat][1] === 'trade';
const title = (p) => p.name || p.sub || catName(p.cat);
function dist(a, b) {
  const x = (b.lon - a.lon) * Math.cos(((a.lat + b.lat) * Math.PI) / 360), y = b.lat - a.lat;
  return Math.hypot(x, y) * 111320;
}
const near = (p, r, f = () => true) => places.filter((o) => o.id !== p.id && Math.abs(o.lat - p.lat) < 0.02 && f(o) && dist(p, o) <= r);
// Дүкенде не сатылады: алдымен өзіңіз жазғаны, болмаса тіркелген түрі
const sells = (p) => MY.goods[p.id]?.join(', ') || p.sub || (['othershop', 'unknown', 'market', 'mall'].includes(p.cat) ? '' : catName(p.cat));
const tally = (list, f = (p) => p.cat) => Object.entries(list.reduce((m, p) => ((m[f(p)] = (m[f(p)] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);
const gis = (q, p) => `https://2gis.kz/search/${encodeURIComponent(q)}` + (p ? `?m=${p.lon},${p.lat}/15` : '');
const ext = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`;
const source = (u) => ext(u, 'Дереккөз: ' + new URL(u).hostname.replace('www.', ''));
const areaOpts = (sel) => Object.entries(AREA).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v}</option>`).join('');

function merge() {
  cats = D.cats;
  MY.goods ??= {};
  places = D.places.concat(MY.places.map((p) => ({ ...p, mine: true })));
}
async function saveMy() {
  if (WEB) {
    try { localStorage.setItem(MYKEY, JSON.stringify(MY)); } catch { toast('Сақталмады. Телефонда орын бар ма, тексеріңіз.'); return false; }
  } else {
    const r = await post('/api/my', MY).catch(() => null);
    if (!r?.ok) { toast('Сақталмады. Сервер терезесі ашық па, тексеріңіз.'); return false; }
  }
  merge(); renderFilters(); draw();
  return true;
}

/* ---------- Карта ---------- */
function initMap() {
  map = L.map('map', { zoomSnap: 0.5, maxZoom: 19 }).fitBounds(VIEW.shymkent);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, crossOrigin: true, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> үлескерлері, <a href="https://overturemaps.org">Overture Maps</a>' }).addTo(map);
  for (const k in D.borders) L.polyline(D.borders[k], { color: '#0b5c6b', weight: 2, dashArray: '6 5', opacity: 0.7, interactive: false }).addTo(map);
  cluster = L.markerClusterGroup({
    disableClusteringAtZoom: 16, maxClusterRadius: 55, showCoverageOnHover: false, spiderfyOnMaxZoom: false,
    iconCreateFunction: (c) => L.divIcon({ html: `<div class="cl">${c.getChildCount()}</div>`, className: '', iconSize: [36, 36] }),
  }).addTo(map);
  map.on('moveend zoomend', relabel);
  map.on('moveend', renderList);
  cluster.on('animationend', relabel);
  map.on('click', (e) => {
    if (mode === 'analyse') analyse(e.latlng.lat, e.latlng.lng);
    if (mode === 'add') addForm(e.latlng.lat, e.latlng.lng);
  });
}
function pin(p) {
  const dotpin = p.cat === 'signal', big = ['market', 'mall'].includes(p.cat), infra = cats[p.cat][2] === 'infra';
  const cls = (big ? ' market' : infra ? ' mini' : '') + (dotpin ? ' dotpin' : '') + (p.src === 'ov' ? ' ov' : '');
  const main = big ? catName(p.cat) : sells(p) || catName(p.cat);
  const label = dotpin ? '' : `<span>${esc(main)}${p.name && p.cat !== 'school' ? `<small>${esc(p.name)}</small>` : ''}</span>`;
  const click = !PLAIN.includes(p.cat);
  const m = L.marker([p.lat, p.lon], { icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="pin${cls}" style="--c:${color(p.cat)}"><i>${dotpin ? '' : icon(p)}</i>${label}</div>` }), interactive: click, keyboard: click, title: click ? title(p) : '', zIndexOffset: big ? 500 : 0 });
  if (click) m.on('click', () => (mode === 'analyse' ? analyse(p.lat, p.lon) : openPopup(p)));
  return m;
}
// Жазулар бір-бірін баспауы үшін қабаттасқанын жасырамыз
// Анимация біткен соң тағы бір рет есептейміз: ол кезде нүктелер орнына тұрады
function relabel() { requestAnimationFrame(declutter); clearTimeout(relabel.t); relabel.t = setTimeout(declutter, 400); }
function declutter() {
  const used = [], size = map.getSize(), items = [];
  cluster._featureGroup.eachLayer((m) => {
    const el = m._icon && m._icon.querySelector('.pin'), s = el && el.querySelector('span');
    if (!s) return;
    const c = map.latLngToContainerPoint(m.getLatLng()), market = el.classList.contains('market');
    const w = s.offsetWidth / 2 + 1, b = c.y - (market ? 19 : el.classList.contains('dotpin') ? 8 : 16), r = { left: c.x - w, right: c.x + w, top: b - s.offsetHeight - 1, bottom: b };
    if (r.right < 0 || r.left > size.x || r.bottom < 0 || r.top > size.y) return;
    items.push({ el, r, rank: market ? 0 : el.classList.contains('mini') ? 2 : 1 });
  });
  for (const { el, r } of items.sort((a, b) => a.rank - b.rank)) {
    const hit = used.some((u) => r.left < u.right && r.right > u.left && r.top < u.bottom && r.bottom > u.top);
    el.classList.toggle('nolabel', hit);
    if (!hit) used.push(r);
  }
}
function marketFact(p) { return p.cat === 'market' && p.name ? F.markets.find((m) => m.area === p.area && new RegExp(m.match, 'i').test(p.name)) : null; }
function goodsAround(p, r = 200) { return tally(near(p, r, (o) => isTrade(o) && o.src !== 'ov' && !['market', 'mall', 'fuel', 'othershop'].includes(o.cat))); }
const tags = (t) => t.map(([c, n]) => `<span class="tagx">${esc(catName(c))}: ${n}</span>`).join('');

function popup(p) {
  const fact = marketFact(p), sl = sells(p), pr = pricesFor(p);
  let h = `<h3>${icon(p)} ${esc(title(p))}</h3>`;
  if (cats[p.cat][1] === 'trade') h += `<p><b>Не сатады:</b> ${sl ? esc(sl) : 'жазылмаған'}${MY.goods[p.id] ? ' (өзіңіз жазған)' : p.byName ? ' (атауына қарап анықталды)' : ''}</p>`;
  else h += `<p>${esc(p.sub || catName(p.cat))}</p>`;
  if (p.mine) h += '<p class="mut">Өзіңіз қосқан нүкте.</p>';
  if (p.addr || p.q) h += `<p class="mut">${esc([p.addr, p.q && p.q + ' маңы'].filter(Boolean).join(' · ') + ', ' + AREA[p.area])}</p>`;
  if (p.hours) h += `<p>Жұмыс уақыты: ${esc(p.hours)}</p>`;
  if (p.phone) h += `<p>Телефон: ${esc(p.phone)}</p>`;
  if (p.note) h += `<p>${esc(p.note)}</p>`;
  if (fact) h += `<p>${esc(fact.text)} <span class="mut">(${fact.date})</span></p>`;
  if (['market', 'mall'].includes(p.cat)) {
    const g = goodsAround(p);
    h += g.length ? `<p>200 м ішінде тіркелген дүкендер:</p><p>${tags(g)}</p>` : '<p class="mut">Қасында тіркелген дүкен жоқ. Не сатылатынын өзіңіз жазып қоя аласыз.</p>';
  }
  if (isTrade(p)) {
    const same = near(p, 500, (o) => o.cat === p.cat);
    const sch = near(p, 1500, (o) => o.cat === 'school').map((o) => dist(p, o)).sort((a, b) => a - b)[0];
    h += `<p>500 м ішінде дәл осындай: ${same.length}. ${sch ? `Ең жақын мектеп: ${fmt(Math.round(sch / 10) * 10)} м.` : ''}</p>`;
  }
  if (pr) h += `<div class="pr"><b>${pr.t}</b>${pr.l.map(([n, v]) => `<div><span>${esc(n)}</span><span>${v}</span></div>`).join('')}<small>${pr.s} Осы дүкеннің өз бағасы емес.</small></div>`;
  if (p.src === 'ov') h += `<p class="note">Тексерілмеген дерек: ${p.from === 'meta' ? 'Facebook не Instagram бетінен' : 'ашық базадан'} алынған${p.seen ? ', ' + esc(p.seen) : ''}. Орны дәл болмауы не жабылып қалуы мүмкін.${p.link ? ' ' + ext(p.link, 'Бетін ашу') : ''}</p>`;
  const myp = MY.prices.filter((x) => x.placeId === p.id);
  if (myp.length) h += '<p>Сіз жазған баға: ' + myp.map((x) => `${esc(x.name)} – ${fmt(x.price)} ₸`).join('; ') + '</p>';
  if (MY.notes[p.id]) h += `<p><b>Жазбаңыз:</b> ${esc(MY.notes[p.id])}</p>`;
  h += `<div class="row"><button data-note="${esc(p.id)}">Не сатады, жазба</button><button data-price="${esc(p.id)}">Баға қосу</button>${ext(gis(p.name || catName(p.cat), p), '2GIS-тен көру')}</div>`;
  return h;
}
// Қай түрге қай тауардың бағасы сай келеді. Тізімде жоқ түрге баға көрсетілмейді.
const PRICED = {
  'Киім': ['Ерлер футболкасы', 'Ерлер джинсысы'], 'Ерлер киімі': ['Ерлер футболкасы', 'Ерлер джинсысы'], 'Бутик': ['Ерлер футболкасы', 'Ерлер джинсысы'], 'Аяқкиім': ['Ерлер кроссовкасы', 'Балалар кроссовкасы'],
  'Балалар киімі': ['Балалар футболкасы', 'Балалар колготкиі'], 'Балалар тауары': ['Памперс, бір қаптама', 'Памперс, бір данасы', 'Балалар футболкасы', 'Балалар колготкиі', 'Балалар кроссовкасы'], 'Памперс': ['Памперс, бір қаптама', 'Памперс, бір данасы'],
  'Төсек-орын': ['Төсек-орын жиынтығы'], 'Тұрмыстық техника': ['Электр шәйнек'], 'Электроника': ['Электр шәйнек'], 'Тұрмыстық химия': ['Кір жуатын ұнтақ'], 'Автобөлшек': ['Мотор майы, 4 литр'],
  'Құрылыс дүкені': ['Цемент, 50 кг қап', 'Ламинат'], 'Құрылыс материалы': ['Цемент, 50 кг қап', 'Ламинат'],
};
const range = (a, b) => (a === b ? fmt(a) : fmt(a) + '–' + fmt(b)) + ' ₸';
// Дүкен түріне сай тауарлардың орташа бағасы. Көзі жоқ тауар көрсетілмейді.
function pricesFor(p) {
  const k = kinds(p), s = k.join(', '), food = { grocery: ['Нан', 'Сүт', 'Жұмыртқа', 'Қант', 'Күріш'], veg: ['Картоп', 'Пияз', 'Сәбіз', 'Қызанақ', 'Алма'], meat: ['Сиыр еті, сүйекті', 'Қой еті', 'Жылқы еті', 'Тауық'], sweets: ['Нан', 'Ұн', 'Қант'] }[p.cat];
  if (food) return p.area === 'shymkent' ? { t: 'Шымкенттегі орташа баға', l: food.map((n) => P.items.find((i) => i.name === n)).filter(Boolean).map((i) => [`${i.name}, ${i.unit}`, fmt(i.shymkent) + ' ₸']), s: `Статистика бюросы, ${esc(P.date)}.` } : { t: 'Түркістан қаласындағы орташа баға', l: food.map((n) => P.items.find((i) => i.name === n)).filter((i) => i?.turkistan).map((i) => [`${i.name}, ${i.unit}`, fmt(i.turkistan) + ' ₸']), s: `Статистика бюросы, ${esc(P.date)}.` };
  if (/гүл/i.test(s)) return { t: 'Гүл бағасы, бір талы', l: F.flowers.items.slice(0, 6).map(([n, a, b]) => [n, range(a, b) + ' бастап']), s: `Шымкенттегі онлайн дүкендер, ${esc(F.flowers.date)}.` };
  const want = new Set(k.flatMap((x) => PRICED[x] || []));
  const l = (P.goods || []).filter((g) => want.has(g.name));
  return l.length ? { t: 'Ұқсас тауарлардың ортаңғы бағасы', l: l.map((g) => [`${g.name}`, fmt(g.mid) + ' ₸']), s: `Қазақстан, satu.kz, ${esc(l[0].date)}.` } : null;
}
function visible(p) {
  if (!showOv && p.src === 'ov') return false;
  return (type ? isType(p, typeOf(type)) : chip ? inGroup(p, chip) : on.has(p.cat)) && matches(p);
}
let shown = [];
function renderList() {
  const b = map.getBounds(), c = map.getCenter(), here = { lat: c.lat, lon: c.lng };
  const found = type && !shown.length ? typeOf(type) : null;
  const l = shown.filter((p) => cats[p.cat][1] !== 'infra' && b.contains([p.lat, p.lon])).map((p) => [dist(here, p), p]).sort((x, y) => x[0] - y[0]);
  $('#listhead').innerHTML = found ? `Бұл аймақтан «${found.name}» табылмады. ${ext(gis(found.q, here), '2ГИС-тен іздеу')}` : ''; if (!found) $('#listhead').textContent = l.length ? `Экранда: ${l.length}` : $('#search').value.trim() ? `«${$('#search').value.trim()}» сатады деп жазылған дүкен табылмады. Көрген дүкеніңізді басып, «Не сатады» дегенге белгілеп қойыңыз.` : 'Бұл жерде тіркелген дүкен жоқ. Картаны жылжытыңыз.';
  $('#list').innerHTML = l.slice(0, 50).map(([, p]) => `<li><button data-go="${esc(p.id)}"><span class="ic" style="--c:${color(p.cat)}">${icon(p)}</span><span><b>${esc(title(p))}</b><small>${esc(sells(p) || catName(p.cat))}${p.q ? ' · ' + esc(p.q) : ''}</small>${p.src === 'ov' ? '<em>тексерілмеген</em>' : ''}</span></button></li>`).join('');
}
function openPopup(p) {
  const m = markers.get(p.id);
  if (m && !PLAIN.includes(p.cat)) L.popup({ maxWidth: Math.min(330, innerWidth - 60), maxHeight: 430, offset: [0, -10], autoPanPaddingTopLeft: [10, 64], autoPanPaddingBottomRight: [10, 20] }).setLatLng([p.lat, p.lon]).setContent(popup(p)).openOn(map);
}
function matches(p) {
  if (area !== 'all' && p.area !== area) return false;
  const q = $('#quarter').value;
  if (q && p.q !== q) return false;
  const s = $('#search').value.trim().toLowerCase();
  return !s || [p.name, sells(p), p.addr, p.q, p.note, catName(p.cat)].some((x) => x && x.toLowerCase().includes(s));
}
function draw() {
  shown = places.filter(visible);
  markers = new Map(shown.map((p) => [p.id, pin(p)]));
  cluster.clearLayers();
  cluster.addLayers([...markers.values()]);
  $('#count').textContent = `барлығы ${fmt(shown.length)}`;
  renderList(); relabel();
}
function renderFilters() {
  const cnt = Object.fromEntries(tally(places.filter((p) => matches(p) && (showOv || p.src !== 'ov'))));
  const pool = places.filter((p) => matches(p) && (showOv || p.src !== 'ov'));
  $('#chips').innerHTML = Object.keys(TYPES).map((k) => `<button data-chip="${k}" aria-pressed="${chip === k}">${k}</button>`).join('');
  $('#subs').hidden = !chip;
  if (chip) $('#subs').innerHTML = ALLT.filter((t) => t.g === chip).map((t) => { const n = pool.filter((p) => isType(p, t)).length; return `<button data-type="${t.name}" aria-pressed="${type === t.name}" class="${n ? '' : 'zero'}">${t.name} <b>${n}</b></button>`; }).join('');
  $('#filters').innerHTML = Object.entries(GROUPS).map(([g, name]) => {
    const cs = Object.keys(cats).filter((c) => cats[c][2] === g);
    const all = cs.every((c) => on.has(c));
    return `<div class="fgroup"><h3>${name}<button data-group="${g}">${all ? 'Бәрін жасыру' : 'Бәрін көрсету'}</button></h3>` +
      cs.map((c) => `<label><input type="checkbox" value="${c}" ${on.has(c) ? 'checked' : ''}><span>${ICON[c] || '🚦'} ${catName(c)}</span><b>${cnt[c] || 0}</b></label>`).join('') + '</div>';
  }).join('');
}
function renderQuarters() {
  const list = places.filter((p) => isTrade(p) && p.q && (area === 'all' || p.area === area));
  $('#quarter').innerHTML = '<option value="">Барлық шағын аудан, ауыл</option>' + tally(list, (p) => p.q).map(([q, n]) => `<option value="${esc(q)}">${esc(q)} (${n} сауда нүктесі)</option>`).join('');
}
function setArea(a, fly = true) {
  area = a;
  $('#areas').innerHTML = Object.entries({ shymkent: 'Шымкент', zhetisay: 'Жетісай', maqtaaral: 'Мақтаарал', all: 'Бәрі' }).map(([k, v]) => `<button data-area="${k}" aria-pressed="${k === a}">${v}</button>`).join('');
  renderQuarters(); $('#btnQuarter').hidden = true; renderFilters(); draw();
  if (fly) map.fitBounds(VIEW[a]);
}
function goTo(p, z = 17) {
  if (p.cat) on.add(p.cat);
  if (p.src === 'ov') { showOv = true; $('#showOv').checked = true; }
  chip = type = null;
  show('map');
  $('#search').value = '';
  setArea(p.area || 'all', false);
  map.setView([p.lat, p.lon], z, { animate: false });
  openPopup(p);
}
function setMode(m) {
  mode = mode === m ? null : m;
  $('#btnAnalyse').setAttribute('aria-pressed', mode === 'analyse');
  $('#btnAdd').setAttribute('aria-pressed', mode === 'add');
  $('#map').classList.toggle('pick', !!mode);
  if (mode) toast(mode === 'add' ? 'Картадан жаңа нүктенің орнын басыңыз' : 'Дүкен ашқыңыз келетін жерді картадан басыңыз');
}
function panel(html) { const p = $('#panel'); p.innerHTML = '<button class="x" aria-label="Жабу">×</button>' + html; p.hidden = false; }
function closePanel() { $('#panel').hidden = true; if (circle) { circle.remove(); circle = null; } }

const MUST = ['Ет дүкені', 'Көкөніс-жеміс', 'Наубайхана', 'Тәттілер', 'Киім', 'Аяқкиім', 'Аяқкиім жөндеу', 'Балалар киімі', 'Балалар тауары', 'Ойыншық', 'Косметика', 'Тұрмыстық химия', 'Гүл', 'Жиһаз', 'Ыдыс, үй заты', 'Телефон', 'Телефон, техника жөндеу', 'Тұрмыстық техника', 'Құрылыс дүкені', 'Сантехника', 'Автобөлшек', 'Кеңсе тауары', 'Сыйлық', 'Ателье, тігін', 'Шаштараз', 'Дәріхана'];
function analyse(lat, lon, r = 500) {
  const c = { id: '', lat, lon };
  if (circle) circle.remove();
  circle = L.circle([lat, lon], { radius: r, color: '#0b5c6b', weight: 2, fillOpacity: 0.07, interactive: false }).addTo(map);
  const list = near(c, r), tr = tally(list.filter(isTrade)), sv = tally(list.filter((p) => cats[p.cat][1] === 'service' && p.sub), (p) => p.sub);
  const n = (k) => list.filter((p) => p.cat === k).length;
  const miss = MUST.filter((t) => !list.some((p) => isType(p, typeOf(t))));
  const mk = places.filter((p) => p.cat === 'market').map((p) => [dist(c, p), p]).sort((a, b) => a[0] - b[0])[0];
  panel(`<h2>Осы жердің айналасы</h2>
    <label class="mut">Радиус <select id="rad">${[300, 500, 1000, 2000].map((x) => `<option value="${x}" ${x === r ? 'selected' : ''}>${x} м</option>`).join('')}</select></label>
    <p><b>Сауда нүктесі: ${list.filter(isTrade).length}</b>, оның ${list.filter((p) => isTrade(p) && p.src === 'ov').length}-і әлі тексерілмеген дерек.</p><p>${tr.length ? tags(tr) : 'Тіркелгені жоқ.'}</p>
    ${sv.length ? `<p><b>Қызмет орындары:</b></p><p>${sv.map(([c, n]) => `<span class="tagx">${esc(c)}: ${n}</span>`).join('')}</p>` : ''}
    <p><b>Адам жүретін орындар.</b> Мектеп: ${n('school')}, балабақша мен оқу орны: ${n('edu')}, емхана: ${n('med')}, кафе: ${n('food')}, бағдаршам: ${n('signal')}.</p>
    ${mk ? `<p>Ең жақын базар: ${esc(title(mk[1]))}, ${fmt(mk[0] / 1000, 1)} км.</p>` : ''}
    <p><b>Картада тіркелмегені:</b> ${miss.length ? miss.join(', ') : 'негізгі түрлердің бәрі бар'}.</p>
    <p class="note">Картада жоқ дегені өмірде жоқ дегенді білдірмейді. Барып көріп, барын «Нүкте қосу» арқылы енгізіңіз.</p>`);
  $('#rad').onchange = (e) => analyse(lat, lon, Number(e.target.value));
}
function guessArea(lat, lon) {
  let b = 'shymkent', d = 1e12;
  for (const k in D.quarters) for (const q of D.quarters[k]) { const x = dist({ lat, lon }, q); if (x < d) { d = x; b = k; } }
  return b;
}
function addForm(lat, lon) {
  if (circle) circle.remove();
  circle = L.circleMarker([lat, lon], { radius: 9, color: '#c02a1c', interactive: false }).addTo(map);
  panel(`<h2>Жаңа нүкте</h2><form id="fadd" class="form">
    <label class="wide">Атауы<input name="name" required maxlength="80"></label>
    <label class="wide">Дүкен түрі<select name="cat">${Object.entries(cats).filter(([, c]) => c[1] !== 'infra').map(([k, c]) => `<option value="${k}" ${k === 'grocery' ? 'selected' : ''}>${c[0]}</option>`).join('')}</select></label>
    <label class="wide">Аймақ<select name="area">${areaOpts(guessArea(lat, lon))}</select></label>
    ${goodsBoxes([])}
    <label class="wide">Қосымша: жалдау ақысы, иесі<textarea name="note" rows="3" maxlength="500"></textarea></label>
    <button class="primary wide">Сақтау</button></form>`);
  $('#fadd').onsubmit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const q = D.quarters[f.area].map((x) => [dist({ lat, lon }, x), x.name]).sort((a, b) => a[0] - b[0])[0];
    const id = 'my' + Date.now(), g = checked(e.target);
    delete f.g;
    if (g.length) MY.goods[id] = g;
    MY.places.push({ id, lat, lon, ...f, q: q && q[0] < 4000 ? q[1] : undefined, date: new Date().toISOString().slice(0, 10) });
    on.add(f.cat);
    if (await saveMy()) { closePanel(); setMode(mode); toast('Нүкте қосылды'); } else MY.places.pop();
  };
}
const goodsBoxes = (have) => `<fieldset class="wide goods"><legend>Не сатады?</legend>${GOODS.map((g) => `<label><input type="checkbox" name="g" value="${g}" ${have.includes(g) ? 'checked' : ''}>${g}</label>`).join('')}</fieldset>`;
const checked = (f) => $$('input[name=g]:checked', f).map((x) => x.value);
function noteForm(id) {
  const p = places.find((x) => x.id === id); if (!p) return;
  panel(`<h2>${esc(title(p))}</h2><form id="fnote" class="form">${goodsBoxes(MY.goods[id] || [])}<label class="wide">Жазба: бағасы, жалдау ақысы, не жетіспейді<textarea name="t" rows="5" maxlength="1000">${esc(MY.notes[id])}</textarea></label><button class="primary wide">Сақтау</button></form>`);
  $('#fnote').onsubmit = async (e) => {
    e.preventDefault();
    const t = e.target.t.value.trim();
    if (t) MY.notes[id] = t; else delete MY.notes[id];
    const g = checked(e.target);
    if (g.length) MY.goods[id] = g; else delete MY.goods[id];
    if (await saveMy()) { closePanel(); map.closePopup(); renderFilters(); draw(); toast('Жазба сақталды'); }
  };
}
function priceForm(id) {
  const p = places.find((x) => x.id === id); if (!p) return;
  panel(`<h2>${esc(title(p))}: баға қосу</h2><form id="fprice" class="form">
    <label class="wide">Тауар<input name="name" required maxlength="80" placeholder="Мысалы, ерлер кроссовкасы"></label>
    <label>Бағасы, ₸<input name="price" type="number" min="1" required></label><label>Өлшемі<input name="unit" value="дана" maxlength="20"></label>
    <button class="primary wide">Сақтау</button></form>`);
  $('#fprice').onsubmit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    MY.prices.push({ ...f, price: Number(f.price), placeId: id, place: title(p), area: p.area, date: new Date().toISOString().slice(0, 10) });
    if (await saveMy()) { closePanel(); toast('Баға сақталды'); } else MY.prices.pop();
  };
}

/* ---------- Көшірме ---------- */
const myCount = (m) => m.places.length + m.prices.length + Object.keys(m.notes).length + Object.keys(m.goods).length;
async function exportMy() {
  const name = 'sauda-koshirme-' + new Date().toISOString().slice(0, 10) + '.json';
  const file = new File([JSON.stringify({ app: 'sauda-karta', ...MY }, null, 1)], name, { type: 'application/json' });
  // Телефонда «Бөлісу» терезесі ашылады: WhatsApp-қа, поштаға не файлдарға сақтауға болады
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name; a.click();
  toast('Көшірме жүктелді: ' + name);
}
// Бөтен не бүлінген файл картаны бұзбауы үшін тек танитын жазбаларды аламыз
function cleanMy(j) {
  if (j?.app !== 'sauda-karta') throw new Error('format');
  const list = (x) => (Array.isArray(x) ? x : []), obj = (x) => Object.entries(x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const str = (x, n) => (x == null ? undefined : String(x).slice(0, n)), key = ([k]) => k !== '__proto__';
  return {
    places: list(j.places).filter((p) => p && /^my\w+$/.test(p.id) && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Object.hasOwn(cats, p.cat) && Object.hasOwn(AREA, p.area))
      .map((p) => ({ id: p.id, lat: p.lat, lon: p.lon, cat: p.cat, area: p.area, name: str(p.name, 80), note: str(p.note, 500), q: str(p.q, 80), date: str(p.date, 10) })),
    prices: list(j.prices).filter((x) => x && Number.isFinite(x.price) && x.name)
      .map((x) => ({ name: str(x.name, 80), price: x.price, unit: str(x.unit, 20), placeId: str(x.placeId, 60), place: str(x.place, 120), area: str(x.area, 20), date: str(x.date, 10) ?? '' })),
    notes: Object.fromEntries(obj(j.notes).filter((e) => key(e) && typeof e[1] === 'string').map(([k, v]) => [k, v.slice(0, 1000)])),
    goods: Object.fromEntries(obj(j.goods).filter((e) => key(e) && Array.isArray(e[1])).map(([k, v]) => [k, v.filter((g) => GOODS.includes(g))]).filter((e) => e[1].length)),
  };
}
async function importMy(file) {
  let n;
  try { n = cleanMy(JSON.parse(await file.text())); } catch { return toast('Бұл сауда картасының көшірмесі емес.'); }
  const old = MY, id = (x) => JSON.stringify([x.name, x.price, x.unit, x.placeId, x.date]), have = new Set(MY.prices.map(id)), ids = new Set(MY.places.map((p) => p.id));
  // Қосып жазамыз: бұрынғы жазба өшпейді, бірдейі екі рет түспейді
  MY = { places: MY.places.concat(n.places.filter((p) => !ids.has(p.id))), prices: MY.prices.concat(n.prices.filter((x) => !have.has(id(x)))), notes: { ...n.notes, ...MY.notes }, goods: { ...n.goods, ...MY.goods } };
  const added = myCount(MY) - myCount(old);
  if (!(await saveMy())) { MY = old; return; }
  rerender(); toast(added ? `Көшірмеден ${added} жазба қосылды` : 'Бәрі бұрыннан бар екен, жаңа жазба жоқ');
}
/* ---------- Телефонға орнату ---------- */
let installEvt = null;
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const installHelp = () => !WEB || installed() ? '' : `<div class="card"><h4>Телефонға орнату</h4>
  <p><b>Android:</b> Chrome-да ашып, жоғарыдағы «Орнату» батырмасын басыңыз. Ол көрінбесе, ⋮ мәзірінен «Басты экранға қосу» не «Орнату» дегенді таңдаңыз.</p>
  <p><b>iPhone:</b> Safari-де ашып, «Бөлісу» белгісін басып, «Басты экранға қосу» («На экран Домой») дегенді таңдаңыз.</p>
  <p class="note">Алдымен орнатып алып, бағаны содан кейін жазыңыз: iPhone-да браузердегі жазба мен орнатылған приложениедегі жазба бөлек сақталады.</p></div>`;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); if (!WEB) return; installEvt = e; $('#btnInstall').hidden = false; });
addEventListener('appinstalled', () => { $('#btnInstall').hidden = true; toast('Орнатылды. Енді басты экраннан аша аласыз.'); });

/* ---------- Беттер ---------- */
const R = {};
R.compare = () => {
  const A = Object.keys(AREA), pop = F.population, by = {}, total = {};
  // Қосымша база тек Шымкентті толық қамтиды, сондықтан салыстыруға қосылмайды: әйтпесе нәтиже бұрмаланады
  const trade = places.filter((p) => isTrade(p) && p.src !== 'ov' && !['othershop', 'fuel'].includes(p.cat));
  for (const a of A) { const l = trade.filter((p) => p.area === a); total[a] = l.length; by[a] = Object.fromEntries(tally(l)); }
  const cs = Object.keys(cats).filter((c) => cats[c][1] === 'trade' && !['othershop', 'fuel'].includes(c));
  const share = (a, c) => (by[a][c] || 0) / total[a];
  const gap = (a) => cs.map((c) => ({ c, have: by[a][c] || 0, exp: share('shymkent', c) * total[a] })).filter((x) => x.exp >= 2 && x.have < x.exp * 0.6).sort((x, y) => (y.exp - y.have) - (x.exp - x.have));
  const subs = (a) => new Set(trade.filter((p) => p.area === a && p.sub).map((p) => p.sub));
  const S = subs('shymkent'), J = new Set([...subs('zhetisay'), ...subs('maqtaaral')]);
  const gapTable = (a) => { const g = gap(a); return g.length ? `<div class="scroll"><table><tr><th>Тауар түрі</th><th class="n">Картада бар</th><th class="n">Шымкенттегі үлеспен</th><th>Тексеру</th></tr>${g.map((x) => `<tr><td>${catName(x.c)}</td><td class="n">${x.have}</td><td class="n">≈ ${fmt(x.exp)}</td><td>${ext(gis(catName(x.c), a === 'zhetisay' ? { lat: 40.775, lon: 68.327 } : { lat: 40.84, lon: 68.5 }), '2GIS')}</td></tr>`).join('')}</table></div>` : '<p class="mut">Айтарлықтай айырма көрінбейді.</p>'; };
  return `<h2>Шымкент пен Жетісай, Мақтаарал</h2>
  <p class="lead">Картада тіркелген сауда нүктелері бойынша. Өзіңіз қосқан нүктелер де есепке кіреді, жанармай бекеттері мен тексерілмеген қосымша дерек кірмейді.</p>
  <div class="kpis">${A.map((a) => `<div class="card"><h4>${AREA[a]}</h4><strong>${fmt(total[a])}</strong><span class="mut">тіркелген сауда нүктесі<br>халқы ${fmt(pop[a])} (${source(pop.src)})</span></div>`).join('')}</div>
  <p class="note"><b>Бұл толық тізім емес.</b> Дерек ашық картадан алынады, оны еріктілер толтырады, сондықтан шағын дүкендердің көбі белгіленбеген, әсіресе Мақтааралда. Санды нақты дүкен саны деп емес, қай бағытты барып тексеру керегін көрсететін белгі деп оқыңыз.</p>
  <h3>Жетісай ауданында Шымкентке қарағанда сирек көрінетін тауарлар</h3>
  <p class="lead">«Шымкенттегі үлеспен» деген баған: егер Жетісайдағы дүкендердің құрамы Шымкенттегідей болса, осынша болар еді.</p>${gapTable('zhetisay')}
  <h3>Мақтаарал ауданында сирек көрінетіндер</h3>${gapTable('maqtaaral')}
  <h3>Шымкентте бар, Жетісай мен Мақтаарал картасында жоқ дүкен түрлері</h3>
  <p>${[...S].filter((x) => !J.has(x)).sort().map((x) => `<span class="tagx">${esc(x)}</span>`).join('') || '–'}</p>
  <h3>Керісінше: Жетісай, Мақтааралда бар, Шымкент картасында жоқ</h3>
  <p>${[...J].filter((x) => !S.has(x)).sort().map((x) => `<span class="tagx">${esc(x)}</span>`).join('') || 'Ондай түр жоқ.'}</p>
  <h3>Толық кесте</h3>
  <div class="scroll"><table><tr><th>Тауар түрі</th>${A.map((a) => `<th class="n">${AREA[a]}</th><th class="n">үлесі</th>`).join('')}</tr>
  ${cs.map((c) => `<tr><td>${catName(c)}</td>${A.map((a) => `<td class="n">${by[a][c] || 0}</td><td class="n mut">${fmt(share(a, c) * 100, 1)}%</td>`).join('')}</tr>`).join('')}</table></div>
  <h3>Сауда нүктесі ең көп шағын аудандар мен елді мекендер</h3>
  <p class="lead">Ең жақын орталыққа қарай бөлінген, сондықтан шекарасы шамамен.</p>
  <div class="kpis">${A.map((a) => `<div class="card"><h4>${AREA[a]}</h4>${tally(trade.filter((p) => p.area === a && p.q), (p) => p.q).slice(0, 10).map(([q, n]) => `<div class="row" style="justify-content:space-between"><span>${esc(q)}</span><span>${n}</span></div>`).join('')}</div>`).join('')}</div>
  <p><button id="csv">Барлық нысанды Excel үшін жүктеу (CSV)</button></p>`;
};
R.types = () => {
  const A = Object.keys(AREA), at = { shymkent: { lat: 42.32, lon: 69.59 }, zhetisay: { lat: 40.775, lon: 68.327 }, maqtaaral: { lat: 40.84, lon: 68.5 } };
  let zero = 0;
  const body = Object.keys(TYPES).map((g) => `<h3>${g}</h3><div class="scroll"><table class="types"><tr><th>Түрі</th>${A.map((a) => `<th class="n">${AREA[a]}</th>`).join('')}<th>Толық тізімі</th></tr>${ALLT.filter((t) => t.g === g).map((t) => {
    const n = A.map((a) => places.filter((p) => p.area === a && isType(p, t)).length);
    if (!n.some(Boolean)) zero++;
    return `<tr><td>${esc(t.name)}</td>${A.map((a, i) => `<td class="n">${n[i] ? `<button data-type="${t.name}" data-in="${a}">${n[i]}</button>` : '<span class="mut">жоқ</span>'}</td>`).join('')}<td>2ГИС: ${A.map((a) => ext(gis(t.q, at[a]), { shymkent: 'Шымкент', zhetisay: 'Жетісай', maqtaaral: 'Мақтаарал' }[a])).join(', ')}</td></tr>`;
  }).join('')}</table></div>`).join('');
  return `<h2>Сауда мен қызметтің барлық түрі</h2><p class="lead">Барлығы ${ALLT.length} түр. Санды бассаңыз, сол орындар картадан ашылады.</p>
  <p class="note">«Жоқ» деген сөз біздің ашық базада тіркелмегенін білдіреді, өмірде болуы мүмкін. Қазір ${zero} түр ешбір аймақта табылмады. Ондайды 2ГИС сілтемесінен қарап, тапқаныңызды картаға «Нүкте қосу» арқылы енгізіңіз.</p>${body}`;
};
R.markets = () => {
  const block = (a) => {
    const m = places.filter((p) => p.area === a && p.cat === 'market').sort((x, y) => !!y.name - !!x.name);
    const t = places.filter((p) => p.area === a && p.cat === 'mall' && p.name);
    return `<h3>${AREA[a]}: базар нүктесі ${m.length}, сауда орталығы ${t.length}</h3><div class="grid">${m.map((p) => {
      const f = marketFact(p), g = goodsAround(p);
      return `<div class="card"><h4>${esc(p.name || 'Атауы жазылмаған базар')}</h4><p class="mut">${esc([p.addr, p.q && p.q + ' маңы'].filter(Boolean).join(' · '))}</p>
      ${f ? `<p>${esc(f.text)} <span class="mut">${f.date}. ${source(f.src)}</span></p>` : ''}
      ${g.length ? `<p class="mut">200 м ішінде тіркелген дүкендер:</p><p>${tags(g)}</p>` : f ? '' : '<p class="mut">Не сатылатыны картада көрсетілмеген.</p>'}
      ${MY.notes[p.id] ? `<p><b>Жазбаңыз:</b> ${esc(MY.notes[p.id])}</p>` : ''}
      <div class="row"><button data-go="${esc(p.id)}">Картадан көру</button><button data-gonote="${esc(p.id)}">Жазба қосу</button>${p.name ? ext(gis(p.name, p), '2GIS') : ''}</div></div>`;
    }).join('')}</div>${t.length ? `<p><b>Сауда орталықтары:</b> ${t.map((p) => `<button data-go="${esc(p.id)}" style="margin:3px">${esc(p.name)}</button>`).join('')}</p>` : ''}`;
  };
  return `<h2>Базарлар мен сауда орталықтары</h2><p class="lead">${esc(F.marketCount.text)} ${F.marketCount.src.map(source).join(', ')}</p>
  <p class="note">Базар ішіндегі әр қатардың тауары мен бағасы ешбір ашық көзде жоқ. Базарды аралағанда «Жазба» мен «Баға қосу» арқылы жазып отырыңыз, бәрі осында жиналады.</p>${Object.keys(AREA).map(block).join('')}`;
};
R.prices = () => {
  const h = P.history || [], prev = h.length > 1 ? h.at(-2) : null;
  return `<h2>Бағалар</h2><p class="lead">Негізгі азық-түліктің орташа бағасы, ₸, ${esc(P.date || '')} жағдайына. Ұлттық статистика бюросының апталық бақылауы, ${source(P.urls.shymkent)}. Сайт мұны күн сайын тексеріп тұрады.</p>
  <p class="note">Жетісай бойынша бөлек баға жарияланбайды. Салыстыру үшін облыс орталығы Түркістан қаласының бағасы берілді, Жетісайда басқаша болуы мүмкін.</p>
  <div class="scroll"><table><tr><th>Тауар</th><th>Өлшемі</th><th class="n">Шымкент</th><th class="n">Түркістан қ.</th><th class="n">Айырмасы</th><th class="n">Қазақстан</th>${prev ? `<th class="n">${esc(prev.date)} бері</th>` : ''}</tr>
  ${P.items.map((i) => { const d = i.turkistan ? (i.shymkent / i.turkistan - 1) * 100 : null, o = prev?.shymkent[i.name]; return `<tr><td>${esc(i.name)}</td><td>${esc(i.unit)}</td><td class="n"><b>${fmt(i.shymkent)}</b></td><td class="n">${fmt(i.turkistan)}</td><td class="n">${d == null ? '–' : (d > 0 ? '+' : '') + fmt(d) + '%'}</td><td class="n">${fmt(i.kz)}</td>${prev ? `<td class="n">${o ? (i.shymkent > o ? '+' : '') + fmt(i.shymkent - o) + ' ₸' : '–'}</td>` : ''}</tr>`; }).join('')}</table></div>
  <p class="mut">«Айырмасы» Шымкенттегі баға Түркістаннан қанша пайызға қымбат не арзан екенін көрсетеді.</p>
  <h3>Гүл, бір талы</h3>
  <p class="lead">Шымкенттегі онлайн гүл дүкендерінің «...бастап» деген бағасы, ${esc(F.flowers.date)}. Мереке алдында қымбаттайды. ${F.flowers.src.map(source).join(', ')}</p>
  <div class="scroll"><table><tr><th>Гүл</th><th class="n">Бағасы, бастап</th></tr>${F.flowers.items.map(([n, a, b]) => `<tr><td>${esc(n)}</td><td class="n"><b>${range(a, b)}</b></td></tr>`).join('')}</table></div>
  <h3>Киім, памперс, құрылыс, тұрмыс тауарлары</h3>
  <p class="lead">Қазақстан бойынша satu.kz сайтындағы ұсыныстардың ортаңғы бағасы. Бұл Шымкент базарының бағасы емес, бағдар ғана. Бөтен тауарлар мен қымбат брендтер алып тасталған, аптасына бір рет жаңарады.</p>
  <div class="scroll"><table><tr><th>Тауар</th><th>Өлшемі</th><th class="n">Ортаңғы баға</th><th class="n">Көбіне</th><th class="n">Ұсыныс саны</th><th>Көзі</th></tr>${(P.goods || []).map((g) => `<tr><td>${esc(g.name)}</td><td>${esc(g.unit)}</td><td class="n"><b>${fmt(g.mid)} ₸</b></td><td class="n">${range(g.lo, g.hi)}</td><td class="n">${g.n}</td><td>${ext(g.url, 'satu.kz')}, ${esc(g.date)}</td></tr>`).join('')}</table></div>
  <p>Тізімде жоқ тауардың сенімді орташа бағасы табылмады, сондықтан жазылмады. Өзіңіз мына жерден қарай аласыз:</p>
  <div class="row">${[['Kaspi дүкені', 'https://kaspi.kz/shop/'], ['OLX Шымкент', 'https://www.olx.kz/shymkent/'], ['OLX Жетісай', 'https://www.olx.kz/jetysay/'], ['1688 (Қытай көтерме)', 'https://www.1688.com/']].map(([t, u]) => ext(u, t)).join(' · ')}</div>
  <h3>Сіз жазған бағалар</h3>${myPrices()}`;
};
const myPrices = () => MY.prices.length ? `<div class="scroll"><table><tr><th>Күні</th><th>Тауар</th><th class="n">Бағасы</th><th>Қайда</th><th></th></tr>${MY.prices.map((x, i) => `<tr><td>${esc(x.date)}</td><td>${esc(x.name)}</td><td class="n">${fmt(x.price)} ₸ / ${esc(x.unit)}</td><td>${esc(x.place)}, ${AREA[x.area] || ''}</td><td><button data-delprice="${i}">Өшіру</button></td></tr>`).join('')}</table></div>` : '<p class="mut">Әзірге жоқ. Картадан дүкенді не базарды басып, «Баға қосу» дегенді таңдаңыз.</p>';

const CALC = { buy: 40, qty: 100, kg: 0.5, cargo: 1.5, other: 0, duty: 0, vat: true, sell: 7000, tax: 2, rent: 150000, waste: 5 };
R.import = () => `<h2>Қытайдан әкеліп сату: есептегіш</h2>
  <p class="lead">Юань ${fmt(P.rates.CNY, 2)} ₸, доллар ${fmt(P.rates.USD, 2)} ₸ (Ұлттық банк, ${esc(P.rates.date)}). Төмендегі сандар тек мысал, өз тауарыңыздың санын қойыңыз.</p>
  <div class="cols"><form id="calc" class="form card">
  ${[['buy', 'Қытайдағы бағасы, юань/дана'], ['qty', 'Саны, дана'], ['kg', 'Бір дананың салмағы, кг'], ['cargo', 'Карго, $/кг'], ['duty', 'Кедендік баж, %'], ['other', 'Басқа шығын, партияға ₸'], ['sell', 'Сату бағасы, ₸/дана'], ['waste', 'Сатылмай қалатыны, %'], ['tax', 'Түсімнен салық, %'], ['rent', 'Айлық шығын: жалдау, жалақы, ₸']]
    .map(([k, l]) => `<label>${l}<input type="number" step="any" min="0" name="${k}" value="${CALC[k]}"></label>`).join('')}
  <label class="wide"><input type="checkbox" name="vat" ${CALC.vat ? 'checked' : ''}>Импорт ҚҚС 16% бөлек төленеді (карго бағасына кіріп кетсе, алып тастаңыз)</label></form>
  <div class="card"><table class="res" id="res"></table><p id="verdict"></p></div></div>
  <h3>Қайдан, қалай әкелуге болады</h3><div class="grid">${F.supply.map((s) => `<div class="card"><h4>${esc(s.title)}</h4><p>${esc(s.text)}</p><p class="note">${esc(s.warn)}</p><p class="mut">${source(s.src)}${s.src2 ? ', ' + source(s.src2) : ''}</p></div>`).join('')}</div>
  <p class="mut">Бұл ережелер мен тарифтер ${esc(F.checked)} күні тексерілді, автоматты жаңармайды.</p>`;
function calc() {
  const f = $('#calc'), v = {};
  for (const k in CALC) CALC[k] = v[k] = k === 'vat' ? f[k].checked : Math.max(0, Number(f[k].value) || 0);
  const goods = v.buy * P.rates.CNY * v.qty, cargo = v.kg * v.cargo * P.rates.USD * v.qty;
  const duty = (goods + cargo) * v.duty / 100, vat = v.vat ? (goods + cargo + duty) * 0.16 : 0;
  const total = goods + cargo + duty + vat + v.other, unit = v.qty ? total / v.qty : 0;
  const sold = v.qty * (1 - Math.min(v.waste, 100) / 100), rev = sold * v.sell, tax = rev * v.tax / 100, profit = rev - tax - total;
  const per = v.sell * (1 - v.tax / 100) - unit, be = per > 0 ? Math.ceil(v.rent / per) : null;
  const t = (n) => fmt(Math.round(n)) + ' ₸';
  $('#res').innerHTML = [['Тауардың өзі', t(goods)], ['Жеткізу', t(cargo)], ['Баж және ҚҚС', t(duty + vat)], ['Партияға кететін ақша', t(total)], ['Бір дананың өзіндік құны', t(unit)], ['Сатудан түсім', t(rev)], ['Салық', t(tax)],
    ['Партиядан пайда, айлық шығынсыз', `<span class="${profit >= 0 ? 'good' : 'bad'}">${t(profit)}</span>`], ['Айлық шығынды жабу үшін сату керек', be == null ? 'мүмкін емес' : fmt(be) + ' дана/ай']].map(([a, b]) => `<tr><td>${a}</td><td class="n">${b}</td></tr>`).join('');
  $('#verdict').textContent = per <= 0 ? 'Бұл бағамен әр данадан шығын болады.' : be > sold ? `Бір партия (${fmt(v.qty)} дана) бір айлық шығынды жаппайды: көбірек сату, қымбатырақ сату не шығынды азайту керек.` : `Айына ${fmt(be)} данадан артық сатсаңыз, пайда басталады.`;
}
R.news = () => {
  const sites = places.filter((p) => p.cat === 'site');
  const lst = (l, w) => l.length ? `<details ${l.length < 15 ? 'open' : ''}><summary>${w}: ${l.length}</summary>${l.slice(0, 80).map((p) => `<button data-lat="${p.lat}" data-lon="${p.lon}" data-a="${esc(p.area)}" data-c="${esc(p.cat)}" style="margin:3px">${esc(title(p))}, ${esc(p.q || AREA[p.area])}</button>`).join('')}</details>` : '';
  return `<h2>Не ашылды, не ашылайын деп жатыр</h2><p class="lead">Жаңалықтар ${esc(F.checked)} күні қолмен жиналды. Төмендегі карта өзгерістері автоматты жаңарады.</p>
  <div class="grid">${[...F.news].sort((a, b) => b.date.localeCompare(a.date)).map((n) => `<div class="card"><span class="tagx">${esc(n.state)}</span><span class="mut">${AREA[n.area]}, ${n.date}</span><h4>${esc(n.title)}</h4><p>${esc(n.text)}</p><p class="mut">${source(n.src)}</p></div>`).join('')}</div>
  <h3>Картада құрылыс деп белгіленген орындар</h3><p class="mut">Тұрғын үй құрылысы да кіреді.</p>${Object.keys(AREA).map((a) => `<p>${AREA[a]}: ${sites.filter((p) => p.area === a).length} ${ext(gis('Жаңа сауда орталығы ' + AREA[a]), '2GIS')}</p>`).join('')}
  <button id="showSites">Құрылыстарды картадан көру</button>
  <h3>Картадағы өзгерістер</h3>${CH.length ? CH.map((c) => `<div class="card" style="margin-bottom:10px"><b>${new Date(c.date).toLocaleString('ru-RU')}</b>${lst(c.added, 'Қосылды')}${lst(c.removed, 'Алынып тасталды')}</div>`).join('') : '<p class="mut">Сайт енді ғана іске қосылды. Келесі жаңартудан бастап қосылған және жойылған нүктелер осында шығады.</p>'}`;
};
R.mine = () => `<h2>Менің дерегім</h2><p class="lead">Өзіңіз не таныстарыңыз көрген дүкендер, бағалар, жазбалар. ${WEB ? 'Тек осы телефонда не браузерде сақталады, басқа адам көрмейді.' : 'Осы компьютерде сақталады, жаңарту кезінде өшпейді.'}</p>
  ${installHelp()}
  <h3>Көшірме</h3><p>${WEB ? 'Телефон ауысса не браузер дерегі тазартылса, жазбалар жоғалады. Анда-санда көшірмесін сақтап қойыңыз.' : 'Жазбаларды телефонға ауыстыру үшін көшірмесін сақтап, телефондағы приложениеден ашыңыз.'}</p>
  <div class="row"><button id="btnExport" class="primary" ${myCount(MY) ? '' : 'disabled'}>Көшірмені сақтау</button><button id="btnImport">Көшірмеден қайтару</button><input type="file" id="fileMy" accept=".json,application/json" hidden></div>
  <h3>Нүктелер: ${MY.places.length}</h3>${MY.places.length ? `<div class="scroll"><table><tr><th>Атауы</th><th>Түрі</th><th>Қайда</th><th>Қосымша</th><th></th></tr>${MY.places.map((p) => `<tr><td>${esc(p.name)}</td><td>${catName(p.cat)}</td><td>${esc([p.q, AREA[p.area]].filter(Boolean).join(', '))}</td><td>${esc(p.note)}</td><td class="row"><button data-go="${esc(p.id)}">Карта</button><button data-delplace="${esc(p.id)}">Өшіру</button></td></tr>`).join('')}</table></div>` : '<p class="mut">Әзірге жоқ. Картадағы «Нүкте қосу» батырмасын басыңыз.</p>'}
  <h3>Бағалар: ${MY.prices.length}</h3>${myPrices()}
  <h3>Не сататынын белгілеген дүкендер: ${Object.keys(MY.goods).length}</h3>${Object.entries(MY.goods).map(([id, g]) => { const p = places.find((x) => x.id === id); return `<div class="card" style="margin-bottom:8px"><b>${esc(p ? title(p) : 'Картадан алынған нысан')}</b><p>${esc(g.join(', '))}</p>${p ? `<button data-go="${esc(id)}">Картадан көру</button>` : ''}</div>`; }).join('') || '<p class="mut">Әзірге жоқ.</p>'}
  <h3>Жазбалар: ${Object.keys(MY.notes).length}</h3>${Object.entries(MY.notes).map(([id, t]) => { const p = places.find((x) => x.id === id); return `<div class="card" style="margin-bottom:8px"><b>${esc(p ? title(p) : 'Картадан алынған нысан')}</b><p>${esc(t)}</p>${p ? `<button data-go="${esc(id)}">Картадан көру</button>` : ''}</div>`; }).join('') || '<p class="mut">Әзірге жоқ.</p>'}`;

function show(t) {
  if (t !== 'map' && !R[t]) t = 'map';
  $$('.tab').forEach((s) => (s.hidden = s.id !== 'tab-' + t));
  $$('#tabs button').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === t));
  if (t === 'map') { map.invalidateSize(); declutter(); } else $('#tab-' + t).innerHTML = R[t]();
  if (t === 'import') { calc(); $('#calc').oninput = calc; $('#calc').onsubmit = (e) => e.preventDefault(); }
  if (t === 'advice') adviceReady();
  history.replaceState(null, '', '#' + t);
}
const rerender = () => show(location.hash.slice(1) || 'map');
function csv() {
  // Формула болып ашылып кетпеуі үшін =,+,-,@ басталған мәтіннің алдына ' қойылады
  const q = (s) => `"${String(s ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const rows = [['Аймақ', 'Түрі', 'Нақты түрі', 'Атауы', 'Маңы', 'Мекенжай', 'Ендік', 'Бойлық']].concat(places.filter((p) => p.cat !== 'signal').map((p) => [AREA[p.area], catName(p.cat), p.sub, p.name, p.q, p.addr, p.lat, p.lon]));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(q).join(';')).join('\r\n')], { type: 'text/csv' }));
  a.download = 'sauda-karta.csv'; a.click();
}
async function load() {
  const got = await Promise.all([...['places', 'prices', 'facts', 'changes'].map((x) => api(dataUrl(x))), loadMy(), api(dataUrl('trade')).catch(() => null)]);
  [D, P, F, CH, MY, TR] = got;
  if (!D || !P?.rates || !P.items?.length) throw new Error('empty');
  merge();
  $('#upd').textContent = 'Дерек: ' + new Date(D.updated).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
}
const stamp = () => new Date(D.updated).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
async function reload() {
  const b = $('#btnRefresh'), old = D.updated; b.disabled = true;
  try {
    await load(); renderFilters(); draw(); rerender();
    toast(!navigator.onLine ? `Интернет жоқ. Сақталған дерек: ${stamp()}` : D.updated === old ? `Ең соңғы дерек осы: ${stamp()}. Күніне бір рет жаңарады.` : `Дерек жаңарды: ${stamp()}`);
  } catch { toast('Жүктелмеді. Интернетті тексеріңіз.'); }
  b.disabled = false;
}
let polling = false;
async function poll() {
  if (polling) return;
  polling = true;
  const b = $('#btnRefresh'); b.disabled = true;
  let s;
  try {
    do { await new Promise((r) => setTimeout(r, 1500)); s = await api('/api/status'); $('#upd').textContent = s.message; } while (s.running);
    await load(); if (map) { renderFilters(); draw(); rerender(); } else start();
    toast(s.errors.length ? 'Кейбірі жаңармады, ескі дерек қалды. ' + s.errors.join('; ') : 'Дерек жаңарды');
  } catch { toast('Сервермен байланыс жоқ. start.bat терезесін тексеріңіз.'); }
  b.disabled = false; polling = false;
}
function start() {
  for (const c in cats) if (!OFF.includes(c)) on.add(c);
  $('#tab-map').hidden = false;
  initMap(); setArea('shymkent'); rerender();
}

document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.tab) show(d.tab);
  else if (d.area) setArea(d.area);
  else if (d.chip) { chip = chip === d.chip ? null : d.chip; type = null; renderFilters(); draw(); }
  else if (d.type) {
    type = type === d.type && !d.in ? null : d.type; chip = typeOf(d.type).g;
    if (d.in) { $('#search').value = ''; show('map'); setArea(d.in); } else { renderFilters(); draw(); }
  }
  else if (b.id === 'btnQuarter') { const c = map.getCenter(); analyse(c.lat, c.lng, 1000); $('#side').classList.remove('open'); }
  else if (d.group) { const cs = Object.keys(cats).filter((c) => cats[c][2] === d.group), all = cs.every((c) => on.has(c)); cs.forEach((c) => (all ? on.delete(c) : on.add(c))); renderFilters(); draw(); }
  else if (d.note) { map.closePopup(); noteForm(d.note); }
  else if (d.price) { map.closePopup(); priceForm(d.price); }
  else if (d.go) goTo(places.find((p) => p.id === d.go));
  else if (d.gonote) { goTo(places.find((p) => p.id === d.gonote)); noteForm(d.gonote); }
  else if (d.lat) goTo({ lat: +d.lat, lon: +d.lon, area: d.a, cat: d.c });
  else if (d.delprice) { if (confirm('Бұл баға өшірілсін бе?')) { MY.prices.splice(+d.delprice, 1); await saveMy(); rerender(); } }
  else if (d.delplace) { if (confirm('Бұл нүкте өшірілсін бе?')) { MY.places = MY.places.filter((p) => p.id !== d.delplace); await saveMy(); rerender(); } }
  else if (b.classList.contains('x')) closePanel();
  else if (b.id === 'btnAnalyse') setMode('analyse');
  else if (b.id === 'btnAdd') setMode('add');
  else if (b.id === 'btnFilter') $('#side').classList.toggle('open');
  else if (b.id === 'csv') csv();
  else if (b.id === 'showSites') { on.add('site'); show('map'); setArea('all'); }
  else if (b.id === 'btnExport') exportMy();
  else if (b.id === 'btnImport') $('#fileMy').click();
  else if (b.id === 'btnInstall') { b.hidden = true; installEvt?.prompt(); installEvt = null; }
  else if (b.id === 'btnRefresh' && WEB) { if (D) reload(); else location.reload(); }
  else if (b.id === 'btnRefresh') { await post('/api/refresh').catch(() => {}); poll(); }
});
$('#filters').addEventListener('change', (e) => { e.target.checked ? on.add(e.target.value) : on.delete(e.target.value); renderFilters(); draw(); });
document.addEventListener('change', (e) => { if (e.target.id === 'fileMy' && e.target.files[0]) importMy(e.target.files[0]); });
let typing;
$('#search').addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(() => { renderFilters(); draw(); }, 250); });
$('#quarter').addEventListener('change', (e) => {
  $('#btnQuarter').hidden = !e.target.value;
  renderFilters(); draw();
  const q = Object.entries(D.quarters).filter(([a]) => area === 'all' || a === area).flatMap(([, l]) => l).find((x) => x.name === e.target.value);
  if (q) map.setView([q.lat, q.lon], 15.5);
});
$('#showOv').addEventListener('change', (e) => { showOv = e.target.checked; renderFilters(); draw(); });

if (WEB) {
  load().then(start).then(() => {
    if (!navigator.onLine) toast(`Интернет жоқ. Сақталған дерек: ${stamp()}`);
    if (myCount(MY)) navigator.storage?.persist?.();
  }).catch((e) => { console.error(e); toast('Дерек жүктелмеді. Интернетті тексеріп, «Жаңарту» батырмасын басыңыз.'); });
  navigator.serviceWorker?.register('sw.js', { updateViaCache: 'none' }).catch((e) => console.error(e));
} else load().then(start).then(async () => { if ((await api('/api/status')).running) poll(); }).catch(() => { $('#upd').textContent = 'Дерек алғаш рет жүктелуде...'; poll(); });
