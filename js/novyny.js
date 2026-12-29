// Розділ «Новини та комунальний інформер» — ревізія 29.12.2026 («давай … все пункты»): новини міста самі приходять із
// Telegram, картки комунальних служб читаються стовпчиками, «Вивіз сміття» враховує зміни дня, шукає будь-який дім і
// знає час у приватному секторі. Поки що бета: файл вантажиться лише з ?tiles=1 (index.html, поруч із rozdily.js),
// решта бачить розділ, як було. Стоїть перед app.js: той бачить (NF), що файл на місці, і віддає сюди малювання.
// Вигляд — css/novyny.css. Дані: alert.yaml (картки), data/smittya.yaml (маршрути), /public/news (сервер «Адмінки ВО»:
// дописи каналу з міськими хештегами — TAGS у його news.js — та рядки «приватний сектор»; сповіщень про них немає).

function nfOn() { return document.documentElement.classList.contains('beta-mode'); }

// ===== Три частини розділу =====
// «Надо разделить новости с тг с коммунальными новостями. а то новости города трудно найти»: новини міста — окремо й першими.
// Лимонний лишився за новинами (він і на плитці), у комунальних — свій колір. Для всіх — перенести в NX_RGB і NX_ICO (js/rozdily.js)
const NF_KIND = { 'city-news': 'news', 'alert-feed': 'communal' }; // частина → які картки alert.yaml у ній
if (typeof NX_RGB !== 'undefined') {
  NX_RGB['city-news'] = NX_RGB['alert-feed']; NX_RGB['alert-feed'] = '0,225,255';
  NX_ICO['city-news'] = 'news'; NX_ICO['alert-feed'] = 'wrench';
}
// Кличе app.js, коли його власні списки вже готові (як і rbJoin)
function nfJoin() {
  if (!NF) return;
  document.querySelector('.tab-alert.communal').insertAdjacentHTML('afterend', '<div class="tab-alert" onclick="switchAppTab(\'city-news\', this, \'alert\')">Новини міста</div>');
  document.getElementById('alert-feed').insertAdjacentHTML('beforebegin', '<div id="city-news" class="content-section"><div id="nf-city"></div></div>');
  TILE_MERGES.news.parts.splice(0, 1, ['city-news', 'alert', 'Новини міста', '#FFF350'], ['alert-feed', 'alert', 'Комунальні', '#00E1FF']);
  PUSH_GO.news = ['city-news', 'alert', loadAlerts];
}

// ===== Дні й час =====
const NF_MONTHS = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
const NF_WEEK = ['неділя', 'понеділок', 'вівторок', 'середа', 'четвер', 'п’ятниця', 'субота'], NF_WD = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const nfPad = n => (n < 10 ? '0' : '') + n;
const nfCap = s => s.charAt(0).toUpperCase() + s.slice(1);
function nfAdd(iso, days) { const t = new Date(iso + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + days); return t.toISOString().slice(0, 10); }
const nfWeek = iso => new Date(iso + 'T12:00:00Z').getUTCDay();
const nfDate = iso => +iso.slice(8) + ' ' + NF_MONTHS[+iso.slice(5, 7) - 1];
// Рік у повідомленнях не пишуть: беремо той, з яким день найближчий до `near`
function nfNear(day, month, near) {
  const y = +near.slice(0, 4), t = Date.parse(near + 'T12:00:00Z');
  return [y - 1, y, y + 1].map(x => x + '-' + nfPad(month) + '-' + nfPad(day))
    .sort((a, b) => Math.abs(Date.parse(a + 'T12:00:00Z') - t) - Math.abs(Date.parse(b + 'T12:00:00Z') - t))[0];
}
const nfMin = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
function nfPlus(time, shift) { const m = (nfMin(time) + shift + 1440) % 1440; return nfPad(Math.floor(m / 60)) + ':' + nfPad(m % 60); }
// Дата моменту за Києвом: «2026-12-29»
const nfKyiv = ms => { const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ms)).forEach(x => { p[x.type] = x.value; }); return p.year + '-' + p.month + '-' + p.day; };

// ===== Повідомлення служб: дні, час і адреси =====
// Рядок дня: «29 грудня (на 2 години пізніше звичного часу):», «З 26 листопада по 02 грудня (…):», «13–16 та 18 квітня (…):»,
// «29 грудня, приватний сектор:», «17 листопада з 08:00 до 16:30»
const NF_M = '(' + NF_MONTHS.join('|') + ')';
const NF_HEAD = new RegExp('^(?:(з|від)\\s+)?(\\d{1,2}(?:\\s*(?:[-–—,]|та|і|й)\\s*\\d{1,2})*)\\s+' + NF_M
  + '(?:\\s*(?:[-–—]|по|до|та|і|й)\\s*(\\d{1,2})\\s+' + NF_M + ')?(?:\\s+\\d{4}(?:\\s*(?:року|р\\.?))?)?(?=[\\s,(:.]|$)(.*)$', 'i');
