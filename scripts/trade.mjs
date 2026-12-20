// Қазақстанның ресми импорты (БҰҰ Comtrade, дерегін Қазақстан кедені береді).
// Тауар қай айда көп әкелінеді, қай елден келеді, сұраныс өсіп жатыр ма – соны көрсетеді.
const HS = '6109,6110,6201,6202,6203,6204,6111,6115,6402,6403,6404,9503,9619,8518,8504,8516,8508,8414,8415,7323,6912,3924,6302,6301,9404,5703,5702,8481,8467,9405,3304,3402,4820,9608,4202,4011,8708,0603,9505,9506,8712,9403,3917,3920,6505,7117'.split(',');
const PARTNERS = { 156: 'Қытай', 643: 'Ресей', 792: 'Түркия', 860: 'Өзбекстан', 417: 'Қырғызстан' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function query(type, period, partner) {
  const u = `https://comtradeapi.un.org/public/v1/preview/C/${type}/HS?reporterCode=398&period=${period}&partnerCode=${partner}&cmdCode=${HS.join(',')}&flowCode=M&motCode=0&customsCode=C00&partner2Code=0`;
  for (let i = 0; i < 5; i++) {
    await wait(2500); // Тегін сервис: жиі сұрамаймыз
    const r = await fetch(u, { signal: AbortSignal.timeout(60000) });
    if (r.ok) return (await r.json()).data || [];
    if (r.status !== 429) throw new Error('Comtrade HTTP ' + r.status);
  }
  throw new Error('Comtrade жауап бермеді');
}

export async function fetchTrade(now = new Date()) {
  const Y = now.getFullYear(), hs = Object.fromEntries(HS.map((h) => [h, { m: {}, share: {} }]));
  // Соңғы толық жыл: дерек бірнеше ай кешігеді, сондықтан керек болса бір жыл артқа шегінеміз
  let full = 0;
  for (const y of [Y - 1, Y - 2]) {
    const l = await query('A', y, '0,' + Object.keys(PARTNERS).join(','));
    if (!l.length) continue;
    full = y;
    for (const h of HS) {
      const all = l.find((x) => x.cmdCode === h && x.partnerCode === 0)?.primaryValue;
      if (all) for (const p in PARTNERS) hs[h].share[PARTNERS[p]] = Math.round(((l.find((x) => x.cmdCode === h && x.partnerCode === +p)?.primaryValue || 0) / all) * 1000) / 10;
    }
    break;
  }
  let last = '';
  for (const y of new Set([full, Y])) for (let m = 1; m <= 12; m++) {
    const p = `${y}${String(m).padStart(2, '0')}`;
    if (y === Y && m > now.getMonth()) break;
    const l = await query('M', p, 156);
    if (!l.length) { if (y === Y) break; continue; }
    last = p;
    for (const x of l) (hs[x.cmdCode].m[y] ??= Array(12).fill(null))[m - 1] = Math.round(x.primaryValue / 1000);
  }
  if (!full || !last) throw new Error('Comtrade дерегі бос');
  return { full, last, hs, url: 'https://comtradeplus.un.org/', checked: now.toISOString() };
}
