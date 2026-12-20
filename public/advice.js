'use strict';
// «Сауда анализі» беті: әр ниша бойынша баға, маусым, қайдан әкелу, есеп, қай жерде сату және айына қарай кеңес
const MON = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const PH = { A: ['Тапсырыс беру', 'a'], S: ['Сату', 's'], D: ['Қалдықты сату', 'd'], W: ['Күту', 'w'], Y: ['Бірқалыпты', 'y'] };
const VERD = {
  go: ['✅', 'Қазір бастауға болады', 'Есептеп, аз партиямен нарыққа кіруге болатын бағыттар.'],
  care: ['🟡', 'Болады, бірақ сақ болыңыз', 'Қазір кіруге болады, бірақ тәуекелі бар. Тек сынама партиямен.'],
  sell: ['🛒', 'Сату маусымы, енді әкелуге кеш', 'Қытайдан келгенше маусым өтеді. Жергілікті көтермеден аз-аздан алып сатуға ғана болады.'],
  no: ['⛔', 'Қазір әкелмеңіз', 'Қазір сұраныс жоқ не бітіп барады. Қашан қайта қарау керегі жазылған.'],
};
// Қытайдың Жаңа жылы: бұл кезде фабрикалар мен карго бірнеше апта тоқтайды
const CNY_DAY = { 2027: '6 ақпан', 2028: '26 қаңтар', 2029: '13 ақпан' };
const MARK_FROM = '2027-03-31';
let TR = null, niche = null, nArea = 'shymkent';
const now = () => new Date();
// «ноябрь 2026» дегенді қазақшалаймыз
const RU = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const period = (s) => { const [m, y] = String(s).toLowerCase().split(' '), i = RU.indexOf(m); return i < 0 ? s : `${y} жылғы ${MON[i]}`; };