const NF_NUM = { одну: 1, дві: 2, три: 3, чотири: 4 };
// «на півтори години пізніше» → 90; «раніше» — з мінусом; зсуву немає — null
function nfShift(text) {
  const m = /на\s+(?:(півтори)\s+годин|(пів\s?годин)|(\d+)[.,](\d)\s+годин|(\d+|одну|дві|три|чотири)\s+годин\S*(?:\s+(?:і\s+|та\s+)?(\d+)\s*хв)?|(\d+)\s*хв|(годину))/i.exec(text);
  if (!m) return null;
  const n = m[1] ? 90 : m[2] ? 30 : m[3] ? +m[3] * 60 + +m[4] * 6 : m[5] ? (NF_NUM[m[5].toLowerCase()] || +m[5]) * 60 + (+m[6] || 0) : m[7] ? +m[7] : 60;
  return /раніше/i.test(text) ? -n : n;
}
// Скільки — словами: «на 2 години», «на півтори години», «на 2 години 30 хвилин»
function nfShiftWords(shift) {
  const n = Math.abs(shift), h = Math.floor(n / 60), m = n % 60, way = shift < 0 ? ' раніше' : ' пізніше';
  if (n === 90) return 'на півтори години' + way;
  const w = (x, a, b, c) => x + ' ' + (x % 10 === 1 && x % 100 !== 11 ? a : x % 10 >= 2 && x % 10 <= 4 && (x % 100 < 12 || x % 100 > 14) ? b : c);
  return 'на ' + (h ? w(h, 'годину', 'години', 'годин') : '') + (h && m ? ' ' : '') + (m ? w(m, 'хвилину', 'хвилини', 'хвилин') : '') + way;
}
function nfDays(m, near) {
  const month = NF_MONTHS.indexOf(m[3].toLowerCase()) + 1, days = [];
  if (m[4]) { // «з 25 травня по 31 травня»
    const from = nfNear(+m[2].match(/\d+/)[0], month, near), to = nfNear(+m[4], NF_MONTHS.indexOf(m[5].toLowerCase()) + 1, from);
    for (let d = from; d <= to && days.length < 62; d = nfAdd(d, 1)) days.push(d);
    return days.length ? days : [from];
  }
  m[2].split(/,|та|і|й/i).forEach(part => {
    const n = part.match(/\d+/g); if (!n) return;
    for (let x = +n[0]; x <= +(n[1] || n[0]) && days.length < 62; x++) days.push(nfNear(x, month, near));
  });
  return days;
}
// «вул.Степова 67,77» → { street: 'вул. Степова', houses: '67, 77' }
function nfAddress(text) {
  const s = text.replace(/^(вул|бул|б|пров|просп)\.(?=\S)/i, '$1. ').replace(/([а-яіїєґ])(\d)/gi, '$1 $2').replace(/(\d[а-яa-z]?),(?=\d)/gi, '$1, ')
    .replace(/\s+/g, ' ').replace(/[\s;.,]+$/, '').trim();
  const m = /^(\D*[^\d\s:,])\s*:?\s+(\d.*)$/.exec(s);
  return m ? { street: m[1], houses: m[2] } : { street: s.replace(/\s*:$/, ''), houses: '' };
}
// Повідомлення → { lead, blocks: [{ days, open, date, shift, off, priv, hours, words, rows, note }], tail }. Немає рядків з адресами
// під датою — null: показуємо текстом, як написано
function nfParse(text, near, until) {
  const lead = [], tail = [], blocks = [];
  let block = null, gap = false;
  String(text || '').replace(/<\/?b>/g, '').split('\n').forEach(raw => {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (!line) { gap = true; return; }
    const bullet = /^[•·▪◦*]\s*/.test(line), m = !bullet && line.length < 170 ? NF_HEAD.exec(line) : null;
    if (m) {
      const more = m[6].trim(), clean = x => x.replace(/^[\s,.:—–-]+|[\s,:.—–-]+$/g, ''), priv = /приватн/i.test(more);
      const words = [more.replace(/\(.+\)/, ' ').replace(/приватн\S*\s+сектор[а-яіїєґ]*/i, ' '), (/\((.+)\)/.exec(more) || [, ''])[1]].map(clean).filter(Boolean).join(' — ');
      const hours = /(?:з\s+)?(\d{1,2}[:.]\d{2})\s*(?:до|по|-|–|—)\s*(\d{1,2}[:.]\d{2})/i.exec(words), days = nfDays(m, near), open = !!m[1] && !m[4];
      if (open) for (let d = nfAdd(days[0], 1), last = until && until > days[0] ? until : nfAdd(days[0], 6); d <= last && days.length < 62; d = nfAdd(d, 1)) days.push(d);
      block = { days, date: line.slice(0, line.length - m[6].length).trim(), priv, off: /не буде|відмін|скасов/i.test(more),
        hours: hours ? [hours[1], hours[2]].map(t => t.replace('.', ':')) : null, rest: hours ? clean(words.replace(hours[0], ' ')) : '', shift: hours ? null : nfShift(more), words, rows: [], note: [] };
      blocks.push(block); gap = false;
      return;
    }
    if (!block) { lead.push(line); return; }
    const body = line.replace(/^[•·▪◦*]\s*/, ''), t = /^(\d{1,2})[:.](\d{2})\s*[—–-]?\s*(?=\D)/.exec(body);
    if (/^(?:с|смт|село)\.?\s+[^\d:]+:?$/i.test(body)) { block.rows.push({ sub: body.replace(/\s*:$/, '') }); gap = false; return; }
    if (bullet || t || (!gap && /^(?:вул|бул|б|пров|просп)\S*\s/i.test(body))) {
      const a = nfAddress(t ? body.slice(t[0].length) : body);
      block.rows.push({ time: t ? nfPad(+t[1]) + ':' + t[2] : '', street: a.street, houses: a.houses });
      gap = false;
    } else (gap ? tail : block.note).push(line);
  });
  const filled = blocks.filter(b => b.rows.some(r => r.street));
  blocks.forEach(b => { b.own = !b.off && b.rows.some(r => r.time) && (b.priv || (b.shift === null && !b.hours && b.rows.every(r => r.sub || r.time))); }); // у кожної адреси свій час
  return filled.length && filled.length === blocks.length ? { lead, blocks, tail } : null;
}
function nfKind(item) {
  const t = ((item.title || '') + ' ' + (item.text || '')).toLowerCase();
  if (/вивоз\S*\s+сміття|побутов\S*\s+відход/.test(t)) return 'waste';
  if (/подач\S*\s+води|водопостач|відключ\S*\s+вод/.test(t)) return 'water';
  if (/електропостач|електромереж|електроенерг|відключ\S*\s+світл/.test(t)) return 'power';
  return '';
}

