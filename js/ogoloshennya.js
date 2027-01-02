// «Вакансії», «Барахолка» й «Нерухомість» (22.12.2026), «Магазини» й «Акції» (23.12.2026): неонові картки й вікно
// для читання — замість шторки, що накривала сусідні картки й читалась важко. «Знахідки» — теж тут (29.12.2026).
// Файл стоїть ПЕРЕД app.js: збережені дані той малює одразу, тож картки мають бути вже готові.

const OG_ICONS = {
  // джерело вакансії
  dcz: 'M3.4 9 12 3.8 20.6 9zM6 9.4v7.4M10 9.4v7.4M14 9.4v7.4M18 9.4v7.4M4.6 17h14.8M3.4 20.2h17.2',
  local: 'M9 11.4a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8zM2.8 19.6c.3-3.4 2.9-5.4 6.2-5.4s5.9 2 6.2 5.4M15.6 4.9a3.4 3.4 0 0 1 0 6.2M17.6 14.7c2.1.7 3.4 2.4 3.6 4.9',
  // розділи барахолки
  device: 'M7.2 2.9h9.6v18.2H7.2zM10.8 18.2h2.4',
  wear: 'M8.6 3.8 3.2 6.7l2 4.2 2.2-1v10.4h9.2V9.9l2.2 1 2-4.2-5.4-2.9c-.5 1.6-1.8 2.5-3.4 2.5s-2.9-.9-3.4-2.5z',
  box: 'M12 3.4 4 7.6v8.8l8 4.2 8-4.2V7.6zM4.3 7.8 12 12l7.7-4.2M12 12v8.3',
  kid: 'M3.6 11.6h15.8a7.9 7.9 0 0 1-15.8 0zM11.5 11.6V3.7a7.9 7.9 0 0 1 7.9 7.9M19.4 11.6l1.9-3.6M8.2 19a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8zM14.8 19a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8z',
  car: 'M4.6 11.8 6.2 7a2 2 0 0 1 1.9-1.4h7.8A2 2 0 0 1 17.8 7l1.6 4.8M5 11.8h14a1.6 1.6 0 0 1 1.6 1.6v4H3.4v-4A1.6 1.6 0 0 1 5 11.8zM6 17.4v2M18 17.4v2M7 14.6v.01M17 14.6v.01',
  // знахідки
  search: 'M10.7 4.2a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20',
  // нерухомість
  home: 'M3.4 11.2 12 3.9l8.6 7.3M5.6 9.5v10.7h12.8V9.5M9.7 20.2v-6h4.6v6',
  key: 'M8.2 11.4a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM11.4 12.7 20.2 3.9M16.4 7.7l3 3M13.4 10.7l2 2',
  rooms: 'M4 4.2h16v15.6H4zM4 11.6h6.4M10.4 4.2v3.6M10.4 11.6v4M14.8 19.8v-7.2H20',
  // магазини й акції
  bag: 'M5.4 8.2h13.2l1 12.2H4.4zM8.6 10.8V7.2a3.4 3.4 0 0 1 6.8 0v3.6',
  cup: 'M4.4 8.6h12v5.8a4.8 4.8 0 0 1-4.8 4.8H9.2a4.8 4.8 0 0 1-4.8-4.8zM16.4 10h1.4a2.7 2.7 0 0 1 0 5.4h-1.6M8.2 3.2v2.4M12.6 3.2v2.4',
  paw: 'M12 12.4c-2.9 0-5.2 2.5-5.2 4.9 0 1.7 1.2 2.7 2.7 2.7 1 0 1.6-.4 2.5-.4s1.5.4 2.5.4c1.5 0 2.7-1 2.7-2.7 0-2.4-2.3-4.9-5.2-4.9zM9.2 3.9a1.8 2.4 0 1 0 0 4.8 1.8 2.4 0 0 0 0-4.8zM14.8 3.9a1.8 2.4 0 1 0 0 4.8 1.8 2.4 0 0 0 0-4.8zM4.6 9.1a1.6 2.1 0 1 0 0 4.2 1.6 2.1 0 0 0 0-4.2zM19.4 9.1a1.6 2.1 0 1 0 0 4.2 1.6 2.1 0 0 0 0-4.2z',
  hammer: 'M14.6 11.8 6.3 20.1a1.7 1.7 0 0 1-2.4-2.4L12.2 9.4M10.2 4.6c2.6-1.7 5.6-1.4 7.7.7l3.2 3.2-3.5 3.5-1.8-1.8-1.2 1.6-2.4-2.4 1.6-1.2c-.9-1.5-2.1-2.7-3.6-3.6z',
  fish: 'M20.8 12c-1.8 3.2-4.3 4.9-7.2 4.9-3 0-5.5-1.7-7.4-4.9 1.9-3.2 4.4-4.9 7.4-4.9 2.9 0 5.4 1.7 7.2 4.9zM6.2 12 2.8 8.2v7.6zM16.4 10.9v.01',
  screen: 'M3.4 4.6h17.2V16H3.4zM8.6 20h6.8M12 16v4',
  print: 'M7 8.4V3.6h10v4.8M7 16.8H3.8V8.4h16.4v8.4H17M7 13.4h10v7H7z',
  sofa: 'M5.6 10.6V7.6a2.2 2.2 0 0 1 2.2-2.2h8.4a2.2 2.2 0 0 1 2.2 2.2v3M3.2 12.6a2 2 0 0 1 4 0v1.6h9.6v-1.6a2 2 0 0 1 4 0v5.2H3.2zM5.8 17.8v2M18.2 17.8v2',
  tag: 'M3.8 4.2h7.9l8.9 8.9-7.5 7.5-9.3-9.3zM8.2 8.6v.01',
  card: 'M3.2 5.6h17.6v12.8H3.2zM3.2 10h17.6M6.6 14.6h3.8',
  // подробиці
  time: 'M12 3.4a8.6 8.6 0 1 0 0 17.2 8.6 8.6 0 0 0 0-17.2zM12 7.4V12l3.2 2',
  week: 'M4.4 5.8h15.2v14.4H4.4zM4.4 10.2h15.2M8.6 3.4v4M15.4 3.4v4',
  paper: 'M6.2 3.4h7.9l3.7 3.7v13.5H6.2zM13.9 3.6v3.8h3.8M9.2 12.2h5.6M9.2 16h5.6',
  shield: 'M12 3.2 19 6v5.4c0 4.4-2.9 7.6-7 9.4-4.1-1.8-7-5-7-9.4V6zM8.9 11.9l2.2 2.2 4.1-4.3',
  study: 'M2.6 9.4 12 5l9.4 4.4L12 13.8zM6.6 11.5v4.7c3 2.4 7.8 2.4 10.8 0v-4.7M21.4 9.6v5',
  star: 'M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z',
  list: 'M4.2 6.6l1.5 1.5 2.7-3M4.2 13l1.5 1.5 2.7-3M4.2 19.2l1.5 1.5 2.7-3M12 6.8h8M12 13.2h8M12 19.4h8',
  gift: 'M4.4 9h15.2v3.8H4.4zM5.8 12.8v7.6h12.4v-7.6M12 9v11.4M12 8.8c-2.6 0-4.6-1-4.6-2.9 0-2.7 3.9-2.7 4.6 2.9.7-5.6 4.6-5.6 4.6-2.9 0 1.9-2 2.9-4.6 2.9z',
  pin: 'M12 21c4.4-4.8 6.7-8.1 6.7-11a6.7 6.7 0 0 0-13.4 0c0 2.9 2.3 6.2 6.7 11zM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  spark: 'M12 3.2c.8 5 2.8 7.4 8 8.8-5.2 1.4-7.2 3.8-8 8.8-.8-5-2.8-7.4-8-8.8 5.2-1.4 7.2-3.8 8-8.8z',
  firm: 'M4.8 20.4V4.2h9.4v16.2M14.2 9.6h5v10.8M3.2 20.4h17.6M8 8.2h3M8 12h3M8 15.8h3',
  photo: 'M3.8 7.6h3.8l1.6-2.5h5.6l1.6 2.5h3.8v11.6H3.8zM12 9.9a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',
  phone: 'M7.2 3.3h2.7l1.5 4.2-2.2 1.7a12 12 0 0 0 5.6 5.6l1.7-2.2 4.2 1.5v2.7a2.6 2.6 0 0 1-2.8 2.6C10.5 18.9 5.1 13.5 4.6 6.1a2.6 2.6 0 0 1 2.6-2.8z',
  out: 'M7 17 17 7M8.6 7H17v8.4',
  next: 'm9.5 5.5 6.5 6.5-6.5 6.5',
  prev: 'M14.5 5.5 8 12l6.5 6.5',
  close: 'M6 6l12 12M18 6 6 18'
};
// Кольори типів — для запасного вигляду без неону; у неоні їх замінює js/rozdily.js кольором розділу
const OG_COLORS = { dcz: '56,189,248', local: '255,204,0', device: '86,156,255', wear: '255,104,190', box: '46,229,197', rent: '0,184,255', sale: '255,77,121', found: '224,86,253', lost: '224,86,253', shop: '0,255,156', promo: '255,159,67' };
const OG_MONTHS = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
// Рядки, якими центр зайнятості закінчує кожен опис: «Освіта: …», «Графік: …»
const OG_FACTS = { 'Освіта': 'study', 'Досвід': 'star', 'Вимоги': 'list', 'Графік': 'week', 'Характер': 'paper', 'Умови': 'shield', 'Соцпакет': 'gift' };
// Однакове майже в усіх вакансіях — не показуємо: лишається те, чим вакансія відрізняється
const OG_SAME = { 'Характер': /^постійн/i, 'Умови': /^оптимальні$/i, 'Соцпакет': /^(професійний розвиток|інше соцпакет)$/i };
// Сфери — за назвою посади. Вакансія може підходити до двох («Психолог» — «Медицина» та «Освіта»); чого не впізнали — «Робітничі»
const OG_FIELDS = [
  ['work', 'Робітничі'],
  ['med', 'Медицина', /лікар(?!н)|медичн|медсестр|медбрат|фельдшер|санітар(?!н)|фармац|провізор|терапевт|хірург|стоматолог|масаж|реабіліт|акушер|психолог/i],
  ['drive', 'Водії', /(^|[^а-яіїєґ'’ʼ])воді[йєяї]|тракторист|екскаватор|навантажувач|бульдозер|автокран/i],
  ['office', 'Офіс', /бухгалтер|спеціаліст|інженер|реєстратор|економіст|юрист|юрисконсульт|менеджер|секретар|діловод|адміністратор|програміст|дизайнер|інспектор|начальник|директор|оператор (поштов|комп|пк|кол|call)/i],
  ['teach', 'Освіта', /виховател|вчител|учител|викладач|педагог|музичн|психолог|логопед|дефектолог|методист|тренер|бібліотекар|керівник гуртк|няня/i],
  ['serve', 'Послуги', /продав|касир|бариста|бармен|офіціант|кухар|кондитер|пекар|перукар|манікюр|косметолог|покоївк|консультант|охорон|кур.?єр|адміністратор/i]
];

const ogItems = new Map(); // картка (data-og) → { kind: 'job' | 'flea' | 'estate' | 'lost' | 'shop' | 'promo', item }
// Малюнок магазину — за словом у його розділі; чого тут немає — сумка
const OG_SHOPS = [[/кав|кафе/i, 'cup'], [/зоо/i, 'paw'], [/будів/i, 'hammer'], [/рибал/i, 'fish'], [/мебл/i, 'sofa'], [/страхо|страху/i, 'shield'], [/копі/i, 'print'], [/комп.?ют|сервісц|сервісний/i, 'screen']];
let ogWin = null;          // відкрите вікно: { el, id, data, photos, from, at }; from — картка, at — коли відкрили
let ogLast = null;         // останнє відкрите — для кнопки «Вперед» у браузері

function ogIcon(name) {
  return `<svg class="og-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${OG_ICONS[name]}"/></svg>`;
}

// ---- Тексти. Слова ті самі, що й в оголошенні: міняється лише вигляд ----
function ogClean(v) { return String(v == null ? '' : v).replace(/\r/g, '').trim(); }
// Центр зайнятості пише назви й описи з малої літери
function ogCap(v) { const s = ogClean(v); return s.charAt(0).toUpperCase() + s.slice(1); }
function ogEmpty(v) { return !ogClean(v) || /^(-|—|не вказано|не визначено|невизначено)$/i.test(ogClean(v)); }
// «8700 грн» → «8 700» і дрібніше «грн»
function ogMoney(v) {
  const s = ogClean(v).replace(/\d+/g, d => (d.length > 3 && d.length < 8 ? d.replace(/\B(?=(\d{3})+$)/g, '\u00a0') : d)).replace(/\s+\$$/, '\u00a0$$');
  const m = s.match(/^(.*\d)\s*(?:грн\.?|₴)$/i);
  return m ? `${escapeHTML(m[1])}<small> грн</small>` : escapeHTML(s);
}
// «21.12.26» → «21 грудня»; дату, яку не розібрати («Нещодавно»), лишаємо як є
function ogDate(v) {
  const t = parseDczDate(v);
  if (!t) return ogClean(v);
  const d = new Date(t), n = getKyivNow();
  const ago = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - d) / 864e5);
  if (ago === 0) return 'сьогодні';
  if (ago === 1) return 'вчора';
  return `${d.getDate()} ${OG_MONTHS[d.getMonth()]}${Math.abs(ago) > 300 ? ' ' + d.getFullYear() : ''}`;
}
// Номери з рядка (буває й два): { calls: [{ show, tel }], rest } — rest: що написано, крім номерів («Олена»)
function ogPhones(v) {
  const s = ogClean(v), calls = [];
  const add = (nine) => {
    const free = nine.startsWith('800'), tel = (free ? '0' : '+380') + nine; // безкоштовні 0 800 … набирають без +380
    if (calls.some(c => c.tel === tel)) return;
    calls.push({ tel, show: free ? `0 800 ${nine.slice(3, 6)} ${nine.slice(6)}` : `0${nine.slice(0, 2)} ${nine.slice(2, 5)} ${nine.slice(5, 7)} ${nine.slice(7)}` });
  };
  let rest = s.replace(/(?:\+?\s?3[\s-]?8[\s(-]*)?0[\s-]?\d{2}[\s().-]*\d(?:[\s().-]*\d){6}(?!\d)/g, m => { add(m.replace(/\D/g, '').slice(-9)); return ' '; });
  const digits = rest.replace(/\D/g, '');
  if (!calls.length && digits.length === 9) { add(digits); rest = ''; } // таблиця з'їла перший нуль
  else if (!calls.length && digits.length > 4) { calls.push({ tel: rest.replace(/[^0-9+]/g, ''), show: s }); rest = ''; }
  rest = rest.replace(/^[\s,;:/|+()-]+|[\s,;:/|+()-]+$/g, '').replace(/\s+/g, ' ');
  return { calls: calls.slice(0, 3), rest: ogEmpty(rest) || rest === '380' ? '' : rest }; // «+380» — номер так і не дописали
}
// Куди телефонувати: поле «Телефон», а як номера там немає — той, що людина написала в самому тексті
function ogPhoneOr(phone, text) {
  if (ogPhones(phone).calls.length) return phone;
  const seen = ogClean(text).match(/(?:^|\D)(?:3[\s-]?8[\s(-]*)?0[\s-]?\d{2}[\s().-]*\d(?:[\s().-]*\d){6}(?!\d)/g);
  return seen ? seen.map(x => x.replace(/^\D+/, '')).join(', ') : phone;
}
const ogDateTag = (cls, date) => (date ? `<span class="${cls}">${escapeHTML(date)}</span>` : '');
// Опис із центру зайнятості: обов'язки (points) й рядки «Освіта: …» (facts). Чого не впізнали — лишається в описі
function ogParseJob(text) {
  const out = { body: [], facts: [], place: '', no: '' };
  let last = null; // рядок одразу під «Вимоги: …» — її продовження
  ogClean(text).split('\n').forEach(raw => {
    const line = raw.trim();
    if (!line) { last = null; return; }
    const place = line.match(/^\u{1F4CD}\s*(.+)$/u), m = line.match(/^[^\p{L}№]*(№ вакансії|[\p{L}]+)\s*:\s*(.*)$/u);
    if (place) { out.place = place[1]; last = null; return; }
    if (m && m[1] === '№ вакансії') { out.no = m[2]; last = null; return; }
    if (m && OG_FACTS[m[1]]) { last = [m[1], m[2].replace(/\s*\(\d{3}\)/g, ''), OG_FACTS[m[1]]]; out.facts.push(last); return; }
    if (last) last[1] = (last[1] + '\n' + line).trim(); else out.body.push(line);
  });
  return out;
}
// Довгий опис — пунктами: їх легше читати. Ділимо за «;» (не в дужках) і за реченнями
function ogPoints(text) {
  const parts = [], end = /;\s*(?![^(]*\))|\.\s+(?=[А-ЯІЇЄҐ])/g;
  let from = 0, m;
  while ((m = end.exec(text))) {
    const word = text.slice(from, m.index).match(/[^\s.,;:()«»"]*$/)[0];
    if (m[0][0] === '.' && word.length < 4 && !/\d/.test(word)) continue; // «ім.», «вул.» — не кінець речення
    parts.push(text.slice(from, m.index)); from = m.index + m[0].length;
  }
  parts.push(text.slice(from));
  return parts.map(p => ogCap(p.replace(/[\s;]+$/, ''))).filter(Boolean);
}
function ogBodyHtml(lines) {
  return lines.map(line => {
    const p = ogPoints(line);
    if (p.length < 3 && !(p.length === 2 && line.length > 200)) return `<p>${escapeHTML(ogCap(line))}</p>`;
    return `<ul>${p.map(x => `<li>${escapeHTML(x.replace(/([^.])\.$/, '$1'))}</li>`).join('')}</ul>`;
  }).join('');
}
// Текст, який писала людина, — рядками, як вона його набрала; рядки з «•» чи «-» на початку — пунктами
function ogPlainHtml(text) {
  const out = []; // [чи це список, рядки]
  let gap = true;
  ogCap(text).split('\n').forEach(raw => {
    const line = raw.trim(), li = /^[•●▪*·–—-]\s+\S/.test(line), last = out[out.length - 1];
    if (!line) { gap = true; return; }
    if (!last || last[0] !== li || (gap && !li)) out.push([li, [line]]); else last[1].push(line);
    gap = false;
  });
  return out.map(([li, lines]) => li ? `<ul>${lines.map(l => `<li>${escapeHTML(l.replace(/^\S+\s+/, ''))}</li>`).join('')}</ul>` : `<p>${lines.map(escapeHTML).join('<br>')}</p>`).join('');
}
function ogTile(label, icon, html, wide, cls) { return `<div class="og-fact${wide ? ' og-wide' : ''}${cls ? ' ' + cls : ''}"><dt>${ogIcon(icon)}${escapeHTML(label)}</dt><dd>${html}</dd></div>`; }
// Подробиці плитками: короткі — по дві в ряд, довгі — на всю ширину (короткій без пари — теж уся ширина)
function ogFactsHtml(facts) {
  const list = facts.filter(f => !ogEmpty(f[1])), long = f => f[1].length > 32 || f[1].includes('\n');
  const small = list.filter(f => !long(f)), big = list.filter(long);
  const up = v => (/^с\.\s/.test(v) ? v : ogCap(v)); // «с. Кринички» — так і лишається
  const tile = (f, wide) => ogTile(f[0], f[2], escapeHTML(up(f[1])), wide);
  const html = small.map((f, i) => tile(f, small.length % 2 === 1 && i === small.length - 1)).join('') + big.map(f => tile(f, true)).join('');
  return html ? `<dl class="og-facts">${html}</dl>` : '';
}
function ogLinkHtml(link, text) { return link ? `<a class="og-call og-link" href="${escapeHTML(link)}" target="_blank" rel="noopener">${escapeHTML(text)}${ogIcon('out')}</a>` : ''; }
function ogCallsHtml(phone, link, text) {
  const p = ogPhones(phone);
  let html = ogLinkHtml(link, text || 'Відгукнутися');
  html += p.calls.map(c => `<a class="og-call" href="tel:${escapeHTML(c.tel)}">${ogIcon('phone')}${escapeHTML(c.show)}</a>`).join('');
  return (p.rest ? `<p>${escapeHTML(p.rest)}</p>` : '') + html;
}

// ---- Картки ----
// Центр зайнятості пише роботодавця ВЕЛИКИМИ літерами й повністю: «КОМУНАЛЬНЕ ПІДПРИЄМСТВО "УПРАВЛЯЮЧА КОМПАНІЯ "ЖИЛКОМСЕРВІС" ВІЛЬНОГІРСЬКОЇ
// МІСЬКОЇ РАДИ…» — у нас «КП «УК «Жилкомсервіс»». Скорочення (ЦМЛ, КДНЗ) лишаються великими. cut — сервер обрізав назву на сотому знаку
const OG_LATIN = { A: 'А', B: 'В', C: 'С', E: 'Е', H: 'Н', I: 'І', K: 'К', M: 'М', O: 'О', P: 'Р', T: 'Т', X: 'Х', Y: 'У' };
const OG_SMALL = /^(В|У|З|ЗІ|ІЗ|ТА|І|НА|ДО|ПО|ДЛЯ|ПРИ|ВІД|ПІД)$/, OG_SHORT = /^(ПЛЮС|ДІМ|САД|СВІТ|ЛІС|ЛЮКС|МІСТ|НОВА|НОВЕ|КРАЙ|ПОЛЕ|МОДА|СТАР|СМАК|ХЛІБ)$/;
const OG_PROPER = /^(ВІЛЬНОГІРС|ДНІПРО|КАМ.?ЯНС|ВЕРХНЬОДНІПРОВС|ВЕРХІВЦЕВ|П.?ЯТИХАТС|КРИВОРІЗ|УКРАЇН|КИЇВ)/;
function ogFirmName(name, cut) {
  let s = ogClean(name).replace(/\s+/g, ' ');
  if (/[а-яіїєґ]{3}/.test(s)) return cut ? s + '…' : s; // звичайними літерами — так і лишаємо
  s = s.replace(/[A-ZА-ЯІЇЄҐ'’ʼ]+/g, w => (/[А-ЯІЇЄҐ]/.test(w) ? w.replace(/[A-Z]/g, c => OG_LATIN[c] || c) : w)); // «ВIДДIЛ» з латинськими «I»
  const form = typeof NX_FORMS === 'undefined' ? null : NX_FORMS.find(f => f[0].test(s)), full = s;
  if (form) s = s.replace(form[0], form[1]);
  s = s.replace(/УПРАВЛЯЮЧА КОМПАНІЯ/, 'УК').replace(/(["»”]) *(ВІЛЬНОГІРСЬКОЇ|ДНІПРОПЕТРОВСЬКОЇ|ВМР|АКЦІОНЕРНОГО|ДЕРЖАВНОГО)( .*)?$/, '$1').replace(/(КОЛЕДЖ|ЛІЦЕЙ) (УКРАЇНСЬКОГО|НАЦІОНАЛЬНОГО|ДЕРЖАВНОГО) .*$/, '$1"');
  if (cut && full.endsWith(s.slice(-8))) s += '…';
  s = s.replace(/["“”„«»]/g, (q, i) => (i === 0 || /[\s("“„«]/.test(s[i - 1]) ? '«' : '»')).replace(/№ ?/, '№\u00a0');
  if (s.includes('«') && !s.includes('»')) s += '»';
  const person = /^(ФОП )?[^ ]+ [^ ]+ [^ ]+(ИЧ|ІВНА|ЇВНА)$/.test(s);
  let first = true, named = 0; // first — далі початок назви; named — скільки слів після «ім.» пишемо з великої
  return s.replace(/«|ІМ\. ?|[А-ЯІЇЄҐ][А-ЯІЇЄҐ'’ʼ]*/g, (w, i) => {
    if (w === '«') { first = true; return w; }
    if (/^ІМ\./.test(w)) { named = 2; return 'ім.\u00a0'; }
    if (i && OG_SMALL.test(w)) { first = false; return w.toLowerCase(); }
    if (w.length < 5 && !OG_SHORT.test(w) && !person && !named) return w;
    const joined = s[i - 1] === '-', big = first || named > 0 || person || OG_PROPER.test(w) || (joined && /(^|[^А-ЯІЇЄҐ])[А-ЯІЇЄҐ]{1,4}-$/.test(s.slice(0, i)));
    first = false; if (named && !joined) named--;
    return big ? w[0] + w.slice(1).toLowerCase() : w.toLowerCase();
  });
}
function ogFirm(job) { const s = ogClean(job.company), cut = s.length === 100; return ogEmpty(s) ? '' : jobSourceKey(job) === 'dcz' ? ogFirmName(s, cut) : s; }
function ogSalary(job) { const s = ogClean(job.salary); return !s || s === '-' ? (jobSourceKey(job) === 'dcz' ? '' : 'Договірна') : ogMoney(/^\d+$/.test(s) ? s + ' грн' : s); }
// Що показати на картці й за чим вибирати; рахуємо раз на вакансію. Дата — коли вакансію відкрили: вона в самому номері
// (0460 + 26 12 28 + 0011), а «date» центр зайнятості щотижня міняє на свіжу
function ogJobInfo(job) {
  if (job.info) return job.info;
  const center = jobSourceKey(job) === 'dcz', p = center ? ogParseJob(job.description) : null, title = ogClean(job.title), work = ogClean(job.employment);
  const fact = name => { const f = p && p.facts.find(x => x[0] === name); return f ? f[1] : ''; };
  const no = ogClean(job.vacancyNumber || (p && p.no)), m = no.match(/^\d{4}(\d\d)(\d\d)(\d\d)\d{4}$/);
  const fields = OG_FIELDS.filter(f => f[2] && f[2].test(title)).map(f => f[0]), exp = fact('Досвід');
  const how = [[/позмін|змінами/i, 'позмінно'], [/вахт/i, 'вахта'], [/неповн/i, 'неповний день'], [/тимчас|сезон/i, 'тимчасово']].filter(x => x[0].test(work + ' ' + fact('Графік'))).map(x => x[1]);
  if (exp) how.unshift(/^без/i.test(exp) ? 'Без досвіду' : 'З досвідом');
  return (job.info = {
    p, no: m ? no : '', open: m ? `${m[3]}.${m[2]}.${m[1]}` : ogClean(job.date), fields: fields.length ? fields : ['work'], line: center ? how : ogEmpty(work) ? [] : [work],
    easy: center ? /^без/i.test(exp) : /без\s+досвід|досвід\S*(\s+роботи)?\s+не\s*(обов|потріб|вимаг)/i.test(title + '\n' + ogClean(job.description))
  });
}
// Дві вакансії з однаковою назвою в одного роботодавця (job.twin) — видно, чим різняться: початок обов'язків
function ogGist(job) {
  const p = ogJobInfo(job).p, s = ogClean(p ? p.body[0] : job.description).replace(/\s+/g, ' '), end = s.search(/[:;]|\.\s/), t = end > 20 ? s.slice(0, end) : s;
  return ogCap(t.length > 90 ? t.slice(0, 90).replace(/[\s,;:.–—-]+\S*$/, '') + '…' : t);
}
function ogJobCard(job, id) {
  ogItems.set(id, { kind: 'job', item: job });
  const src = jobSourceKey(job), vip = job.isVip || job.vip, info = ogJobInfo(job), date = ogDate(info.open), firm = ogFirm(job), gist = job.twin ? ogGist(job) : '';
  const nx = typeof nxOn === 'function' && nxOn(), title = escapeHTML(ogCap(job.title) || 'Без назви'); // nx — розділи неоном: js/rozdily.js
  return `<button type="button" class="og-c og-cj${vip ? ' og-vip' : ''}" style="--rgb:${OG_COLORS[src]}" data-og="${escapeHTML(id)}" aria-haspopup="dialog">
    <span class="og-top"><span class="og-src">${ogIcon(src)}${escapeHTML(JOB_SOURCES[src].badge)}</span>${date ? `<span class="og-date">${escapeHTML(date)}</span>` : ''}</span>
    <span class="og-name">${nx ? nxSoft(title) : title}${job.isNewItem ? NEW_BADGE_HTML : ''}</span>
    ${firm ? `<span class="og-firm">${nx ? nxFirm(firm) : escapeHTML(firm)}</span>` : ''}
    ${gist ? `<span class="og-em og-gist">${nx ? nxSoft(escapeHTML(gist)) : escapeHTML(gist)}</span>` : ''}
    ${info.line.length ? `<span class="og-em"><b>${escapeHTML(ogCap(info.line[0]))}</b>${escapeHTML(info.line.slice(1).map(x => ', ' + x).join(''))}</span>` : ''}
    <span class="og-low"><span class="og-price">${ogSalary(job)}</span><span class="og-go">Деталі${ogIcon('next')}</span></span>
    ${vip ? '<span class="og-vb">VIP</span>' : ''}
  </button>`;
}
// Вакансії однієї групи; key — щоб номери карток різних груп не збігались
function ogJobsHtml(jobs, key) { return `<div class="og-g og-gj">${jobs.map((job, i) => ogJobCard(job, `job-${key}-${i}`)).join('')}</div>`; }
// Картка з фото: барахолка, нерухомість, магазини й акції
function ogPicCard(id, o) {
  const n = o.photos.length, url = n ? getDriveImageUrl(o.photos[0]) : '', calls = o.calls || ''; // calls — кнопки «подзвонити» просто на картці (VIP-магазин)
  // Кнопка не може містити посилань, тож із телефонами картка — звичайний блок, а кнопка в ній «Деталі» (натискання деінде теж відкриває вікно)
  return `<${calls ? 'div' : 'button type="button" aria-haspopup="dialog"'} class="og-c og-cf${o.cls ? ' ' + o.cls : ''}${o.vip ? ' og-vip' : ''}" style="--rgb:${OG_COLORS[o.kind]}" data-og="${escapeHTML(id)}">
    <span class="og-pic">${ogIcon(o.icon)}${url && o.fit ? `<img class="og-bg" alt="" src="${escapeHTML(url)}" loading="lazy" decoding="async">` : ''}${url ? `<img alt="" src="${escapeHTML(url)}" loading="lazy" decoding="async">` : ''}${url && o.mark ? `<span class="og-mark">${ogIcon(o.icon)}</span>` : ''}${o.state || ''}${ogDateTag('og-when', o.date)}${n > 1 ? `<span class="og-count">${ogIcon('photo')}${n}</span>` : ''}</span>
    <span class="og-in">
      <span class="og-src">${escapeHTML(o.src)}${o.by ? `<i>${escapeHTML(o.by)}</i>` : ''}</span>
      ${o.price ? `<span class="og-price">${o.price}</span>` : ''}
      <span class="og-name">${escapeHTML(o.name)}${o.fresh ? NEW_BADGE_HTML : ''}</span>
      ${o.more ? `<span class="og-more">${escapeHTML(o.more)}</span>` : ''}${o.lines || ''}
      ${calls ? `<span class="og-quick">${calls}</span><button type="button" class="og-go" aria-haspopup="dialog" aria-label="${escapeHTML(`${o.go}: ${o.name}`)}">${o.go}${ogIcon('next')}</button>` : `<span class="og-go">${o.go}${ogIcon('next')}</span>`}
    </span>
    ${o.vip ? '<span class="og-vb">VIP</span>' : ''}
  </${calls ? 'div' : 'button'}>`;
}
// Малюнок барахолки — за категорією
const OG_FLEA = [[/електрон/i, 'device'], [/одяг/i, 'wear'], [/дитяч/i, 'kid'], [/мебл/i, 'sofa'], [/інструм/i, 'hammer'], [/авто/i, 'car']];
function ogFleaIcon(item) { const k = OG_FLEA.find(x => x[0].test(ogClean(item.category))); return k ? k[1] : 'box'; }
function ogFleaKind(item) { const i = ogFleaIcon(item); return i === 'device' || i === 'wear' ? i : 'box'; }
function ogFleaPrice(item) {
  const s = ogClean(item.price);
  if (!s) return 'Ціна договірна';
  if (/^0+\D*$/.test(s)) return 'Віддам';
  return ogMoney(/\d/.test(s) && !/грн|₴|\$|€|дол/i.test(s) ? s + ' грн' : s);
}
function ogFleaCard(item, id) {
  ogItems.set(id, { kind: 'flea', item });
  return ogPicCard(id, { kind: ogFleaKind(item), icon: ogFleaIcon(item), date: ogDate(item.added), vip: isVipFlag(item.vip), photos: item.photos, src: ogClean(item.category), by: ogEmpty(item.condition) ? '' : ogClean(item.condition), price: ogFleaPrice(item), name: ogCap(item.title), fresh: item.isNewItem, go: 'Опис' });
}
function ogEstateKind(item) { return /оренд/i.test(item.dealType) ? 'rent' : 'sale'; }
// Валюта вже в ціні («4000 грн», «15000 $»); у найстаріших оголошень її немає — тоді долари
function ogEstatePrice(item) { const s = ogClean(item.price).replace(/^0+\D*$/, ''); return ogMoney(/\d/.test(s) && !/\$|€|грн|₴|дол/i.test(s) ? s + ' $' : s || 'Договірна'); }
// «на місяць» — лише в оренди з ціною
function ogMonth(item) { return ogEstateKind(item) === 'rent' && /[1-9]/.test(ogClean(item.price)) ? ' <small>на&nbsp;місяць</small>' : ''; }
// «3-кімнатна квартира», «Будинок, 4 кімнати», «Гараж»: раніше всі звались «Квартира у Вільногірську»
function ogEstateName(item) {
  const type = ogCap(item.propertyType), rooms = ogClean(item.rooms), n = /^\d+$/.test(rooms) ? Number(rooms) : 0;
  if (/комерц/i.test(type)) return 'Комерційне приміщення';
  if (/гараж|кімнат/i.test(type) || ogEmpty(rooms)) return type;
  if (/квартир/i.test(type) && n) return `${n}-кімнатна квартира`;
  return `${type}, ${rooms} ${n ? pluralUk(n, 'кімната', 'кімнати', 'кімнат') : 'кімнат'}`;
}
// Опис, який подала людина («Без опису» підставляє сайт)
function ogOwnText(v) { return ogEmpty(v) || ogClean(v) === 'Без опису' ? '' : ogClean(v); }
function ogEstateCard(item, id) {
  ogItems.set(id, { kind: 'estate', item });
  // Назви в усіх схожі, тож на картці видно й початок опису: там адреса чи район
  const text = ogOwnText(item.description).replace(/([^\s.,;:!?])\s*\n\s*/g, '$1 · ').replace(/\s+/g, ' ').replace(/[\s,;·]+$/, '');
  const more = text.length > 110 ? text.slice(0, 110).replace(/\s\S*$/, '') + '…' : text;
  return ogPicCard(id, { kind: ogEstateKind(item), icon: 'home', date: ogDate(item.added), vip: item.isVip, photos: item.photos, src: ogClean(item.dealType), price: ogEstatePrice(item) + ogMonth(item), name: ogEstateName(item), more, fresh: item.isNewItem, go: 'Деталі' });
}
// Знахідки: «Знайдено» чи «Втрачено»
function ogLostKind(item) { return /втрач|загуб/i.test(item.type) ? 'lost' : 'found'; }
function ogLostCard(item, id) {
  const kind = ogLostKind(item);
  ogItems.set(id, { kind: 'lost', item });
  return ogPicCard(id, { kind, icon: kind === 'lost' ? 'search' : 'box', date: ogDate(item.added), photos: item.photos, src: ogClean(item.type), by: ogEmpty(item.category) ? '' : ogClean(item.category), name: ogCap(item.title), more: ogOwnText(item.description).replace(/\s+/g, ' '), fresh: item.isNewItem, go: 'Деталі' });
}
function ogShopIcon(shop) { const k = OG_SHOPS.find(x => x[0].test(ogClean(shop.category))); return k ? k[1] : 'bag'; }
function ogShopPhotos(shop) { return (Array.isArray(shop.photos) && shop.photos.length ? shop.photos : [shop.photo || shop.image]).filter(p => ogClean(p)); }
// «ул.Садова 15а(біля школи)» → «Вул. Садова, 15а (біля школи)»; «вул. Бульвар Миру 9» → «Бульвар Миру, 9»
function ogAddress(v) {
  if (ogEmpty(v)) return '';
  const s = ogClean(v).replace(/([^\s(])\(/g, '$1 (').replace(/\.(?=[А-ЯІЇЄҐ])/g, '. ').replace(/^(?:в?ул)\.?\s+/i, 'вул. ').replace(/^вул\. (?=(?:бульвар|провулок|площа|проспект)\s)/i, '');
  return ogCap(s.replace(/([а-яіїєґ'’ʼ»])\s+(\d+[а-яіїєґ]?(?:[-/][а-яіїєґ\d]+)?)(?=\s*(?:[(,]|$))/gi, '$1, $2'));
}
// Не магазин, а реклама місця: «Ваша реклама тут…» замість розділу, ні адреси, ні телефону
function ogShopAd(shop) { return ogClean(shop.category).length > 30 && ogEmpty(shop.address) && ogEmpty(shop.phone); }
// Відчинено чи ні (02.01.2027). Графік — рядками: «Пн - Пт: 09:00 - 18:00», «Перерва: 13:00 - 14:00», «Сб: за домовленістю»; дня немає — вихідний.
// Вужчий рядок уточнює ширший: «Пн - Нд: 08:00 - 21:00» і «Сб - Нд: 09:00 - 21:00» — у вихідні з дев'ятої. Рядок, якого не розібрати, —
// позначки немає зовсім: краще мовчати, ніж послати людину до зачинених дверей
const OG_DAYS = [/^(пн|понед)/, /^(вт|вівт)/, /^(ср|серед)/, /^(чт|четв)/, /^(пт|п.?ятн)/, /^(сб|субот)/, /^(нд|неділ)/];
const OG_DAY_TO = ['понеділка', 'вівторка', 'середи', 'четверга', 'п’ятниці', 'суботи', 'неділі'];
const OG_DAY_ON = ['у понеділок', 'у вівторок', 'у середу', 'у четвер', 'у п’ятницю', 'у суботу', 'у неділю'];
const ogWeeks = {}; // графік → сім днів: [[з, до], …] у хвилинах, слова («за домовленістю») або null — вихідний
function ogSpan(s) {
  const m = s.match(/^(?:з\s*)?(\d{1,2})[.:](\d{2})\s*(?:[-–—]|до)\s*(\d{1,2})[.:](\d{2})$/i);
  if (!m) return null;
  const a = +m[1] * 60 + +m[2], b = +m[3] * 60 + +m[4];
  return a < 1440 && b <= 1440 && +m[2] < 60 && +m[4] < 60 ? [a, b > a ? b : b + 1440] : null; // «20:00 - 02:00» — до другої ночі
}
function ogDayList(s) { // «Пн, Вт, Чт - Сб» → [0, 1, 3, 4, 5]
  const out = [], at = x => OG_DAYS.findIndex(r => r.test(x.trim().toLowerCase()));
  if (/^(щодня|щоденно|кожн)/i.test(s)) return [0, 1, 2, 3, 4, 5, 6];
  for (const part of s.split(',')) {
    const r = part.split(/[-–—]/).map(at);
    if (r.length > 2 || r.some(i => i < 0)) return null;
    for (let i = r[0]; ; i = (i + 1) % 7) { out.push(i); if (i === r[r.length - 1]) break; }
  }
  return out;
}
function ogWeek(v) {
  const key = ogClean(v);
  if (ogWeeks[key] !== undefined) return ogWeeks[key];
  const rows = [], week = [null, null, null, null, null, null, null];
  let rest = null, bad = false;
  key.split('\n').forEach(raw => {
    const line = raw.trim(), m = line.match(/^([^\d:]+?)\s*(?::\s*|\s(?=\d))(.*)$/);
    if (!line || /^без перерв/i.test(line)) return;
    const what = m ? m[2].trim() : line, off = /^(вихідн|зачинено|не працю)/i.test(what), spans = what.split(',').map(x => ogSpan(x.trim()));
    const val = /^(цілодобово|24\s*[/х]\s*7)/i.test(what) ? [[0, 1440]] : off ? null : spans.every(Boolean) ? spans : /\d/.test(what) ? undefined : what;
    if (m && /^(перерва|обід)$/i.test(m[1])) { if (val === undefined || (Array.isArray(val) && val.length > 1)) bad = true; else if (Array.isArray(val)) rest = val[0]; return; }
    const days = m ? ogDayList(m[1]) : Array.isArray(val) ? [0, 1, 2, 3, 4, 5, 6] : null;
    if (!days || val === undefined || val === '') bad = true; else rows.push([days, val]);
  });
  rows.sort((a, b) => b[0].length - a[0].length).forEach(r => r[0].forEach(d => { week[d] = r[1]; }));
  if (rest) week.forEach((d, i) => { // перерва ділить день навпіл; де її години поза робочими — дня не міняє
    if (Array.isArray(d)) week[i] = [].concat(...d.map(s => (rest[0] > s[0] && rest[1] < s[1] ? [[s[0], rest[0]], [rest[1], s[1]]] : [s])));
  });
  return (ogWeeks[key] = bad || !rows.length ? null : week);
}
// У великі свята години бувають інші — позначки немає: 31 грудня, 1 січня, Різдво, Великдень
function ogFeast(d) {
  const y = d.getFullYear(), is = (m, day) => d.getMonth() === m - 1 && d.getDate() === day;
  const a = (19 * (y % 19) + 15) % 30, b = (2 * (y % 4) + 4 * (y % 7) - a + 34) % 7, e = new Date(y, 2, 22 + a + b + 13); // юліанська Пасха + 13 діб
  return is(12, 31) || is(1, 1) || is(12, 25) || is(e.getMonth() + 1, e.getDate());
}
function ogClock(m) { const t = m > 1440 ? m - 1440 : m; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); }
// Стан зараз: k — on, rest, ask, off; s — коротко, на картку; l — повніше, у вікно
function ogShopNow(shop, now) {
  const w = ogWeek(shop.schedule);
  if (!w || ogFeast(now)) return null;
  const d = (now.getDay() + 6) % 7, t = now.getHours() * 60 + now.getMinutes(), was = w[(d + 6) % 7];
  const late = Array.isArray(was) ? was[was.length - 1][1] - 1440 : 0; // учорашній день ще триває (після опівночі)
  const day = late > t ? [[0, late]] : w[d], same = (k, s) => ({ k, s, l: s });
  if (typeof day === 'string') return /домовлен/i.test(day) ? { k: 'ask', s: 'За домовленістю', l: 'Сьогодні ' + day.charAt(0).toLowerCase() + day.slice(1) } : null;
  const cur = (day || []).find(s => t >= s[0] && t < s[1]), next = (day || []).find(s => s[0] > t);
  if (cur) {
    if (cur[0] === 0 && cur[1] === 1440) return same('on', 'Цілодобово');
    if (next && cur[1] - t <= 60) return { k: 'on', s: 'Перерва з ' + ogClock(cur[1]), l: `Відчинено · перерва ${ogClock(cur[1])} – ${ogClock(next[0])}` }; // скоро перерва — про неї й кажемо
    return same('on', 'Відчинено до ' + ogClock(day[day.length - 1][1]));
  }
  if (next && next !== day[0]) return same('rest', 'Перерва до ' + ogClock(next[0]));
  if (next) return { k: 'off', s: 'Зачинено до ' + ogClock(next[0]), l: 'Зачинено · сьогодні з ' + ogClock(next[0]) };
  for (let i = 1; i < 8; i++) {
    const x = w[(d + i) % 7];
    if (ogFeast(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i))) break;
    if (!Array.isArray(x)) continue;
    const at = ogClock(x[0][0]);
    return { k: 'off', s: 'Зачинено до ' + (i > 1 ? OG_DAY_TO[(d + i) % 7] : day ? at : 'завтра'), l: `Зачинено · ${i > 1 ? OG_DAY_ON[(d + i) % 7] : 'завтра'} з ${at}` };
  }
  return same('off', 'Зачинено');
}
// «Сьогодні 08:00 – 20:00» — на VIP-картці
function ogShopToday(shop, now) {
  const w = ogWeek(shop.schedule), day = w && w[(now.getDay() + 6) % 7];
  if (!w || ogFeast(now)) return '';
  if (!day) return 'Сьогодні вихідний';
  if (typeof day === 'string') return 'Сьогодні ' + day.charAt(0).toLowerCase() + day.slice(1);
  const all = `${ogClock(day[0][0])} – ${ogClock(day[day.length - 1][1])}`;
  return day.length === 2 ? `Сьогодні ${all}, перерва ${ogClock(day[0][1])} – ${ogClock(day[1][0])}` : all === '00:00 – 24:00' ? 'Цілодобово' : 'Сьогодні ' + all;
}
function ogRow(icon, text, cls) { return `<span class="og-row${cls ? ' ' + cls : ''}"${text ? '' : ' hidden'}>${ogIcon(icon)}<span>${escapeHTML(text)}</span></span>`; }
// long — рядком у вікні, інакше — позначкою на фото. Сказати нічого — лишається схована: після свята вона з'явиться сама
function ogStateHtml(shop, long, now) {
  const s = ogShopNow(shop, now), text = s ? (long ? s.l : s.s) : '';
  return `<span class="og-st${long ? ' og-st-l' : ''}${s ? ' og-st-' + s.k : ''}"${s ? '' : ' hidden'}>${escapeHTML(text)}</span>`;
}
// Час іде: позначки й «Сьогодні …» — на видимій сторінці двічі на хвилину
function ogShopTick() {
  const all = document.querySelectorAll('.og-st,.og-today'), now = all.length ? getKyivNow() : null;
  all.forEach(el => {
    const card = el.closest('[data-og]'), data = card ? ogItems.get(card.dataset.og) : ogWin && ogWin.data;
    if (!data || data.kind !== 'shop') return;
    const html = el.classList.contains('og-today') ? ogRow('time', ogShopToday(data.item, now), 'og-today') : ogStateHtml(data.item, !card, now);
    if (ogTicked.get(el) === html) return;
    el.insertAdjacentHTML('afterend', html); ogTicked.set(el.nextSibling, html); el.remove();
  });
}
const ogTicked = new WeakMap();
setInterval(() => { if (!document.hidden) ogShopTick(); }, 30 * 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) ogShopTick(); });

// Дати з тексту: «30.06.2026», «30.06», «2026-06-30», «30 червня»; без року — найближча. Кожна — північ того дня
function ogDaysIn(v) {
  const now = getKyivNow(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), out = [];
  const add = (day, month, year) => {
    if (day < 1 || day > 31 || month < 1 || month > 12) return;
    const at = y => new Date(y, month - 1, day), near = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map(at).sort((a, b) => Math.abs(a - today) - Math.abs(b - today))[0];
    out.push(year ? at(year < 100 ? 2000 + year : year) : near);
  };
  const re = new RegExp(`(\\d{4})-(\\d{2})-(\\d{2})|(\\d{1,2})[./](\\d{1,2})(?:[./](\\d{4}|\\d{2}))?(?!\\d)|(\\d{1,2})\\s+(${OG_MONTHS.join('|')})(?:\\s+(\\d{4}))?`, 'gi');
  ogClean(v).replace(re, (x, y, m, d, d2, m2, y2, d3, m3, y3) => { if (y) add(+d, +m, +y); else if (d2) add(+d2, +m2, y2 ? +y2 : 0); else add(+d3, OG_MONTHS.indexOf(m3.toLowerCase()) + 1, y3 ? +y3 : 0); });
  return { today, list: out.sort((a, b) => a - b) };
}
// Останній день минув (сам він ще рахується); дати немає — не минув ніколи
function ogPast(v) { const d = ogDaysIn(v), n = d.list.length; return n > 0 && d.today > d.list[n - 1]; }
// VIP: позначка в даних, а коли вказано «VIP до» (vipUntil) — до кінця того дня
function ogVipNow(shop) { return isVipFlag(shop.vip) && !ogPast(shop.vipUntil); }
// «до 30 червня», ще не почалась — «з 17 до 30 червня»; дати не розібрати — як написано
function ogPromoTerm(v) {
  const d = ogDaysIn(v), n = d.list.length, a = d.list[0], b = d.list[n - 1], day = x => `${x.getDate()} ${OG_MONTHS[x.getMonth()]}`;
  return !n ? (ogEmpty(v) ? '' : ogClean(v)) : n > 1 && a > d.today ? `з ${a.getMonth() === b.getMonth() ? a.getDate() : day(a)} до ${day(b)}` : 'до ' + day(b);
}

// big — велика картка на весь ряд: VIP-магазин, а коли VIP ні в кого немає — «Ваша реклама тут»
function ogShopCard(shop, id, big) {
  ogItems.set(id, { kind: 'shop', item: shop });
  const ad = ogShopAd(shop), vip = big === undefined ? ogVipNow(shop) : big, rich = vip && !ad, now = getKyivNow(), addr = ogAddress(shop.address);
  return ogPicCard(id, { kind: 'shop', cls: 'og-cs', icon: ogShopIcon(shop), mark: !ad, vip, photos: ogShopPhotos(shop), src: ogClean(shop.category) || 'Магазин', name: ogClean(shop.name), more: rich ? '' : addr, fresh: shop.isNewItem, go: 'Деталі',
    state: ad ? '' : ogStateHtml(shop, false, now), calls: rich ? ogShopCalls(shop.phone, 2) : '',
    lines: rich ? (addr ? ogRow('pin', addr) : '') + ogRow('time', ogShopToday(shop, now), 'og-today') : '' });
}
// Як додати свій магазин — словами, без кнопок (02.01.2027: «убери эти кнопки. просто напиши…»): фраза, що стояла тут із весни 2026.
// Натискається вся картка: Telegram адміна відкриється з готовим листом — людині лишається вписати своє. display — і тут: поруч ще може бути стара css
const OG_ASK = 'Добрий день! Хочу додати на сайт vilnohirsk.online свій магазин або акцію.\n\nНазва: \nАдреса: \nГрафік роботи: \nТелефон: \nАкція, якщо є: \nДіє до: \n\nФото надішлю наступним повідомленням.';
function ogAskHtml() {
  return `<a class="nb og-ask" style="display:grid" href="https://t.me/vilnohirsk?text=${encodeURIComponent(OG_ASK)}" target="_blank" rel="noopener"><i class="og-ask-i" aria-hidden="true">${ogIcon('send')}</i><span class="og-ask-t">Якщо бажаєте додати свій магазин або акцію, пишіть у Telegram</span> <b class="og-ask-c">@vilnohirsk</b></a>`;
}
// Увесь розділ «Магазини». Порядок: VIP, решта (shuffle — щоразу інший, щоб ніхто не був вічно першим), «Ваша реклама тут» —
// останньою; VIP ні в кого немає — вона стає на його велике місце вгорі
function ogShopsOrder(shops, shuffle) {
  const ads = shops.filter(ogShopAd), own = shops.filter(s => !ogShopAd(s)), vip = own.filter(ogVipNow), rest = shuffle(own.filter(s => !ogVipNow(s)));
  return vip.length ? [...vip, ...rest, ...ads] : [...ads.slice(0, 1), ...rest, ...ads.slice(1)];
}
function ogShopsHtml(shops) {
  const cards = shops.map((shop, i) => ogShopCard(shop, 'shop-detail-' + i, ogShopAd(shop) ? i === 0 : ogVipNow(shop)));
  return `${ogAskHtml()}<div class="og-g og-gf">${cards.join('')}</div>`;
}
function ogPromoCard(item, id) {
  const term = ogPromoTerm(item.validUntil); // «Діє до 30 червня», «Діє безстроково»
  ogItems.set(id, { kind: 'promo', item });
  return ogPicCard(id, { kind: 'promo', cls: 'og-cp', icon: 'tag', fit: true, vip: isVipFlag(item.vip), photos: item.photos || [], src: ogClean(item.shop) || 'Акція', price: ogMoney(item.discount), name: ogClean(item.title), more: term ? 'Діє ' + term.charAt(0).toLowerCase() + term.slice(1) : '', fresh: item.isNewItem, go: 'Детальніше' });
}

// ---- Вікно для читання ----
function ogJobView(job) {
  const src = jobSourceKey(job), info = ogJobInfo(job), p = info.p;
  const url = ogClean(job.url), tel = /^tel:/i.test(url) ? url.slice(4) : '';
  const facts = p ? p.facts.filter(f => !(OG_SAME[f[0]] && OG_SAME[f[0]].test(f[1]))) : [];
  if (!ogEmpty(job.employment)) facts.unshift(['Зайнятість', ogClean(job.employment), 'time']);
  if (p && p.place && !/^Вільногірськ(,|$)/.test(p.place)) facts.push(['Локація', p.place, 'pin']); // саме місто — у всіх однакове
  const text = p ? ogBodyHtml(p.body) : ogPlainHtml(job.description), date = ogDate(info.open);
  // Один номер у багатьох роботодавців (job.byCenter) — це телефон центру зайнятості: там треба назвати номер вакансії
  const no = info.no.replace(/^(.{4})(.{6})/, '$1\u00a0$2\u00a0'), ask = job.byCenter && no ? `<p>Телефон центру зайнятості.<br>Назвіть номер вакансії: <b>${no}</b></p>` : '';
  const fresh = info.no && parseDczDate(job.date) > parseDczDate(info.open) ? 'оновлено ' + ogDate(job.date) : '';
  return {
    color: jobSourceKey(job), photos: [], cls: 'og-wj',
    top: `<span class="og-src">${ogIcon(src)}${escapeHTML(JOB_SOURCES[src].badge)}</span>${date ? `<span class="og-date">${escapeHTML(date)}</span>` : ''}`,
    title: ogCap(job.title) || 'Без назви', under: ogFirm(job) ? ogIcon('firm') + `<span>${escapeHTML(ogFirm(job))}</span>` : '',
    price: ogSalary(job), text, facts: ogFactsHtml(facts), foot: escapeHTML(ogCap([no && !ask ? '№ вакансії: ' + no : '', fresh].filter(Boolean).join(' · '))),
    calls: ask + ogCallsHtml(ogClean(job.phone) || tel, safeHttpUrl(url))
  };
}
// Локація — лише коли це не саме місто: «Вільногірськ» скрізь однаковий
function ogPlace(item) { const p = ogClean(item.location); return ['Локація', /^(м\.?\s*)?в[іио]льно(гірськ|горськ|горск|гірск)[ау]?\.?$/i.test(p) ? '' : p, 'pin']; }
function ogFleaView(item) {
  return {
    color: ogFleaKind(item), photos: item.photos.map(getDriveImageUrl).filter(Boolean), cls: 'og-wf',
    top: `<span class="og-src">${ogIcon(ogFleaIcon(item))}${escapeHTML(ogClean(item.category))}</span>${ogDateTag('og-date', ogDate(item.added))}`,
    title: ogCap(item.title), under: '', price: ogFleaPrice(item), text: ogPlainHtml(ogOwnText(item.description)),
    facts: ogFactsHtml([['Стан', ogClean(item.condition), 'spark'], ogPlace(item)]), foot: '',
    calls: ogCallsHtml(ogPhoneOr(item.phone, item.description))
  };
}
function ogEstateView(item) {
  const kind = ogEstateKind(item), name = ogEstateName(item), type = ogClean(item.propertyType);
  return {
    color: kind, photos: item.photos.map(getDriveImageUrl).filter(Boolean), cls: 'og-wf',
    top: `<span class="og-src">${ogIcon(kind === 'rent' ? 'key' : 'home')}${escapeHTML(ogClean(item.dealType))}</span>${ogDateTag('og-date', ogDate(item.added))}`,
    title: name, under: '', price: ogEstatePrice(item) + ogMonth(item), text: ogPlainHtml(ogOwnText(item.description)),
    facts: name === ogCap(type) ? '' : ogFactsHtml([["Тип об'єкта", type, 'home'], ['Кімнат', ogClean(item.rooms), 'rooms']]), foot: '',
    calls: ogCallsHtml(ogPhoneOr(item.phone, item.description))
  };
}
function ogLostView(item) {
  const kind = ogLostKind(item);
  return {
    color: kind, photos: item.photos.map(getDriveImageUrl).filter(Boolean), cls: 'og-wf',
    top: `<span class="og-src">${ogIcon(kind === 'lost' ? 'search' : 'box')}${escapeHTML(ogClean(item.type))}</span>${ogDateTag('og-date', ogDate(item.added))}`,
    title: ogCap(item.title), under: '', price: '', text: ogPlainHtml(ogOwnText(item.description)),
    facts: ogFactsHtml([['Категорія', ogClean(item.category), 'tag'], ogPlace(item)]), foot: '',
    calls: ogCallsHtml(ogPhoneOr(item.phone, item.description))
  };
}
// Графік роботи — рівною табличкою «дні — години»; порожню «Перерва:» не показуємо
function ogHoursHtml(v) {
  const days = 'Пн|Вт|Ср|Чт|Пт|Сб|Нд';
  return ogEmpty(v) ? '' : ogClean(v).split('\n').map(raw => {
    const line = raw.trim(), m = line.match(/^([^\d:]+?)\s*(?::\s*|\s(?=\d))(.*)$/);
    const time = s => escapeHTML(ogCap(s.replace(/\b(\d{1,2})[.:](\d{2})\b/g, (x, h, min) => h.padStart(2, '0') + ':' + min).replace(/(\d)\s*[-–—]\s*(?=\d)/g, '$1 – ')));
    if (!m) return line ? `<b class="og-all">${time(line)}</b>` : '';
    return m[2] ? `<span>${escapeHTML(ogCap(m[1].replace(new RegExp(`(${days})\\s*[-–—]\\s*(?=${days})`, 'gi'), '$1 – ')))}</span><b>${time(m[2])}</b>` : '';
  }).join('');
}
// Кілька номерів через кому, біля номера буває ім'я: «0671234567 (Павло)» — тоді воно й на кнопці
function ogShopCalls(v, max) {
  const all = [].concat(...ogClean(v).split(/[,;\n]/).map(part => {
    const p = ogPhones(part), who = p.rest.replace(/[()]/g, '').trim();
    return p.calls.map(c => `<a class="og-call" href="tel:${escapeHTML(c.tel)}">${ogIcon('phone')}<span>${escapeHTML(c.show)}${who ? `<small>${escapeHTML(who)}</small>` : ''}</span></a>`);
  }));
  return all.slice(0, max || all.length).join('');
}
function ogShopView(shop) {
  const cat = ogClean(shop.category), ad = ogShopAd(shop);
  const addr = ogAddress(shop.address), hours = ogHoursHtml(shop.schedule), link = safeHttpUrl(shop.instagram, true);
  const yes = v => v === true || v === 'true' || v === '✅';
  const tg = ad && ogClean(shop.name).match(/@([a-z]\w{4,31})/i);
  const facts = (hours ? ogTile('Графік роботи', 'time', `<span class="og-hours">${hours}</span>`, true) : '') + (ad ? '' : ogTile('Термінал', 'card', yes(shop.contactless) ? 'Є' : 'Немає', true, 'og-line')) + (yes(shop.wifi) ? ogTile('Wi-Fi', 'signal', 'Є', true, 'og-line') : '');
  return {
    color: 'shop', photos: ogShopPhotos(shop).map(getDriveImageUrl).filter(Boolean), cls: 'og-wf og-ws',
    top: `<span class="og-src">${ogIcon(ad ? 'star' : ogShopIcon(shop))}${escapeHTML(ad ? 'VIP' : cat || 'Магазин')}</span>`,
    title: ad ? cat : ogClean(shop.name), under: addr ? `${ogIcon('pin')}<span>${escapeHTML(addr)}</span>` : '', state: ad ? '' : ogStateHtml(shop, true, getKyivNow()), price: '', text: ad ? ogPlainHtml(shop.name) : '',
    facts: facts ? `<dl class="og-facts">${facts}</dl>` : '', foot: '',
    calls: ogLinkHtml(link, /instagram\.com/i.test(link) ? 'Instagram' : 'Сайт') + (tg ? ogLinkHtml('https://t.me/' + tg[1], 'Telegram @' + tg[1]) : '') + ogShopCalls(shop.phone)
  };
}
// Перше посилання з опису — на кнопку; рядок, де, крім нього, лише «Сайт:», прибираємо
function ogPromoView(item) {
  const text = ogClean(item.description), url = (text.match(/https?:\/\/[^\s<]+/) || [''])[0].replace(/[.,;:!?)»]+$/, '');
  const lines = text.split('\n').map(l => { if (!url || !l.includes(url)) return l; const rest = l.replace(url, '').trimEnd(); return /^[^\p{L}]*[\p{L}\s]{0,16}:?$/u.test(rest) ? null : rest; }).filter(l => l !== null);
  return {
    color: 'promo', photos: (item.photos || []).map(getDriveImageUrl).filter(Boolean), cls: 'og-wf',
    top: `<span class="og-src">${ogIcon('tag')}Акція</span>`,
    title: ogClean(item.title), under: ogEmpty(item.shop) ? '' : `${ogIcon('bag')}<span>${escapeHTML(ogClean(item.shop))}</span>`, price: ogMoney(item.discount), text: ogPlainHtml(lines.join('\n')),
    facts: ogFactsHtml([['Діє', ogCap(ogPromoTerm(item.validUntil)), 'time']]), foot: '',
    calls: ogCallsHtml(item.phone, safeHttpUrl(url) || safeHttpUrl(item.link), 'Перейти на сайт')
  };
}
const OG_VIEWS = { job: ogJobView, flea: ogFleaView, estate: ogEstateView, lost: ogLostView, shop: ogShopView, promo: ogPromoView };
function ogPhotosHtml(photos, title) {
  if (!photos.length) return '';
  const n = photos.length, alt = i => escapeHTML(`${title} — фото ${i + 1} з ${n}`);
  const slides = photos.map((u, i) => `<button type="button" class="og-sl" data-og-photo="${i}" aria-label="Збільшити фото ${i + 1} з ${n}">${ogIcon('photo')}<img class="og-bg" src="${escapeHTML(u)}" alt=""${i ? ' loading="lazy"' : ''} decoding="async"><img class="og-im" src="${escapeHTML(u)}" alt="${alt(i)}"${i ? ' loading="lazy"' : ''} decoding="async"></button>`).join('');
  return `<div class="og-ph"><div class="og-box"><div class="og-tr">${slides}</div>`
    + (n > 1 ? `<button type="button" class="og-ar og-pv" data-og-step="-1" aria-label="Попереднє фото">${ogIcon('prev')}</button><button type="button" class="og-ar og-nx" data-og-step="1" aria-label="Наступне фото">${ogIcon('next')}</button><span class="og-n" aria-hidden="true">1 / ${n}</span>` : '')
    + `</div>${n > 1 ? `<div class="og-ths">${photos.map((u, i) => `<button type="button" class="og-th${i ? '' : ' on'}" data-og-go="${i}" aria-label="Фото ${i + 1}"><img src="${escapeHTML(u)}" alt="" loading="lazy" decoding="async"></button>`).join('')}</div>` : ''}</div>`;
}
function ogShow(id, data, from) {
  ogHide(true);
  const v = OG_VIEWS[data.kind](data.item);
  const el = document.createElement('div');
  el.id = 'og-window';
  // custom-modal-overlay.active: за цим класом решта сайту знає, що відкрите вікно й прокручувати сторінку під ним не слід
  el.className = 'custom-modal-overlay active og-w ' + v.cls + (v.photos.length ? ' og-has' : '');
  el.style.setProperty('--rgb', OG_COLORS[v.color]);
  el.innerHTML = `<div class="og-p" role="dialog" aria-modal="true" aria-labelledby="og-title" tabindex="-1">
      <div class="og-h">${v.top}<button type="button" class="og-x" data-og-close aria-label="Закрити">${ogIcon('close')}</button></div>
      <div class="og-s">${ogPhotosHtml(v.photos, v.title)}
        <div class="og-b">
          <h3 id="og-title">${escapeHTML(v.title)}</h3>
          ${v.under ? `<p class="og-under">${v.under}</p>` : ''}${v.state || ''}${v.price ? `<p class="og-price">${v.price}</p>` : ''}
          ${v.text ? `<div class="og-text">${v.text}</div>` : ''}${v.facts}${v.foot ? `<p class="og-foot">${v.foot}</p>` : ''}
        </div></div>
      ${v.calls ? `<div class="og-f">${v.calls}</div>` : ''}
    </div>`;
  el.addEventListener('click', ogClick);
  const track = el.querySelector('.og-tr');
  if (track) track.addEventListener('scroll', () => ogPhotoSync(el), { passive: true });
  document.body.appendChild(el);
  document.body.style.overflow = 'hidden';
  ogWin = { el, id, data, photos: v.photos, from, at: Date.now() }; ogLast = { id, data };
  el.querySelector('.og-p').focus({ preventScroll: true });
}
function ogHide(silent) {
  if (!ogWin) return;
  const { el, from } = ogWin;
  ogWin = null; el.remove();
  if (!document.querySelector('.custom-modal-overlay.active') && !document.querySelector('.image-modal.active')) document.body.style.overflow = '';
  if (!silent && from && from.isConnected) from.focus({ preventScroll: true });
}
function ogOpen(id, from) {
  const data = ogItems.get(id);
  if (!data) return;
  ogShow(id, data, from);
  // Окремий крок в історії: «Назад» закриває вікно, а розділ під ним лишається там, де був
  try { history.pushState(Object.assign({}, history.state, { og: 1 }), ''); } catch (e) {}
}
function ogClose() {
  if (history.state && history.state.og) { history.back(); return; } // закриє ogOwnsPop
  ogHide();
}
// Крок по історії, який стосується вікна (викликає popstate в app.js): true — далі нічого не робити
function ogOwnsPop(st) {
  if (ogWin) { ogHide(); return true; } // фото на весь екран над вікном має свій крок — його закриває app.js
  if (st.og) { // «Вперед» — знову те саме вікно, якщо розділ ще відкритий
    if (ogLast && document.documentElement.classList.contains('section-open')) ogShow(ogLast.id, ogLast.data, null);
    return true;
  }
  return false;
}

// ---- Фото у вікні ----
function ogPhotoAt(el) { const t = el.querySelector('.og-tr'); return t && t.clientWidth ? Math.round(t.scrollLeft / t.clientWidth) : 0; }
function ogPhotoGo(el, i) {
  const t = el.querySelector('.og-tr'), n = t.children.length;
  t.scrollTo({ left: ((i + n) % n) * t.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
function ogPhotoSync(el) {
  const i = ogPhotoAt(el), n = el.querySelector('.og-n');
  if (!n || el.dataset.i === String(i)) return;
  el.dataset.i = i;
  n.textContent = `${i + 1} / ${el.querySelector('.og-tr').children.length}`;
  el.querySelectorAll('.og-th').forEach((t, k) => t.classList.toggle('on', k === i));
}
function ogClick(e) {
  e.stopPropagation(); // інакше загальний обробник кліків закрив би розділ під вікном
  const at = s => e.target.closest(s);
  if (e.target === e.currentTarget && Date.now() - ogWin.at < 400) return; // другий дотик подвійного натискання по картці
  if (e.target === e.currentTarget || at('[data-og-close]')) { ogClose(); return; }
  const photo = at('[data-og-photo]'), go = at('[data-og-go]'), step = at('[data-og-step]');
  if (photo) openImageModal(ogWin.photos, +photo.dataset.ogPhoto, e);
  else if (go) ogPhotoGo(ogWin.el, +go.dataset.ogGo);
  else if (step) ogPhotoGo(ogWin.el, ogPhotoAt(ogWin.el) + +step.dataset.ogStep);
}

document.addEventListener('click', e => {
  const card = e.target.closest && e.target.closest('.og-c[data-og]');
  if (!card || e.target.closest('a')) return; // телефон на VIP-картці — дзвінок, а не вікно
  ogOpen(card.dataset.og, card.tagName === 'BUTTON' ? card : card.querySelector('button') || card);
});
document.addEventListener('keydown', e => {
  if (!ogWin) return;
  const photo = document.querySelector('.image-modal.active');
  if (e.key === 'Escape') { if (photo) { closeImageModal(); return; } ogClose(); return; }
  if (photo) return;
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && ogWin.el.querySelector('.og-ar')) { e.preventDefault(); ogPhotoGo(ogWin.el, ogPhotoAt(ogWin.el) + (e.key === 'ArrowRight' ? 1 : -1)); return; }
  if (e.key !== 'Tab') return; // Tab ходить лише по вікну
  const all = [...ogWin.el.querySelectorAll('button,a[href]')].filter(x => x.offsetParent), first = all[0], last = all[all.length - 1], cur = document.activeElement;
  if (!ogWin.el.contains(cur) || (e.shiftKey ? cur === first || cur.classList.contains('og-p') : cur === last)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
});
// Фото не завантажилось — прибрати його: на картці лишається малюнок розділу
document.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && t.closest('.og-c,.og-w')) t.remove(); }, true);