// Қытайдан ресми импорт: осы жылғы айларды былтырғы дәл сол айлармен салыстырамыз
function trend(n) {
  if (!TR || !n.hs.length) return null;
  const Y = Number(TR.last.slice(0, 4)), k = Number(TR.last.slice(4));
  let a = 0, b = 0;
  for (const h of n.hs) for (let i = 0; i < k; i++) { const m = TR.hs[h]?.m || {}; if (m[Y]?.[i] != null && m[Y - 1]?.[i] != null) { a += m[Y][i]; b += m[Y - 1][i]; } }
  return b && Y > TR.full ? { pct: Math.round((a / b - 1) * 100), k, Y } : null;
}
const season = (n) => Array.from({ length: 12 }, (_, i) => n.hs.reduce((s, h) => s + (TR?.hs[h]?.m[TR.full]?.[i] || 0), 0));
const shares = (n) => {
  const w = {}; let all = 0;
  for (const h of n.hs) { const t = TR?.hs[h]; if (!t) continue; const cn = t.share['Қытай'], v = cn ? (t.m[TR.full] || []).reduce((a, b) => a + (b || 0), 0) / cn * 100 : 0; all += v; for (const c in t.share) w[c] = (w[c] || 0) + v * t.share[c]; }
  return all ? Object.entries(w).map(([c, v]) => [c, v / all]).sort((a, b) => b[1] - a[1]) : [];
};
const rivals = (n, a) => places.filter((p) => p.area === a && n.types.some((t) => isType(p, typeOf(t))));
// Айларды «қыркүйек–қараша» түрінде жазамыз, желтоқсаннан қаңтарға өтетінін де ескереміз
function months(n, ch) {
  const on = [...n.year].map((c) => ch.includes(c)), out = [];
  if (on.every(Boolean)) return 'жыл бойы';
  for (let i = 0; i < 12; i++) if (on[i] && !on[(i + 11) % 12]) { let j = i; while (on[(j + 1) % 12]) j++; out.push(i === j ? MON[i] : MON[i] + '–' + MON[j % 12]); }
  return out.join(', ');
}
function verdict(n) {
  const d = now(), m = d.getMonth(), ph = n.year[m], t = trend(n), why = [];
  let v = ph === 'W' || ph === 'D' ? 'no' : ph === 'S' ? (n.local ? 'go' : 'sell') : 'go';
  const drop = t && t.pct <= -30;
  if (v === 'go' && (n.diff >= 2 || drop)) v = 'care';
  const A = months(n, 'A'), S = months(n, 'S');
  if (ph === 'A') why.push(`${cap(MON[m])} – келесі маусымға тапсырыс беретін уақыт. Сатылымы: ${S}.`);
  if (ph === 'S') why.push(n.local ? `Қазір сату маусымы: ${S}.` : `Қазір сатылып жатыр (${S}), бірақ Қытайдан тауар 7–45 күн жүреді. Келесі тапсырыс: ${A}.`);
  if (ph === 'D') why.push(`Маусым бітіп барады. Қолда бары болса, арзандатып сатып бітіріңіз. Келесі тапсырыс: ${A || S}.`);
  if (ph === 'W') why.push(`Қазір маусымы емес. ${A ? 'Тапсырыс беретін уақыт' : 'Маусымы'}: ${A || S}.`);
  if (ph === 'Y') why.push('Сұранысы жыл бойы, маусымға қатты тәуелді емес.');
  why.push(n.why);
  if (t && Math.abs(t.pct) >= 15) why.push(t.pct > 0 ? `Қытайдан ресми импорты ${t.Y} жылғы алғашқы ${t.k} айда былтырғыдан ${t.pct}% көп: саудагерлер көбірек әкеліп жатыр, бәсеке де өседі.` : `Қытайдан ресми импорты ${t.Y} жылғы алғашқы ${t.k} айда былтырғыдан ${-t.pct}% аз. Себебі белгісіз: сұраныстың азаюы да, жұрттың шетел сайттарынан тікелей алуы да мүмкін.`);
  if (n.mark) why.push(d.toISOString().slice(0, 10) < MARK_FROM ? 'Киім мен тоқыманы таңбалау 2027 жылғы 31 наурызда басталады. Нақты қай тауар қашан кіретінін және қалдық тауармен не істеу керегін көп әкелмес бұрын анықтаңыз.' : 'Киім мен тоқыманы таңбалау басталған: тауарыңыз тізімде бар-жоғын тексеріңіз.');
  if (n.must) why.push(n.must);
  if (!n.local && n.zh && 'AY'.includes(ph) && (m === 11 || m === 0)) { const y = m === 11 ? d.getFullYear() + 1 : d.getFullYear(); if (CNY_DAY[y]) why.push(`Қытайдың Жаңа жылы ${y} жылы ${CNY_DAY[y]}: сол маңда фабрикалар бірнеше апта жабылады. Қаңтардың ортасына дейін үлгермесеңіз, ақпанның соңын күтіңіз.`); }
  return { v, ph, why, t };
}
const sDiff = { 1: 'бастауға жеңіл', 2: 'орташа қиын', 3: 'бастаушыға қиын' };
const gN = (name) => (P.goods || []).find((g) => g.name === name);
const st = (name) => P.stat?.items.find((i) => i.name === name);
function headPrice(n) {
  const s = n.stat && st(n.stat[0]), g = n.goods.map(gN).find(Boolean);
  if (s) { const z = nArea !== 'shymkent'; return z ? (s.turkistan ? `${s.name}: ${fmt(s.turkistan)} ₸ (Түркістан қ.)` : '') : `${s.name}: ${fmt(s.shymkent)} ₸`; }
  return g ? `${g.name}: ${fmt(g.mid)} ₸ (ҚР)` : n.flowers ? `${F.flowers.items[0][0]}: ${fmt(F.flowers.items[0][1])} ₸` : 'Сенімді орташа баға табылмады';
}
const areaSeg = () => `<div class="seg wideseg">${Object.entries(AREA).map(([k, v]) => `<button data-narea="${k}" aria-pressed="${k === nArea}">${v.replace(' ауданы', '')}</button>`).join('')}</div>`;