// ===== Адреса, яку шукають =====
const nfFold = s => smFold(String(s || '').replace(/[«»"()]/g, ' '));
const NF_SKIP = /^(?:вул|вулиця|улица|ул|бульвар|бул|б-р|бр|б|пров|провулок|просп|проспект|буд|будинок|дим|дом|д|м|мисто|город|г|вильногирськ|вильногорськ|вольногорск)$/;
const nfWords = s => nfFold(s).replace(/[.,:;]/g, ' ').split(' ').filter(w => w && !NF_SKIP.test(w));
// Назви, як їх кажуть і пишуть російською чи по-старому (права частина — як у графіку)
const NF_RU = [['молодежная', 'молодіжна'], ['центральная', 'центральна'], ['садовая', 'садова'], ['степная', 'степова'], ['строителей', 'будівельників'],
  ['горняков', 'горняків'], ['гірників', 'горняків'], ['мира', 'миру'], ['защитников', 'захисників'], ['энтузиастов', 'ентузіастів'], ['зеленая', 'зелена'],
  ['новая', 'нова'], ['украинская', 'українська'], ['привокзальная', 'привокзальна'], ['хмельницкого', 'хмельницького'], ['криничанская', 'криничанська'],
  ['олейника', 'олійника'], ['калиновая', 'калинова'], ['каштановая', 'каштанова'], ['славянская', 'слов’янська'], ['барвинковая', 'барвінкова'],
  ['днепровская', 'дніпровська'], ['смерековая', 'смерекова'], ['ландышей', 'конвалій'], ['промышленная', 'промислова']].map(p => p.map(w => smFoldLater(w)));
// smFold живе в app.js, а він — після цього файлу: згортаємо тими самими правилами тут
function smFoldLater(s) { return s.toLowerCase().replace(/[ʼ'’`´]/g, '').replace(/[іїийы]/g, 'и').replace(/[еєэё]/g, 'е').replace(/ґ/g, 'г'); }
function nfQuery(raw) {
  const s = nfFold(raw).replace(/[.,;:№#]/g, ' ').replace(/(^|\s)(?:кв|квартира|пидизд|подъезд|поверх|етаж)\s*\d+\S*/g, ' ')
    .replace(/([а-яa-z])(\d)/g, '$1 $2').replace(/(\d)\s*-\s*([а-я])(?![а-я])/g, '$1$2').replace(/(\d)\s+([а-я])(?=\s|$)/g, '$1$2');
  const all = s.split(' ').filter(w => w && !NF_SKIP.test(w));
  return { street: all.filter(w => !/^\d/.test(w)), house: all.filter(w => /^\d/.test(w))[0] || '' };
}
// Кожне слово запиту — початок якогось слова назви (чи його російського двійника); закінчення може бути інше
function nfStreetHas(words, tokens, soft) {
  return tokens.every(t => {
    const k = soft && t.length > 5 ? t.slice(0, -2) : t;
    return words.some(w => w.indexOf(k) === 0) || (k.length > 2 && NF_RU.some(p => p[0].indexOf(k) === 0 && words.indexOf(p[1]) >= 0));
  });
}
const nfSameStreet = (a, b) => { const s = a.length < b.length ? a : b, l = s === a ? b : a; return s.length > 0 && s.every(w => l.indexOf(w) >= 0); };
// «4-6, 13/7, 28-36 (парні)» → номери й проміжки
function nfHouses(raw) {
  return nfFold(raw).replace(/[;.]/g, ',').split(',').map(x => x.trim()).filter(Boolean).map(x => {
    const m = /^(\d+)\s*[-–—]\s*(\d+)\s*(непарн|парн)?/.exec(x);
    return m && +m[2] > +m[1] ? { a: +m[1], b: +m[2], odd: m[3] ? (m[3] === 'парн' ? 0 : 1) : null } : { n: x.replace(/\s+.*$/, '') };
  });
}
const nfHas = (houses, h) => houses.some(x => (x.n ? x.n === h : /^\d+$/.test(h) && +h >= x.a && +h <= x.b && (x.odd === null || +h % 2 === x.odd)));
const nfLike = (houses, h) => houses.some(x => (x.n ? parseInt(x.n, 10) === parseInt(h, 10) : parseInt(h, 10) >= x.a && parseInt(h, 10) <= x.b));
const nfMeet = (a, b) => a.some(x => (x.n ? nfHas(b, x.n) : b.some(y => (y.n ? nfHas([x], y.n) : x.a <= y.b && y.a <= x.b))));

// ===== Що є зараз =====
// Час у приватному секторі — за останніми повідомленнями на 29.12.2026: доки сервер не дав свіжіших
const NF_PRIV = [
  ['2026-12-29', '29 грудня, приватний сектор:\n19:05 — вул. Смерекова 1, 9, 22\n19:10 — вул. Нова 1, 26\n19:25 — вул. Конвалій 20, 31\n19:30 — вул. Дніпровська 29\n19:35 — вул. Нова 26\n19:40 — вул. Барвінкова 4, 14, 22\n19:45 — вул. Слов\'янська 24, 14, 2\n19:55 — вул. Каштанова 6\n20:00 — вул. Калинова 6\n20:10 — вул. Олійника 6\n20:15 — вул. Степова 13/1\n20:25 — вул. Шевченко 9, 19, 29'],
  ['2026-12-24', '24 грудня, приватний сектор:\n19:15 — вул. Українська 5, 25\n19:25 — вул. Привокзальна 5, 6, 16, 19, 26, 37, 49, 61, 75\n20:00 — вул. Хмельницького 10, 16, 24\n20:20 — вул. Степова 45, 51\n20:30 — вул. Криничанська 10, 20, 30'],
  ['2026-12-16', '16 грудня, приватний сектор:\n19:10 — вул. Степова 61/2\n19:30 — вул. Зелена 10, 16, 24, 30\n20:00 — вул. Гоголя 10, 16, 24, 30\n20:20 — вул. Степова 67, 77\n20:30 — вул. Тарасова 10, 16, 24, 30']
];
const NF_API = 'https://dopysy-scheduler.dopysy-scheduler.workers.dev/public/news';
let nfCards = null;                               // чинні картки: [{ item, kind, msg }]; null — ще не завантажились
let nfNews = { at: 0, news: [], waste: [] };      // із сервера (або з пам'яті браузера, доки він не відповів)
let nfAsked = 0, nfDown = false, nfOpened = {}, nfDrawn = '';
const nfToday = () => getKyivDateISO();
const nfNow = () => { const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()); return nfMin(p) || 0; }; // хвилин від півночі за Києвом
const nfStore = (key, value) => { try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch (e) { return null; } return null; };

// Рядки карток «Сміття» на день, свіжіша картка — перша: [{ block, row, words, houses }]. own — зі своїм часом у кожній
// адресі (приватний сектор), інакше — зі зсувом чи скасуванням
function nfRowsOn(iso, own) {
  const out = [];
  (nfCards || []).forEach(c => { if (c.kind === 'waste' && c.msg) c.msg.blocks.forEach(b => {
    if (b.own === own && b.days.indexOf(iso) >= 0) b.rows.forEach(r => { if (r.street) out.push({ block: b, row: r, words: nfWords(r.street), houses: nfHouses(r.houses) }); });
  }); });
  return out;
}
// Приватний сектор: у кожного дня тижня — останнє повідомлення, найновіші дні першими: [{ iso, rows }]
function nfPrivate(today) {
  const days = {}, from = {}; let src = 0;
  const add = (iso, rows) => { if (iso > nfAdd(today, 7) || iso < nfAdd(today, -60)) return; if (!days[iso]) { days[iso] = []; from[iso] = src; } if (from[iso] === src) days[iso] = days[iso].concat(rows); };
  const take = msg => { src++; if (msg) msg.blocks.forEach(b => { if (b.own && !b.off) b.days.forEach(d => add(d, b.rows.filter(r => r.time).map(r => ({ time: r.time, street: r.street, houses: r.houses, priv: b.priv })))); }); };
  (nfCards || []).forEach(c => { if (c.kind === 'waste') take(c.msg); });
  nfNews.waste.forEach(w => take(nfParse(w.text, nfKyiv(w.at))));
  NF_PRIV.forEach(p => take(nfParse(p[1], p[0])));
  const seen = {};
  return Object.keys(days).sort().reverse().filter(iso => { const w = nfWeek(iso); if (seen[w] || !days[iso].length) return false; seen[w] = true; return true; }).map(iso => ({ iso, rows: days[iso] }));
}
// Про які маршрути повідомлення: спершу той, чиї зупинки пояснюють найбільше його адрес, решту адрес — наступний.
// Дім може стояти на двох маршрутах (Варена 7 — №1 і №2): зсув одного не чіпає часу іншого. { номер: адреси }
function nfRoutes(block) {
  if (block.of === allGarbageRoutes) return block.at;
  const stops = allGarbageRoutes.map(r => r.stops.map(st => { const a = nfAddress(st.address); return { words: nfWords(a.street), houses: nfHouses(a.houses) }; }));
  let rest = [];
  block.rows.forEach(r => { if (r.street) { const words = nfWords(r.street), list = nfHouses(r.houses); (list.length ? list : [null]).forEach(x => rest.push({ words, x })); } });
  const at = {};
  for (;;) {
    let best = -1, most = [];
    stops.forEach((list, ri) => { const mine = at[ri] ? [] : rest.filter(t => list.some(st => nfHit(t, st))); if (mine.length > most.length) { most = mine; best = ri; } });
    if (best < 0) break;
    at[best] = most; rest = rest.filter(t => most.indexOf(t) < 0);
  }
  block.of = allGarbageRoutes; block.at = at;
  return at;
}
const nfHit = (t, st) => nfSameStreet(t.words, st.words) && (!t.x || nfMeet([t.x], st.houses));
// Зупинки маршрутів: час того дня (у неділю — недільний) і зміна з картки (hit)
function nfStops(iso) {
  const sunday = nfWeek(iso) === 0, blocks = nfOnce(nfRowsOn(iso, false).map(r => r.block)), out = [];
  allGarbageRoutes.forEach((route, ri) => route.stops.forEach(st => {
    const a = nfAddress(st.address), s = { ri, route: route.name, address: a.street + (a.houses ? ' ' + a.houses : ''), street: a.street, words: nfWords(a.street), houses: nfHouses(a.houses), week: st.time, sun: st.sunday };
    s.usual = sunday && st.sunday ? st.sunday : st.time;
    s.hit = blocks.filter(b => (nfRoutes(b)[ri] || []).some(t => nfHit(t, s)))[0] || null;
    out.push(s);
  }));
  return out;
}
// Зміна для будинку на маршруті: спершу повідомлення, де названо сам дім, інакше — його зупинку
function nfChange(ri, words, house, mine, blocks) {
  return blocks.filter(b => (nfRoutes(b)[ri] || []).some(t => t.x && nfSameStreet(t.words, words) && nfHas([t.x], house)))[0] || (mine.filter(x => x.hit)[0] || {}).hit || null;
}
const nfTime = (usual, block) => (usual && block && block.shift ? nfPlus(usual, block.shift) : usual);

// ===== Картка служби =====
function nfRowsHtml(block) {
  const timed = block.rows.some(r => r.time);
  return `<div class="nf-g${timed ? ' nf-gt' : ''}">${block.rows.map(r => (r.sub ? `<div class="nf-sub">${escapeHTML(r.sub)}</div>`
    : timed ? `<div class="nf-row"><b>${escapeHTML(r.time || '—')}</b><span>${escapeHTML(r.street + (r.houses ? ' ' + r.houses : ''))}</span></div>`
    : `<div class="nf-row"><span>${escapeHTML(r.street)}</span><b>${escapeHTML(r.houses)}</b></div>`)).join('')}</div>`;
}
function nfWhen(block, today) {
  return block.days.indexOf(today) >= 0 ? 'сьогодні' : block.days[0] === nfAdd(today, 1) ? 'завтра' : '';
}
function nfBlockHtml(block, today) {
  const when = nfWhen(block, today);
  // «на 2 години пізніше звичного часу» — крупно; «ранковий і вечірній рейси — …» — рядком над цим
  const parts = block.hours ? [block.rest, 'з ' + block.hours[0] + ' до ' + block.hours[1]] : (/^(.*?\S)\s+[—–-]\s+(на\s.+)$/i.exec(block.words) || [, '', block.words]).slice(1);
  return `<div class="nf-d${block.off ? ' nf-off' : ''}"><div class="nf-dh"><b>${escapeHTML(block.date)}</b>${block.priv ? '<span>приватний сектор</span>' : ''}${when ? `<i>${when}</i>` : ''}</div>`
    + (parts[0] ? `<div class="nf-ride">${escapeHTML(nfCap(parts[0]))}</div>` : '') + (parts[1] ? `<div class="nf-big">${escapeHTML(nfCap(parts[1]))}</div>` : '')
    + nfRowsHtml(block) + (block.note.length ? `<p class="nf-p">${block.note.map(escapeHTML).join('<br>')}</p>` : '') + '</div>';
}
// Запобіжник: кожне слово й число повідомлення є в картці. Бракує хоч одного — покажемо текстом, як написано
function nfWhole(text, html) {
  const words = x => (x.toLowerCase().match(/[a-zа-яіїєґ]+|\d+/g) || []).map(w => w.replace(/^0+(?=\d)/, '')), have = {};
  words(html.replace(/<[^>]+>|&#?\w+;/g, ' ')).forEach(w => { have[w] = (have[w] || 0) + 1; });
  return words(String(text).replace(/<\/?b>/g, ' ')).every(w => have[w]-- > 0);
}
function nfCardHtml(card, today) {
  const i = card.item, m = card.msg;
  let body = m ? (m.lead.length ? `<p class="nf-p nf-lead">${m.lead.map(escapeHTML).join('<br>')}</p>` : '') + m.blocks.map(b => nfBlockHtml(b, today)).join('')
      + (m.tail.length ? `<p class="nf-p">${m.tail.map(escapeHTML).join('<br>')}</p>` : '')
    : '';
  if (i.text && !(m && nfWhole(i.text, body))) body = `<div class="og-text">${nfTextHtml(i.text)}</div>`;
  return `<article class="nb nb-news nf-c" style="--rgb:${NX_RGB[i._kind === 'communal' ? 'alert-feed' : 'city-news']}">${i.title ? `<h3>${escapeHTML(i.title)}${i.isNewItem ? NEW_BADGE_HTML : ''}</h3>` : ''}${body}</article>`;
}
// Текст: абзаци, жирне й посилання — решта знаків як є
function nfTextHtml(text) {
  return String(text).trim().split(/\n\s*\n/).map(p => `<p>${escapeHTML(p.trim()).replace(/&lt;(\/?)b&gt;/g, '<$1b>')
    .replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)»]/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`).replace(/\n/g, '<br>')}</p>`).join('');
}

// ===== Новини міста =====
if (typeof OG_VIEWS !== 'undefined') {
  OG_COLORS.news = NX_RGB['city-news'];
  OG_VIEWS.news = item => ({
    color: 'news', photos: item.photos, cls: 'og-wf', title: item.title, under: '', price: '', text: nfTextHtml(item.text), facts: '', calls: '',
    top: `<span class="og-src">${ogIcon('news')}${escapeHTML(nfCap(nfAgo(item.at)))}</span>`,
    foot: `<a class="nf-tg" href="https://t.me/volnogorsk/${item.id}" target="_blank" rel="noopener">${ogIcon('send')}${item.video ? 'Дивитися відео в Telegram' : 'Відкрити в Telegram'}</a>`
  });
}
function nfAgo(at) {
  const iso = nfKyiv(at), today = nfToday();
  return iso === today ? 'сьогодні' : iso === nfAdd(today, -1) ? 'вчора' : nfDate(iso);
}
// Значок на початку заголовка («🎁 …») на картці зайвий: у розділі свої, намальовані
const nfTitle = s => { const t = s.replace(/^[^\p{L}\p{N}«"„(#]+/u, ''); return t || s; };
// Вузький телефон: дуже довге слово не влазить у картку цілком — переносимо за складами, а не обриваємо на останній літері
const nfSoft = s => innerWidth > 384 ? s : s.replace(/[а-яіїєґ’ʼ']{16,}/gi, w => w.replace(/[аеиіоуєїюя](?=[бвгґджзйклмнпрстфхцчшщ]{1,2}ь?[аеиіоуєїюя])/gi, (v, i) => (i > 1 && i < w.length - 3 ? v + '\u00AD' : v)));
function nfNewsHtml() {
  return nfNews.news.length ? `<div class="og-g og-gf nf-n">${nfNews.news.map(x => {
    const item = { id: x.id, at: x.at, title: nfTitle(x.title), text: x.text, photos: x.photos, video: x.video }, id = 'news' + x.id;
    ogItems.set(id, { kind: 'news', item });
    return ogPicCard(id, { kind: 'news', icon: 'news', photos: item.photos, src: nfCap(nfAgo(x.at)), by: x.video ? 'відео' : '', name: nfSoft(item.title), more: '', go: 'Читати', cls: 'og-cs' });
  }).join('')}</div>` : '';
}
function nfTake(d) {
  const ok = x => x && x.id > 0 && x.at > 0 && typeof x.text === 'string';
  if (!d || !Array.isArray(d.news)) return false;
  nfNews = { at: +d.at || 0, waste: (Array.isArray(d.waste) ? d.waste : []).filter(ok),
    news: d.news.filter(x => ok(x) && x.title).map(x => ({ id: +x.id, at: +x.at, title: String(x.title), text: x.text, video: !!x.video, photos: (Array.isArray(x.photos) ? x.photos : []).filter(u => /^https:\/\//.test(u)) })) };
  return true;
}
// Лише коли розділ відкрили: на головній сервер не турбуємо. Не відповів — лишається те, що було
function nfLoad() {
  if (!nfAsked) { try { nfTake(JSON.parse(nfStore('nf_news') || 'null')); } catch (e) {} }
  if (Date.now() - nfAsked < 5 * 60e3) return;
  nfAsked = Date.now();
  const stop = typeof AbortController === 'function' ? new AbortController() : null, timer = setTimeout(() => { if (stop) stop.abort(); }, 15e3);
  fetch(NF_API, stop ? { signal: stop.signal } : {}).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(d => {
    clearTimeout(timer);
    if (!d || !d.at || !nfTake(d)) throw new Error('порожньо');
    nfDown = false; nfStore('nf_news', JSON.stringify(d));
    nfFeedDraw(); nfGarbageAgain();
  }).catch(e => { clearTimeout(timer); nfAsked = Date.now() - 4 * 60e3; nfDown = true; logSectionError('новини міста', e); nfFeedDraw(); });
}
function nfRetry() { nfAsked = 0; nfDown = false; nfLoad(); nfFeedDraw(); } // кнопка «Спробувати ще раз»

// ===== «Новини міста» й «Комунальні» =====
const nfId = i => i.adminka || (i.title || '') + '|' + (i.text || '');
const nfOpen = id => document.documentElement.classList.contains('section-open') && !!document.querySelector('#' + id + '.active');
// Викликає loadAlerts (app.js): картки з alert.yaml. Минулі прибирає сервер, а не встиг — не показуємо й самі
function nfFeed(communal, news) {
  const today = nfToday();
  nfCards = communal.concat(news).map(item => {
    const u = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(item.adminka_until || ''), until = u ? u[3] + '-' + u[2] + '-' + u[1] : '';
    return { item, until, kind: nfKind(item), msg: nfParse(item.text, today, until) };
  }).filter(c => !c.until || c.until >= today);
  const open = Object.keys(NF_KIND).filter(nfOpen)[0], count = () => Object.keys(NF_KIND).map(tileNewTotal).join(), was = count();
  nfSeen(NF_KIND[open]);
  nfFeedDraw(); nfGarbageAgain(); nfTile();
  if (open && count() !== was) renderSecTabs(open); // число на сусідній вкладці
  if (open || nfOpen('garbage-tab')) nfLoad();
}
function nfFeedDraw() {
  const today = nfToday(), feed = document.getElementById('alert-feed-content'), city = document.getElementById('nf-city');
  const cards = kind => { const list = (nfCards || []).filter(c => c.item._kind === kind); return list.length ? `<div class="nb-list">${list.map(c => nfCardHtml(c, today)).join('')}</div>` : ''; };
  const com = cards('communal') || nxEmpty('wrench', 'Зараз комунальних повідомлень немає');
  if (feed && nfCards && dataChanged('render_feed', com)) feed.innerHTML = com;
  // Немає ні новин, ні відповіді сервера — кнопка «Спробувати ще раз»
  const news = cards('news') + nfNewsHtml() || (nfNews.at ? nxEmpty('news', 'Новин поки немає') : nfDown ? '' : '<div class="empty-msg">Завантаження...</div>');
  if (!city || !dataChanged('render_city', news)) return;
  if (news) city.innerHTML = news; else showSectionFailure('nf-city', 'nfRetry', '');
}
function nfFeedFail() {
  if (nfCards) return; // показане раніше краще за помилку
  showSectionFailure('alert-feed-content', 'loadAlerts', 'alerts_api');
}
// Червоне число — лише непрочитані повідомлення: відкрили частину (read — які картки в ній) — її число гасне
function nfSeen(read) {
  const cards = nfCards || [], fresh = c => seen.indexOf(nfId(c.item)) < 0;
  let seen = [];
  try { seen = JSON.parse(nfStore('nf_seen') || '[]'); } catch (e) {}
  if (!Array.isArray(seen)) seen = [];
  if (read) { seen = cards.filter(c => c.item._kind === read || !fresh(c)).map(c => nfId(c.item)); nfStore('nf_seen', JSON.stringify(seen)); }
  Object.keys(NF_KIND).forEach(tab => {
    const n = cards.filter(c => c.item._kind === NF_KIND[tab] && fresh(c)).length;
    setTabBadge(tileSourceTab(tab), 'nf-live-badge', n ? tabSeg('bolt', n) : '', 'Нових повідомлень: ' + n);
  });
}
// Розділ відкрили (switchAppTab)
function nfEnter(tabId) {
  if (!NF_KIND[tabId] && tabId !== 'garbage-tab') return;
  if (NF_KIND[tabId] && nfCards) { nfSeen(NF_KIND[tabId]); syncTileHome(); }
  nfLoad(); nfFeedDraw(); nfGarbageAgain();
}
function nfFresh() { nfOpened = {}; nfDrawn = ''; } // розділ щоразу відкривається з початку: шторки згорнуті

// ===== Рядок на плитці =====
// Місця — на два рядки: про сьогодні — докладно, про завтра — лише суть
function nfTileText() {
  const today = nfToday(), tomorrow = nfAdd(today, 1), now = nfNow(), all = (nfCards || []).filter(c => c.item._kind === 'communal');
  const water = all.filter(c => c.kind === 'water')[0], on = (kind, iso) => all.filter(c => c.kind === kind && c.msg && c.msg.blocks.some(b => b.days.indexOf(iso) >= 0));
  if (water) { // день — у самому реченні: «У середу, 25 листопада, з 05:00 до 16:00 подачу води…»
    const text = water.item.text, m = new RegExp('(\\d{1,2})\\s+' + NF_M, 'i').exec(text), day = m ? nfNear(+m[1], NF_MONTHS.indexOf(m[2].toLowerCase()) + 1, today) : '';
    if (/відновлю/i.test(text)) return ['Вода', 'подачу відновлюють'];
    if (/аварійн/i.test(text)) return ['Вода', 'аварійне відключення'];
    return ['Вода', day === tomorrow ? 'завтра відключення' : ('відключення ' + (day === today ? 'сьогодні' : day > today ? nfDate(day) : '')).trim()];
  }
  const waste = iso => {
    const lines = nfDayLines(iso, nfStops(iso)), main = lines.filter(l => !l.own), what = nfOnce(main.map(l => l.what));
    if (!lines.length) return '';
    if (!main.length) return 'приватний сектор';
    return main.every(l => l.off) ? 'вивіз не всюди' : what.length !== 1 ? (iso === today ? 'зміни на сьогодні' : 'є зміни') : iso === today ? what[0] : what[0].replace(/^на\s.*\s(?=пізніше$|раніше$)/, '');
  };
  const over = b => b.hours && nfMin(b.hours[1]) <= now && nfMin(b.hours[0]) < nfMin(b.hours[1]); // сьогоднішнє відключення вже минуло
  for (const day of now < 21 * 60 ? [today, tomorrow] : [tomorrow, today]) {
    const late = day === tomorrow ? 'завтра ' : '', w = waste(day), p = on('power', day).filter(c => day !== today || c.msg.blocks.some(b => b.days.indexOf(day) >= 0 && !over(b)))[0];
    if (p) return ['Світло', late ? 'завтра відключення' : 'планове відключення'];
    if (w) return ['Сміття', late + w];
  }
  return null;
}
function nfTile() {
  const box = document.querySelector('#tile-home .th-tile[data-merge="news"] .th-d');
  if (!box) return;
  if (box.dataset.was === undefined) box.dataset.was = box.innerHTML;
  const t = nfTileText(), html = t ? `<span class="nf-tl">${escapeHTML(t[0])}: <b>${escapeHTML(t[1])}</b></span>` : box.dataset.was;
  if (box.dataset.now !== html) { box.dataset.now = html; box.innerHTML = html; }
}

// ===== «Вивіз сміття» =====
const nfSpan = times => { const t = times.filter(Boolean).sort((a, b) => nfMin(a) - nfMin(b)); return !t.length ? '' : t[0] === t[t.length - 1] ? t[0] : t[0] + '–' + t[t.length - 1]; };
const nfList = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' і ' + a[a.length - 1]);
const nfOnce = a => a.filter((x, i) => a.indexOf(x) === i);
const nfShort = shift => { const n = Math.abs(shift), h = Math.floor(n / 60), m = n % 60; return (shift < 0 ? '−' : '+') + (h ? h + ' год' : '') + (h && m ? ' ' : '') + (m ? m + ' хв' : ''); };
function nfStopRow(s, bare) {
  if (bare === true) return `<div class="nf-st nf-nt"><span>${escapeHTML(s.address)}</span></div>`; // у всього маршруту часу немає
  const b = s.hit, t = nfTime(s.usual, b), sun = s.usual === s.sun && s.sun;
  const small = b && b.shift && s.usual ? 'зазвичай ' + s.usual : sun ? (s.week ? 'пн–сб ' + s.week : '') : s.sun ? 'нд ' + s.sun : '';
  return `<div class="nf-st${b ? ' nf-ch' : ''}"><div><b${b || t ? '' : ' class="nf-no"'}>${b && b.off ? 'не буде' : t || (b && b.shift ? nfShort(b.shift) : '—')}</b>${small && !(b && b.off) ? `<small>${small}</small>` : ''}</div><span>${escapeHTML(s.address)}</span></div>`;
}
const nfPrivRow = (r, iso, today) => `<div class="nf-st"><div><b>${r.time}</b>${iso ? `<small>${iso === today ? 'сьогодні' : `${NF_WD[nfWeek(iso)]}, ${iso.slice(8)}.${iso.slice(5, 7)}`}</small>` : ''}</div><span>${escapeHTML(r.street + (r.houses ? ' ' + r.houses : ''))}</span></div>`;
// Зміни дня: [{ who: 'Маршрут №2', what: 'на 2 години пізніше', off, own }]. Те, що вже змінило свіжіше повідомлення, пропускаємо
function nfDayLines(iso, stops) {
  const out = [], own = nfRowsOn(iso, true);
  nfOnce(nfRowsOn(iso, false).map(r => r.block)).forEach(b => {
    const mine = Object.keys(nfRoutes(b)).map(Number), what = b.off ? 'вивозу не буде' : b.shift ? nfShiftWords(b.shift) : b.priv ? 'є вивіз' : 'є зміни';
    const part = ri => { const all = stops.filter(s => s.ri === ri); return all.filter(s => s.hit === b).length / all.length; };
    if (mine.length && !mine.some(part)) return;
    const whole = mine.filter(ri => part(ri) >= 0.5), same = whole.length && out.filter(l => l.routes && l.what === what)[0];
    if (same) same.routes = same.routes.concat(whole);
    else {
      const who = whole.length ? '' : nfStreets(b, iso);
      if (!out.some(l => who && l.who === who && l.what === what)) out.push({ routes: whole.length ? whole : null, who, what, off: b.off });
    }
  });
  out.forEach(l => { if (l.routes) { const n = l.routes.sort((a, b) => a - b).map(ri => allGarbageRoutes[ri].name.replace(/^маршрут\s*/i, '')); l.who = (n.length > 1 ? 'Маршрути ' : 'Маршрут ') + nfList(n); } });
  out.sort((a, b) => (a.routes ? a.routes[0] : 99) - (b.routes ? b.routes[0] : 99));
  if (own.length) out.push({ who: 'Приватний сектор', what: 'з ' + nfSpan(own.map(r => r.row.time)).replace('–', ' до '), own: true });
  return out;
}
// Адреси не з маршрутів: приватний сектор або перелік вулиць
function nfStreets(block, iso) {
  const known = []; nfPrivate(iso).forEach(d => d.rows.forEach(r => known.push({ words: nfWords(r.street), houses: nfHouses(r.houses) })));
  const rows = block.rows.filter(r => r.street), names = nfOnce(rows.map(r => r.street.replace(/^вул\.\s*/, '')));
  if (rows.every(r => known.some(k => nfSameStreet(k.words, nfWords(r.street)) && nfMeet(k.houses, nfHouses(r.houses))))) return 'Приватний сектор';
  return names.length > 4 ? names.slice(0, 3).join(', ') + ' та інші' : nfList(names);
}
function nfDayHtml(iso, name, lines) {
  return `<div class="nf-day"><div class="nf-dh"><b>${name}, ${nfDate(iso)}</b></div>${lines.map(l => `<div class="nf-ln${l.off ? ' nf-off' : l.own ? ' nf-own' : ''}"><span>${escapeHTML(l.who)}</span><b>${escapeHTML(l.what)}</b></div>`).join('')}</div>`;
}
function nfFoldHtml(key, name, time, extra, cls, body) {
  const on = !!nfOpened[key];
  return `<div class="nf-r"><button type="button" class="nf-rh" aria-expanded="${on}" aria-controls="nf-b-${key}" onclick="nfToggle('${key}',this,event)"><span class="nf-rn">${escapeHTML(name)}</span><span class="nf-rt">${escapeHTML(time)}</span>${ogIcon('down')}${extra ? `<span class="nf-rx${cls}">${escapeHTML(extra)}</span>` : ''}</button>`
    + `<div class="nf-rb" id="nf-b-${key}"${on ? '' : ' hidden'}>${body}</div></div>`;
}
function nfToggle(key, btn, ev) {
  if (ev) ev.stopPropagation();
  const on = btn.getAttribute('aria-expanded') !== 'true', body = document.getElementById('nf-b-' + key);
  nfOpened[key] = on; nfDrawn = ''; btn.setAttribute('aria-expanded', String(on)); if (body) body.hidden = !on;
}
function nfRoutesHtml(today, stops) {
  const sunday = nfWeek(today) === 0;
  const html = allGarbageRoutes.map((route, ri) => {
    const mine = stops.filter(s => s.ri === ri), hit = nfOnce(mine.filter(s => s.hit).map(s => s.hit)), whole = hit.length === 1 && mine.filter(s => s.hit).length * 2 >= mine.length;
    const extra = !hit.length ? '' : 'сьогодні ' + (!whole ? 'є зміни' : hit[0].off ? 'вивозу не буде' : hit[0].shift ? nfShiftWords(hit[0].shift) : 'є зміни');
    const span = nfSpan(mine.map(s => s.usual)), other = sunday ? '' : nfSpan(mine.map(s => s.sun));
    return nfFoldHtml(ri, route.name, span || 'час уточнюється', extra || (other ? 'у неділю ' + other : ''), !extra ? '' : whole && hit[0].off ? ' nf-off' : ' nf-new', mine.map(x => nfStopRow(x, !span && (whole || !hit.length))).join(''));
  }).join('');
  const priv = nfPrivate(today), now = priv.filter(d => d.iso === today)[0];
  if (!priv.length) return html;
  return html + nfFoldHtml('p', 'Приватний сектор', now ? nfSpan(now.rows.map(r => r.time)) : '', now ? 'сьогодні' : 'востаннє — ' + nfDate(priv[0].iso), now ? ' nf-own' : '',
    '<p class="nf-p">Час — з повідомлень «Жілкомсервісу», постійного графіка тут немає.</p>' + priv.map(d => `<div class="nf-wd">${nfCap(NF_WEEK[nfWeek(d.iso)])}, ${nfDate(d.iso)}${d.iso === today ? ' — сьогодні' : ''}</div>` + d.rows.map(r => nfPrivRow(r)).join('')).join(''));
}

// Відповідь на адресу. Дім може стояти на двох зупинках чи маршрутах — тоді кілька відповідей
function nfAnswer(q, today, stops) {
  const hits = list => { const a = list.filter(x => nfStreetHas(x.words, q.street)); return a.length ? a : list.filter(x => nfStreetHas(x.words, q.street, true)); };
  const priv = [];
  nfPrivate(today).forEach(d => d.rows.forEach(r => priv.push({ iso: d.iso, row: r, words: nfWords(r.street), houses: nfHouses(r.houses) })));
  const rows = nfRowsOn(today, false), S = hits(stops), P = hits(priv), C = hits(rows), h = q.house;
  if (!S.length && !P.length && !(h && C.length)) return { kind: 'none' };
  if (!h) return { kind: 'street', S: S.slice().sort((a, b) => (nfMin(a.usual) || 9999) - (nfMin(b.usual) || 9999)), P };
  const s = S.filter(x => nfHas(x.houses, h)), p = P.filter(x => nfHas(x.houses, h)), c = C.filter(r => nfHas(r.houses, h));
  if (!q.street.length) return s.length || p.length ? { kind: 'street', S: s, P: p } : { kind: 'word' };
  if (s.length || p.length || c.length) return { kind: 'house', s, p, c, rows };
  const like = [S.filter(x => nfLike(x.houses, h)), P.filter(x => nfLike(x.houses, h))];
  return like[0].length || like[1].length ? { kind: 'like', S: like[0], P: like[1] } : S.length || P.length ? { kind: 'near', S: nfClosest(S, h), P: nfClosest(P, h) } : { kind: 'none' };
}
// Будинку немає — спершу зупинки біля найближчих номерів
function nfClosest(list, house) {
  const h = parseInt(house, 10), far = x => Math.min(...x.houses.map(y => (y.n ? Math.abs(parseInt(y.n, 10) - h) : h < y.a ? y.a - h : h > y.b ? h - y.b : 0)), 999);
  return list.map((x, i) => [far(x), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
}
function nfBox(addr, big, sub, foot, cls) {
  return `<div class="nf-a${cls ? ' ' + cls : ''}"><div class="nf-ad">${ogIcon('home')}${escapeHTML(addr)}</div><div class="nf-ab">${escapeHTML(big)}</div>${sub ? `<div class="nf-as">${escapeHTML(sub)}</div>` : ''}${foot ? `<div class="nf-af">${escapeHTML(foot)}</div>` : ''}</div>`;
}
function nfHouseHtml(a, q, today) {
  const num = q.house, out = [], cardWord = b => (b.off ? 'вивозу не буде' : nfShiftWords(b.shift));
  nfOnce(a.s.map(x => x.ri)).forEach(ri => {
    const mine = a.s.filter(x => x.ri === ri), one = mine[0], addr = one.street + ', ' + num, b = nfChange(ri, one.words, num, mine, nfOnce(a.rows.map(r => r.block)));
    const usual = nfOnce(mine.map(x => x.usual).filter(Boolean)).sort(), change = b && (b.off || b.shift);
    const week = nfList(nfOnce(mine.map(x => x.week).filter(Boolean)).sort()), sun = nfList(nfOnce(mine.map(x => x.sun).filter(Boolean)).sort());
    const plan = week ? (sun ? `пн–сб о ${week}, у неділю о ${sun}` : 'щодня о ' + week) : '';
    if (change && b.off) out.push(nfBox(addr, 'Сьогодні вивозу не буде', plan ? 'Зазвичай ' + plan : '', one.route, 'nf-off'));
    else if (usual.length && change) out.push(nfBox(addr, 'Сьогодні о ' + nfList(usual.map(t => nfPlus(t, b.shift))), `${nfCap(cardWord(b))}. Зазвичай о ${nfList(usual)}`, one.route, 'nf-chg'));
    else if (usual.length) out.push(nfBox(addr, 'Сьогодні о ' + nfList(usual), 'За графіком: ' + plan, one.route));
    else if (change) out.push(nfBox(addr, 'Сьогодні ' + cardWord(b), 'Звичний час цієї зупинки ще уточнюється', one.route, 'nf-chg'));
    else out.push(nfBox(addr, 'Час уточнюється', nfCards ? 'Про зміни на сьогодні для цієї адреси не повідомляли' : '', one.route));
  });
  // Поза маршрутами: приватний сектор (свій час у повідомленні) або лише зсув чи скасування з картки
  const p = a.p.filter(x => x.iso === (a.p[0] || {}).iso), c = a.c.filter(r => !a.s.some(x => nfRoutes(r.block)[x.ri]))[0], one = p[0];
  if (one || c) {
    const addr = (one || c).row.street + ', ' + num, foot = one && one.row.priv ? 'Приватний сектор' : '', t = nfList(nfOnce(p.map(x => x.row.time)).sort());
    const last = one ? `${NF_WEEK[nfWeek(one.iso)]}, ${nfDate(one.iso)}, о ${t}` : '', b = c && c.block;
    if (one && one.iso === today) out.push(nfBox(addr, 'Сьогодні о ' + t, '', foot));
    else if (b) out.push(nfBox(addr, 'Сьогодні ' + (b.off || b.shift ? cardWord(b) : 'є зміни'), last ? 'Востаннє: ' + last : 'Звичний час цієї адреси ще уточнюється', foot, b.off ? 'nf-off' : 'nf-chg'));
    else out.push(nfBox(addr, (one.iso > today ? 'Наступний раз: ' : 'Востаннє: ') + last, 'Час — з повідомлень «Жілкомсервісу», постійного графіка тут немає', foot, one.iso > today ? '' : 'nf-was'));
  }
  // Наступний день — лише якщо повідомлення вже є
  const tomorrow = nfAdd(today, 1), next = nfRowsOn(tomorrow, false).filter(r => nfStreetHas(r.words, q.street) && nfHas(r.houses, num))[0];
  if (next && (next.block.off || next.block.shift)) out.push(`<div class="nb-note nf-nx">Завтра, ${nfDate(tomorrow)}: ${escapeHTML(cardWord(next.block))}</div>`);
  return out.join('');
}
const nfRowsBox = (S, P, today) => `<div class="nf-r nf-rs">${S.filter(x => x.usual).concat(S.filter(x => !x.usual)).map(x => nfStopRow(x)).join('')}${P.map(x => nfPrivRow(x.row, x.iso, today)).join('')}</div>`;
function nfSearchHtml(raw, today, stops) {
  const q = nfQuery(raw);
  if (!q.street.length && !q.house) return '';
  const a = nfAnswer(q, today, stops);
  if (a.kind === 'house') return nfHouseHtml(a, q, today);
  if (a.kind === 'word') return '<div class="nb-note">Додайте назву вулиці</div>';
  if (a.kind === 'none') return `<div class="nb-note">Такої вулиці в графіку немає. Перевірте, чи правильно написано назву</div>`;
  const text = { street: '', like: `Будинку ${escapeHTML(q.house)} у графіку немає, є схожі:`, near: `Будинку ${escapeHTML(q.house)} у графіку немає. Зупинки на цій вулиці:` }[a.kind];
  return (text ? `<div class="nb-note nf-q">${text}</div>` : '') + nfRowsBox(a.S, a.P, today);
}
// Малює вкладку (renderGarbage в app.js)
function nfGarbage(query) {
  const box = document.getElementById('garbage-list-content');
  if (!box) return;
  const today = nfToday(), tomorrow = nfAdd(today, 1), stops = nfStops(today), found = nfSearchHtml(query || '', today, stops);
  let html = found;
  if (!found) {
    const now = nfDayLines(today, stops), next = nfDayLines(tomorrow, nfStops(tomorrow));
    html = (now.length ? nfDayHtml(today, 'Сьогодні', now) : nfCards ? `<div class="nb-note">Сьогодні, ${nfDate(today)}, повідомлень про зміни немає</div>` : '')
      + (next.length ? nfDayHtml(tomorrow, 'Завтра', next) : '') + nfRoutesHtml(today, stops);
  }
  html += `<div class="nb-note nf-end">${garbageUpdated ? `Графік станом на ${escapeHTML(garbageUpdated)}. ` : ''}Машина приїжджає інакше? Напишіть нам у ${NX_TG}</div>`;
  if (nfDrawn !== html || !box.querySelector('.nf-end')) { nfDrawn = html; box.innerHTML = html; }
  if (nfCards) nfTile(); // маршрути завантажились — «зміни» на плитці точніші
}
function nfGarbageAgain() {
  if (typeof allGarbageRoutes === 'undefined' || !allGarbageRoutes.length) return;
  const input = document.getElementById('sm-search');
  nfGarbage(input ? input.value : '');
}
