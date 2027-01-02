// Розділ «Афіша» — ревізія 02.01.2027 («да» на звіт): в афіші є назва, дата й місце, найближча стоїть першою, минулі зникають самі;
// фото міста вантажаться легкими копіями, нові — згори; поки афіш немає, плитка зветься «Фото міста» і одразу відкриває фото.
// Файл стоїть перед app.js: той бачить (AF), що він на місці, і віддає сюди малювання. Вигляд — css/afisha.css.
// Дані — data/afisha.yaml (пише застосунок «Адмінка ВО»), картинки — img/afisha та img/foto: «X.jpg» — ціла, «X-s.jpg» — легка копія.
// Той самий файл читає Notify.gs: нова чинна афіша чи нове фото — це сповіщення підписникам.

const AF_EV = 'alert-events-content', AF_PH = 'gallery-list-content';
let afRaw = null;                 // файл, як прийшов: { afishi, foto }; null — ще не завантажився
let afList = [], afShots = [];    // чинні афіші (найближча — перша) і фото міста
let afOn = false, afDown = false; // чи є що показати у вкладці «Афіші»; файл не відповів
let afBusy = null;                // уже вантажиться: афіші й фото просять той самий файл

// ===== Дати =====
const AF_WD = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const afText = v => ogClean(v instanceof Date ? v.toISOString().slice(0, 10) : v);
const afToday = () => ogDaysIn('').today;
const afDays = d => Math.round((d - afToday()) / 864e5);         // скільки днів лишилось: 0 — сьогодні
const afDay = d => `${d.getDate()} ${OG_MONTHS[d.getMonth()]}`;  // «30 травня»
const afSpan = x => (x.from.getMonth() === x.to.getMonth() ? `${x.from.getDate()}–${afDay(x.to)}` : `${afDay(x.from)} – ${afDay(x.to)}`); // «5–7 червня»

// Запис із файлу → афіша. from і to — перший та останній день; афіша без дати їх не має і стоїть, доки її не приберуть
function afTake(x) {
  const day = afText(x.day), days = ogDaysIn(day).list, last = ogDaysIn(afText(x.last_day)).list, from = days[0] || null, end = last[last.length - 1] || days[days.length - 1];
  const t = /^(\d{1,2})[:.](\d{2})$/.exec(afText(x.start));
  return { title: afText(x.title), date: day, photo: getDriveImageUrl(afText(x.photo)), place: afText(x.place), start: t ? `${t[1].padStart(2, '0')}:${t[2]}` : afText(x.start), from, to: end ? (from && from > end ? from : end) : null };
}
const afLong = x => x.from && x.to > x.from;
// «Субота, 30 травня, 14:00», «Завтра, 14:00», «5–7 червня», «Триває до 7 червня»; дата словами — як написано («Щосуботи, 10:00»)
function afWhen(x) {
  const t = x.start ? ', ' + x.start : '';
  if (!x.from) return x.date ? ogCap(x.date) + t : x.to ? `До ${afDay(x.to)}` : x.start;
  const left = afDays(x.from), long = afLong(x);
  if (long && left < 0) return afDays(x.to) > 0 ? `Триває до ${afDay(x.to)}` : 'Сьогодні останній день';
  if (left === 0) return 'Сьогодні' + t + (long ? ` (до ${afDay(x.to)})` : '');
  if (long) return afSpan(x) + t;
  return (left === 1 ? 'Завтра' : `${ogCap(UA_WEEKDAYS_FULL[x.from.getDay()].replace("'", '’'))}, ${afDay(x.from)}`) + t;
}
// Те саме для плитки: «сб 14:00», «завтра 14:00», «30 травня», «до 7 червня»
function afSoon(x) {
  if (!x.from) return '';
  const left = afDays(x.from), t = x.start ? ' ' + x.start : '';
  if (left === 0) return 'сьогодні' + t;
  if (afLong(x)) return left > 0 ? afSpan(x) : afDays(x.to) > 0 ? `до ${afDay(x.to)}` : 'останній день';
  return left === 1 ? 'завтра' + t : left < 7 ? AF_WD[x.from.getDay()] + (t || ', ' + afDay(x.from)) : afDay(x.from);
}
// Порядок: за днем і годиною; те, що триває не перший день, — після сьогоднішніх; без дати — в кінці
function afKey(x) {
  if (!x.from) return '9';
  const left = Math.max(0, afDays(x.from)), hour = afLong(x) && afDays(x.from) < 0 ? '98' : /^\d\d:/.test(x.start) ? x.start : '97';
  return '1' + String(left).padStart(5, '0') + hour;
}
// Найближча подія — для плитки: та, що почалась понад годину тому, поступається наступній
function afNext() {
  const now = getKyivNow(), min = now.getHours() * 60 + now.getMinutes();
  const gone = x => !afLong(x) && afDays(x.from) === 0 && /^\d\d:/.test(x.start) && +x.start.slice(0, 2) * 60 + +x.start.slice(3) + 60 < min;
  return afList.find(x => x.from && !gone(x)) || afList[0];
}