function listPage() {
  const d = now(), by = { go: [], care: [], sell: [], no: [] };
  for (const n of NICHES) by[verdict(n).v].push(n);
  const M = F.economy;
  return `<h2>Сауда анализі</h2>
  <p class="lead">Қазір ${MON[d.getMonth()]}. Қай тауарды әкелуге, қайсысын күтуге болатыны осы айға қарай есептелді, ай ауысқанда өзі жаңарады. Нишаны бассаңыз, толық анализі ашылады.</p>
  ${areaSeg()}
  ${Object.entries(VERD).map(([k, [ic, t, s]]) => by[k].length ? `<h3>${ic} ${t}: ${by[k].length}</h3><p class="lead">${s}</p><div class="ngrid">${by[k].sort((a, b) => a.diff - b.diff).map((n) => {
    const x = verdict(n), r = rivals(n, nArea).length;
    return `<button class="ncard v-${k}" data-niche="${n.id}"><span class="nic">${n.ic}</span><span><b>${esc(n.name)}</b><span class="np">${esc(headPrice(n))}</span><small>${k === 'no' ? (months(n, 'A') ? 'Тапсырыс: ' + months(n, 'A') : 'Маусымы: ' + months(n, 'S')) : x.ph === 'Y' ? 'Жыл бойы сатылады' : 'Сатылымы: ' + months(n, 'S')} · ${sDiff[n.diff]} · картада ${r} орын</small></span></button>`;
  }).join('')}</div>` : '').join('')}
  <h3>Қазақстандағы жалпы жағдай</h3>
  <div class="grid">${M.items.map((i) => `<div class="card"><h4>${esc(i.t)}</h4><p>${esc(i.x)}</p><p class="mut">${esc(i.d)}. ${source(i.src)}</p></div>`).join('')}</div>
  <p class="note"><b>Қорытынды.</b> ${esc(M.sum)}</p>
  <h3>Кеңес қалай шығады</h3>
  <p>Нақты дерек: ресми баға мен қымбаттау (Ұлттық статистика бюросы), айлық импорт (кеден дерегі, БҰҰ Comtrade), картадағы бәсекелестер саны, валюта бағамы. Маусым айлары, қиындық деңгейі, салмақ пен «қалай сату керек» деген кеңестер – осы деректерге және ауа райына сүйенген менің бағам, ресми дерек емес. Пайдаға ешкім кепілдік бере алмайды: үлкен ақша салмас бұрын 5–10 саудагерден сұрап, сынама партиямен тексеріңіз.</p>`;
}

function priceTable(n) {
  const rows = (n.stat || []).map(st).filter(Boolean), gs = n.goods.map(gN).filter(Boolean), mine = MY.prices.filter((x) => n.re.test(x.name));
  const z = nArea !== 'shymkent', gap = rows.filter((r) => r.turkistan).map((r) => [r.name, (r.shymkent / r.turkistan - 1) * 100]).sort((a, b) => b[1] - a[1])[0];
  let h = '';
  if (rows.length) h += `<div class="scroll"><table><tr><th>Тауар</th><th class="n">Шымкент</th><th class="n">Түркістан қ.</th><th class="n">Қазақстан</th></tr>${rows.map((r) => `<tr><td>${esc(r.name)}</td><td class="n"><b>${fmt(r.shymkent)} ₸</b></td><td class="n">${r.turkistan ? fmt(r.turkistan) + ' ₸' : '–'}</td><td class="n">${r.kz ? fmt(r.kz) + ' ₸' : '–'}</td></tr>`).join('')}</table></div><p class="mut">Ресми орташа баға, ${esc(period(P.stat.period))}. ${source(P.stat.url)}. Жетісай мен Мақтааралға бөлек баға жарияланбайды, ең жақыны – Түркістан қаласы.</p>${gap && gap[1] >= 8 && n.local ? `<p><b>Айырмасы:</b> ${esc(gap[0])} Шымкентте Түркістаннан ${fmt(gap[1])}% қымбат. Аудандағы нақты бағаны біліп, жол шығынын шегеріп есептеңіз.</p>` : ''}`;
  if (gs.length) h += `<div class="scroll"><table><tr><th>Тауар</th><th class="n">Ортаңғы баға, Қазақстан</th><th class="n">Көбіне</th><th class="n">Ұсыныс саны</th></tr>${gs.map((g) => `<tr><td>${esc(g.name)}, ${esc(g.unit)}</td><td class="n"><b>${fmt(g.mid)} ₸</b></td><td class="n">${range(g.lo, g.hi)}</td><td class="n">${g.n}</td></tr>`).join('')}</table></div><p class="mut">satu.kz ұсыныстары, ${esc(gs[0].date)}. <b>Бұл ${z ? AREA[nArea].replace(' ауданы', '') : 'Шымкент'} базарының бағасы емес</b>: мұндай тауарға қала не аудан бойынша ашық баға жоқ. Базарда арзанырақ болуы мүмкін.</p>`;
  if (n.flowers) h += `<div class="scroll"><table><tr><th>Гүл, бір талы</th><th class="n">Шымкент, бастап</th></tr>${F.flowers.items.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td class="n"><b>${range(b, c)}</b></td></tr>`).join('')}</table></div><p class="mut">Онлайн дүкендер, ${esc(F.flowers.date)}.</p>`;
  if (!h) h = '<p>Бұл тауардың сенімді орташа бағасы табылмады, сондықтан жазылмады. Төмендегі сілтемеден қарап, есептегішке өзіңіз қойыңыз.</p>';
  if (n.kaspi) h += `<p>${esc(n.kaspi)} ${source('https://dattoria.com/blog/deshevye-ili-dorogie-tovary-kaspi-2026/')}</p>`;
  if (mine.length) h += `<p><b>Сіз жазған баға:</b> ${mine.map((x) => `${esc(x.name)} – ${fmt(x.price)} ₸, ${esc(x.place)} (${esc(x.date)})`).join('; ')}</p>`;
  const q = encodeURIComponent(n.q.replace(/ /g, '-'));
  const inf = !n.noInfl && P.stat?.infl[n.infl];
  if (inf != null && inf !== false) h += `<p>Осы топтағы тауар бір жылда Қазақстанда <b>${inf > 0 ? fmt(inf, 1) + '% қымбаттады' : fmt(-inf, 1) + '% арзандады'}</b> (${esc(period(P.stat.period))}).</p>`;
  return h + `<p>Жергілікті бағаны қарау: ${ext('https://www.olx.kz/shymkent/q-' + q + '/', 'OLX Шымкент')} · ${ext('https://www.olx.kz/jetysay/q-' + q + '/', 'OLX Жетісай')} · ${ext('https://kaspi.kz/shop/search/?text=' + encodeURIComponent(n.q), 'Kaspi')}</p>`;
}
function seasonBlock(n) {
  const m = now().getMonth(), s = season(n), mx = Math.max(...s), top = s.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 3).map((x) => x[1]).sort((a, b) => a - b);
  const strip = `<div class="strip">${[...n.year].map((c, i) => `<div class="p-${PH[c][1]}${i === m ? ' cur' : ''}"><b>${cap(MON[i]).slice(0, 3)}</b><span>${PH[c][0]}</span></div>`).join('')}</div>`;
  const tr = trend(n);
  const bars = mx ? `<h4>Қытайдан ресми импорт, ${TR.full} жыл, айлар бойынша</h4><div class="bars" role="img" aria-label="Айлық импорт: ${s.map((v, i) => MON[i] + ' ' + fmt(v / 1000, 1)).join(', ')} млн доллар">${s.map((v, i) => `<div data-tip="${cap(MON[i])}: ${fmt(v / 1000, 1)} млн $" tabindex="0"><i style="height:${Math.max(1, (v / mx) * 100)}%"></i><span>${cap(MON[i]).slice(0, 3)}</span></div>`).join('')}</div><p class="mut">Ең көп әкелінген айлар: ${top.map((i) => MON[i]).join(', ')}. Кеден коды: ${n.hs.join(', ')}${n.id === 'kidswear' ? ' (тек сәби киімі, ірі балаларға бөлек код жоқ)' : n.id === 'auto' ? ' (қосалқы бөлшек, ұсақ керек-жарақ кірмейді)' : ''}. ${source(TR.url)}${tr ? `. ${tr.Y} жылғы алғашқы ${tr.k} ай былтырғыға қарағанда ${tr.pct > 0 ? '+' : ''}${tr.pct}%` : ''}.</p>` : '';
  return strip + bars;
}
function where(n) {
  const c = Object.keys(AREA).map((a) => { const l = rivals(n, a); return [a, l.length, l.length / F.population[a] * 1e5, l]; });
  const mineL = c.find((x) => x[0] === nArea)[3], have = new Set(mineL.map((p) => p.q));
  const spots = tally(places.filter((p) => p.area === nArea && isTrade(p) && p.q), (p) => p.q);
  const cl = tally(mineL.filter((p) => p.q), (p) => p.q).slice(0, 4), free = spots.filter(([q, k]) => k >= 8 && !have.has(q)).slice(0, 6);
  const t = n.types[0];
  return `<div class="scroll"><table><tr><th>Аймақ</th><th class="n">Картада осындай орын</th><th class="n">100 мың тұрғынға</th><th></th></tr>${c.map(([a, k, r]) => `<tr><td>${AREA[a]}</td><td class="n"><b>${k}</b></td><td class="n">${fmt(r, 1)}</td><td>${k ? `<button data-type="${t}" data-in="${a}">Картадан көру</button>` : ext(gis(typeOf(t).q + ' ' + AREA[a].replace(' ауданы', '')), '2ГИС-тен тексеру')}</td></tr>`).join('')}</table></div>
  ${cl.length ? `<p><b>${AREA[nArea]}, бәсекелес шоғырланған жер:</b> ${cl.map(([q, k]) => `${esc(q)} (${k})`).join(', ')}. Базар тауары үшін бұл жақсы белгі: адам сол жерге әдейі барады.</p>` : ''}
  ${free.length ? `<p><b>Дүкен көп, бірақ картада осындайы жоқ маңдар:</b> ${free.map(([q]) => esc(q)).join(', ')}. Барып, расында жоқ па, көзбен тексеріңіз.</p>` : ''}
  <p class="mut">Картада жоқ дегені өмірде жоқ дегенді білдірмейді, әсіресе Жетісай мен Мақтааралда.</p><p>${esc(n.sell)}</p>`;
}
const NC = {};
function ncalcForm(n) {
  const g = n.ref && gN(n.ref), s = n.local && n.stat && st(n.stat[0]), v = NC[n.id] ??= { sell: g?.mid ?? (s ? (nArea === 'shymkent' ? s.shymkent : s.turkistan || s.shymkent) : ''), buy: '', kg: n.kg ?? 1, cargo: n.local ? 0 : 2, keep: n.local ? 15 : 35, waste: n.local ? 5 : 10, tax: 2, white: !n.local };
  const f = (k, l) => `<label>${l}<input type="number" step="any" min="0" name="${k}" value="${v[k]}"></label>`;
  return `<div class="cols"><form id="ncalc" class="form card" data-id="${n.id}"><p class="wide mut">Үлгі: ${esc(n.ref || n.stat?.[0] || n.name)}. Бәрін өз тауарыңызға қарай өзгертіңіз.</p>
  ${f('sell', 'Сату бағасы, ₸')}${f('buy', n.local ? 'Көтерме бағасы, ₸' : 'Қытайдағы бағасы, юань')}${n.local ? f('cargo', 'Жеткізу, ₸/дана') : f('kg', 'Салмағы, кг (шамамен)') + f('cargo', 'Карго, $/кг')}${f('keep', 'Өзіңізде қалатыны, сату бағасынан %')}${f('waste', 'Сатылмай қалатыны, %')}${f('tax', 'Түсімнен салық, %')}
  ${n.local ? '' : `<label class="wide"><input type="checkbox" name="white" ${v.white ? 'checked' : ''}>Кедендік баж бен ҚҚС 16% бөлек төленеді (карго бағасына кірсе, алып тастаңыз)</label>`}</form><div class="card" id="nres"></div></div>
  <p class="mut">«Өзіңізде қалатыны»: жалдау, жарнама, жол, жалақы және таза пайда осыдан шығады. ${n.local ? '' : `Карго жарнамада 0,8–1,5 $/кг-дан басталады, мұнда сақтықпен 2 $ алынды. Баж: ${n.duty ? dutyText(n.duty) + (n.duty.q ? ' (болжам, ставкасы әлі тексерілмеген)' : '') + ' ' + source('https://www.alta.ru/ett/') : 'бұл тауарға нақты ставка тексерілмеген, есепке кірмейді, кеден брокерінен сұраңыз'}. Нақты ставка тауардың кодына байланысты. `}Салық 2%: Шымкент, Жетісай, Мақтааралдағы 2026 жылғы оңайлатылған декларация ставкасы, 2027 жылғысын 1414-тен тексеріңіз.</p>`;
}
const dutyText = (d) => d.u ? `жұбына ${String(d.u).replace('.', ',')} еуро` : d.p && d.e ? `${d.p}%, бірақ кг үшін кемінде ${String(d.e).replace('.', ',')} еуро` : d.p ? `шамамен ${d.p}%-ға дейін` : `кг үшін ${String(d.e).replace('.', ',')} еуро`;
function ncost(n, v, x) {
  if (n.local) return x + v.cargo;
  const goods = x * P.rates.CNY, cargo = v.kg * v.cargo * P.rates.USD, b = goods + cargo, d = n.duty || {};
  const duty = v.white ? Math.max(b * (d.p || 0) / 100, (d.e || 0) * v.kg * P.rates.EUR) + (d.u || 0) * P.rates.EUR : 0;
  return b + duty + (v.white ? (b + duty) * 0.16 : 0);
}
function ncalc() {
  const f = $('#ncalc'), n = NICHES.find((x) => x.id === f.dataset.id), v = NC[n.id];
  for (const k in v) if (f[k]) v[k] = k === 'white' ? f[k].checked : f[k].value === '' ? '' : Math.max(0, Number(f[k].value) || 0);
  const t = (x) => fmt(Math.round(x)) + ' ₸', cur = n.local ? ' ₸' : ' юань', out = $('#nres');
  if (!v.sell) { out.innerHTML = '<p>Сату бағасын жазыңыз: базардан, OLX не Kaspi-ден қараңыз.</p>'; return; }
  const net = v.sell * (1 - Math.min(v.waste, 100) / 100) * (1 - v.tax / 100), lim = net - v.sell * v.keep / 100;
  let lo = 0, hi = 1e7;
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (ncost(n, v, mid) <= lim) lo = mid; else hi = mid; }
  const ok = ncost(n, v, 0) < lim;
  let h = ok ? `<p>Осыдан қымбатқа алмаңыз:</p><p class="big">${fmt(lo, n.local ? 0 : 1)}${cur}</p><p class="mut">${n.local ? '' : `≈ ${t(lo * P.rates.CNY)}. `}Әкелудің бәрін қосқандағы өзіндік құны ${t(lim)}-ден аспауы керек.</p>` : '<p class="bad"><b>Бұл бағамен тиімсіз.</b></p><p>Жеткізу мен салықтың өзі шектен асады. Қымбатырақ сату, жеңіл тауар таңдау не жергілікті көтермеден алу керек.</p>';
  if (v.buy) {
    const c = ncost(n, v, v.buy), pr = net - c, pct = pr / v.sell * 100;
    h += `<table class="res"><tr><td>Бір дананың өзіндік құны</td><td class="n">${t(c)}</td></tr><tr><td>Бір данадан қалатыны</td><td class="n"><span class="${pr > 0 ? 'good' : 'bad'}">${t(pr)} (${fmt(pct)}%)</span></td></tr><tr><td>Сынама 30 данаға керек ақша</td><td class="n">${t(c * 30)}</td></tr></table><p><b>${pr <= 0 ? '⛔ Шығын. Алмаңыз.' : pct < v.keep ? '🟡 Пайда бар, бірақ өзіңіз қойған шектен аз.' : '✅ Бағасы жарайды. Енді сынама партиямен тексеріңіз.'}</b></p>`;
  } else h += `<p>${n.local ? 'Көтерме бағасын' : '1688 не Қорғастағы бағасын'} жазсаңыз, нақты пайдасы шығады.</p>`;
  out.innerHTML = h;
}
function nichePage(n) {
  const { v, why } = verdict(n), [ic, t] = VERD[v], sh = shares(n);
  return `<p><button data-niche="">← Барлық ниша</button></p><h2>${n.ic} ${esc(n.name)}</h2>${areaSeg()}
  <div class="verd v-${v}"><h3>${ic} ${t}</h3><ul>${why.map((w) => `<li>${esc(w)}</li>`).join('')}</ul><p class="mut">Қиындығы: ${sDiff[n.diff]}. Картада ${AREA[nArea]} бойынша ${rivals(n, nArea).length} бәсекелес орын.</p></div>
  <h3>Орташа бағасы</h3>${priceTable(n)}
  <h3>Қашан әкелу, қашан сату</h3>${seasonBlock(n)}
  <h3>Қай жерден, қалай әкелу</h3><p>${esc(n.from)}</p>
  ${sh.length ? `<p><b>${TR.full} жылы Қазақстанға ресми импорт қай елден келді</b> (ақшалай үлесі): ${sh.map(([c, p]) => `${c} ${fmt(p, p < 1 ? 1 : 0)}%`).join(', ')}${sh.reduce((a, b) => a + b[1], 0) < 98 ? ', қалғаны басқа елдер' : ''}.</p>` : ''}
  ${n.zh ? `<p>${ext('https://www.1688.com/', '1688.com')} сайтында іздейтін сөз: <b lang="zh" class="zh">${n.zh}</b></p>` : ''}
  ${n.local ? '' : '<p class="mut">Қорғас, карго, құжат ережелері «Қытайдан әкелу» бетінде. Өзбекстан тауарына СТ-1 сертификаты болса, баж нөл болуы мүмкін, ҚҚС бәрібір төленеді: мұны кеденнен нақтылаңыз.</p>'}
  <h3>Қанша бағаға алса тиімді</h3>${ncalcForm(n)}
  <h3>Қай жерде, қалай сату</h3>${where(n)}
  <h3>Неден сақтану керек</h3><p class="note">${esc(n.risk)}</p>
  <h3>Бірінші қадам</h3><ol><li>Базарда 5 сатушыдан бағасын және қай үлгі тез өтетінін сұрап, «Баға қосу» арқылы жазыңыз.</li><li>2–3 жеткізушінің бағасын алып, жоғарыдағы есептегішке қойыңыз.</li><li>Тек жоғалтса да қиналмайтын ақшаға 20–30 дана сынама алыңыз.</li><li>Үш аптада жартысы сатылса, көбейтіңіз. Сатылмаса, басқа үлгіге не нишаға ауысыңыз.</li></ol>`;
}
R.advice = () => { const n = NICHES.find((x) => x.id === niche); return n ? nichePage(n) : listPage(); };
function adviceReady() { const f = $('#ncalc'); if (f) { ncalc(); f.oninput = ncalc; f.onsubmit = (e) => e.preventDefault(); } }
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-niche],button[data-narea]'); if (!b) return;
  const top = b.dataset.niche != null, y = $('#tab-advice').scrollTop;
  if (top) niche = b.dataset.niche || null; else nArea = b.dataset.narea;
  show('advice');
  $('#tab-advice').scrollTop = top ? 0 : y;
});