// ===== Картки =====
const afSmall = url => url.replace(/(img\/(?:afisha|foto)\/[^?#]+)\.jpg$/i, '$1-s.jpg');
// Легкої копії немає (картинку додали руками) — візьмемо цілу, див. обробник помилок унизу
const afPic = (url, alt, attrs) => { const s = afSmall(url); return `<img alt="${alt}" src="${escapeHTML(s)}"${s === url ? '' : ` data-full="${escapeHTML(url)}"`} decoding="async"${attrs || ''}>`; };
const AF_ASKS = {
  events: ['send', 'Якщо бажаєте додати свою афішу, пишіть у Telegram', 'Добрий день! Хочу додати на сайт vilnohirsk.online афішу.\n\nНазва: \nДата і час: \nМісце: \n\nКартинку надішлю наступним повідомленням.'],
  gallery: ['photo', 'Маєте круті фото нашого міста? Надсилайте:', 'Добрий день! Хочу додати на сайт vilnohirsk.online свої фото міста.\n\nЯк підписати автора: \n\nФото надішлю наступним повідомленням.']
};
// Як у «Шопінгу»: натискається вся картка, Telegram відкривається з готовим листом
function afAsk(kind) {
  const a = AF_ASKS[kind];
  return `<a class="nb og-ask" style="display:grid" href="https://t.me/vilnohirsk?text=${encodeURIComponent(a[2])}" target="_blank" rel="noopener"><i class="og-ask-i" aria-hidden="true">${ogIcon(a[0])}</i><span class="og-ask-t">${a[1]}</span> <b class="og-ask-c">@vilnohirsk</b></a>`;
}
// Крапка «нове» тримається останнього слова назви — сама в рядку не лишається
function afName(name, dot) {
  const i = name.lastIndexOf(' ') + 1;
  return !dot || name.length - i > 18 ? name + dot : `${name.slice(0, i)}<span class="af-nb">${name.slice(i)}${dot}</span>`;
}
function afCard(x, i, alone) {
  const when = afWhen(x), name = escapeHTML(x.title), hot = x.from && afDays(x.from) <= 0;
  const pic = !x.photo ? '' : alone ? `<img class="og-bg" alt="" src="${escapeHTML(x.photo)}" decoding="async"><img alt="Афіша" src="${escapeHTML(x.photo)}" decoding="async">` : afPic(x.photo, '', ' class="og-bg" loading="lazy"') + afPic(x.photo, 'Афіша', ' loading="lazy"');
  return `<article class="nb af-c${x.photo ? '' : ' af-np'}"><div class="af-pic">${ogIcon('ticket')}${pic}</div>`
    + `<div class="af-b">${name || x.isNewItem ? `<h3>${afName(name || 'Афіша', x.isNewItem ? NEW_BADGE_HTML : '')}</h3>` : ''}${when ? `<p class="af-w${hot ? ' af-hot' : ''}">${ogIcon('time')}<span>${escapeHTML(when)}</span></p>` : ''}${x.place ? `<p class="af-p">${ogIcon('pin')}<span>${escapeHTML(x.place)}</span></p>` : ''}</div>`
    + `${x.photo ? `<button type="button" class="af-open" onclick="afZoom(${i},event)" aria-label="Відкрити афішу${name ? ': ' + name : ''}"></button>` : ''}</article>`;
}
function afEventsHtml() {
  const n = afList.length;
  return (n ? `<div class="af-g af-${n > 4 ? 'n' : n}">${afList.map((x, i) => afCard(x, i, n === 1)).join('')}</div>` : nxEmpty('ticket', 'Афіш поки немає')) + afAsk('events'); // спершу афіші: запрошення вгорі відсувало б дату за край екрана
}
function afShotsHtml() {
  const n = afShots.length;
  return afAsk('gallery') + (n ? `<div class="nb-shots">${afShots.map((x, i) => `<button type="button" class="nb-shot" onclick="openImageModal(afShots,${i},event)" aria-label="Відкрити фото ${i + 1} з ${n}">${ogIcon('photo')}${afPic(x.url, 'Фото міста', ' loading="lazy"')}${x.isNewItem ? '<b class="nb-dot" title="Нове"></b>' : ''}${x.author ? `<span>${ogIcon('photo')}${escapeHTML(x.author)}</span>` : ''}</button>`).join('')}</div>`
    : nxEmpty('photo', 'Фотографій поки немає')) + (afOn ? '' : afAsk('events')); // вкладки «Афіші» без афіш немає — запрошення під фото
}
// Афіша на весь екран; поруч гортаються решта афіш із картинками
function afZoom(i, ev) {
  const all = afList.filter(x => x.photo);
  openImageModal(all.map(x => x.photo), all.indexOf(afList[i]), ev);
}

// ===== Плитка головної: найближча подія, а без афіш — фото міста =====
const AF_SVG = {
  ticket: '<path d="M2 9a3 3 0 1 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 1 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="m12 8.7 1 2.06 2.27.33-1.64 1.6.39 2.26L12 13.88l-2.02 1.07.39-2.26-1.64-1.6 2.27-.33z"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>'
};
// t — назва події (порожньо — афіш немає), w — коли, n — скільки фото
function afTileSet(t, w, n) {
  const tile = document.querySelector('#tile-home .th-tile[data-merge="afisha"]');
  if (!tile) return;
  const sig = [t, w, n].join('|'), name = tile.querySelector('.th-l'), d = tile.querySelector('.th-d'), svg = tile.querySelector('svg.nx');
  if (tile.dataset.now === sig) return;
  tile.dataset.now = sig;
  tile.classList.toggle('af-foto', !t);
  if (name && name.firstChild) name.firstChild.data = t ? 'Афіша' : 'Фото міста';
  if (svg) svg.innerHTML = t ? AF_SVG.ticket : AF_SVG.camera;
  if (!d) return;
  d.textContent = '';
  [[t, 'af-tt'], [w, 'af-tw'], [t ? '' : n ? n + ' фото' : 'Світлини міста', '']].forEach(a => {
    if (!a[0]) return;
    const s = document.createElement('span');
    s.className = a[1]; s.textContent = a[0]; d.appendChild(s);
  });
}
function afTile() {
  const x = afOn ? afNext() : null, k = { t: x ? x.title || 'Афіша' : '', w: x ? afSoon(x) : '', n: afShots.length, d: getKyivDateISO() };
  afTileSet(k.t, k.w, k.n);
  try { localStorage.setItem('af_tile', JSON.stringify(k)); } catch (e) {}
}
// Наступного разу плитка одразу така, як була, — без миготіння, доки йдуть дані; учорашнє «завтра» вже не показуємо
(function () {
  try {
    const k = JSON.parse(localStorage.getItem('af_tile') || 'null'), now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Kyiv' }));
    if (k && nxOn()) afTileSet(k.t, k.d === [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(x => String(x).padStart(2, '0')).join('-') ? k.w : '', k.n);
  } catch (e) {}
})();

// ===== Вкладка «Афіші» — лише коли афіша є. Відкрили її зі старого сповіщення чи посилання — лишається, доки людина там =====
const afPart = () => afOn || tileSourceTab('alert-events').classList.contains('active');
function afTabs() {
  const root = document.documentElement, was = afOn, open = root.classList.contains('section-open') && document.querySelector('#alert-events.active,#alert-gallery.active');
  afOn = afList.length > 0;
  if (!open || was === afOn) return;
  renderSecTabs(open.id);
  const title = document.getElementById('section-bar-title');
  if (title && !root.classList.contains('cabinet-open')) title.textContent = tileTitleFor(open.id);
}

// ===== Завантаження: три спроби; показане при збої лишається =====
function afLoad() {
  const done = () => { afBusy = null; };
  if (!afBusy) { afBusy = afRead(); afBusy.then(done, done); }
  return afBusy;
}
async function afRead() {
  if (!yamlReady('afisha', afLoad, () => { afDown = true; afDraw(); })) return;
  try {
    const d = jsyaml.load(await fetchCachedText('./data/afisha.yaml', 'afisha')) || {}, rows = list => (Array.isArray(list) ? list : []).filter(x => x && typeof x === 'object');
    afRaw = { afishi: rows(d.afishi).filter(x => x.active !== false), foto: rows(d.foto).filter(x => afText(x.photo)) };
    afDown = false;
  } catch (e) { logSectionError('афіша', e); afDown = true; }
  afDraw();
}
function afDraw() {
  const ev = document.getElementById(AF_EV), ph = document.getElementById(AF_PH);
  if (!afRaw) {
    if (!afDown) return;
    invalidateRender('render_events'); invalidateRender('render_gallery');
    showSectionFailure(AF_EV, 'loadEventsData', 'afisha'); showSectionFailure(AF_PH, 'loadGalleryData', 'afisha');
    return;
  }
  // Дні рахуємо щоразу: опівночі «Завтра» стає «Сьогодні», а минула афіша зникає і без нових даних
  const today = afToday();
  afList = afRaw.afishi.map(afTake).filter(x => (x.title || x.photo) && !(x.to && today > x.to)).map((x, i) => [afKey(x), i, x]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1])).map(a => a[2]);
  afShots = afRaw.foto.map(x => ({ url: getDriveImageUrl(afText(x.photo)), author: afText(x.author) }));
  markNewItems(afList, 'events'); checkNotification('events', afList);
  markNewItems(afShots, 'foto'); checkNotification('foto', afShots);
  updateEventsTabBadge(afList.length);
  afTabs(); afTile();
  const a = afEventsHtml(), b = afShotsHtml();
  if (ev && dataChanged('render_events', a)) ev.innerHTML = a;
  if (ph && dataChanged('render_gallery', b)) ph.innerHTML = b;
}

// Легкої копії немає — показуємо цілу картинку. Не завантажилась і вона — js/rozdily.js прибере її, лишиться значок
document.addEventListener('error', e => {
  const t = e.target, full = t && t.tagName === 'IMG' && t.dataset.full;
  if (full) { t.removeAttribute('data-full'); t.src = full; }
}, true);
