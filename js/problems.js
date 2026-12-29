// «Проблеми міста» (з 08.12.2026 — у беті, далі — для всіх). Мешканці позначають на мапі проблему —
// сухе дерево, калюжі, яму, темну вулицю — з фото й описом. Надіслати можна лише з входом у «Мій кабінет»
// (08.12–13.12.2026 можна було й без входу — так каже сервер полем noLogin поруч із мапою); «Підтримати» —
// будь-хто, з 13.12.2026 й без входу: один телефон (ключ браузера pr_dev) — один голос;
// на мапі — без імені й пошти, підпис «Мешканець». Спершу звернення перевіряє адміністратор
// (застосунок «Адмінка ВО»), потім воно на мапі зі станом: Нове → Передано → В роботі → Вирішено.
// Сервер — воркер «Адмінки ВО» (/public/problems), мапа — Leaflet + OpenStreetMap, адреса за міткою — Nominatim.
// Відео (з 08.12.2026): одне на звернення, до хвилини. Телефон сам стискає його до 720p (H.264, MP4) бібліотекою
// Mediabunny (js/vendor, вантажимо лише тоді, коли людина обрала відео) — без даних про телефон і GPS — і надсилає
// окремо, слідом за зверненням; кадр з відео (обкладинка) іде в самому зверненні.
// Розділ відкривається плиткою, як інші (openTileSection('problems-tab', 'schedule')); кроки всередині
// (картка, список, нове звернення, «Мої звернення») — окремими кроками історії: «Назад» повертає на крок назад.

const PR_API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
  ? 'http://127.0.0.1:8799/public/problems'   // перевірка на своєму комп'ютері — тестовий сервер
  : 'https://dopysy-scheduler.dopysy-scheduler.workers.dev/public/problems';
const PR_CENTER = [48.4790, 34.0180];
// Мапа з об'ємними будинками (з 13.12.2026, він обрав «Liberty»: «давай первый вариант») — OpenFreeMap: безкоштовно,
// без ключів і лімітів, дані OpenStreetMap. Бібліотеку MapLibre вантажимо, лише коли відкрили мапу звернень.
// Не вийшло (телефон без WebGL, бібліотека чи мапа не дійшли) — стара пласка мапа Leaflet, як до 13.12 (prMapLeaflet).
// Масштаби в коді — як у Leaflet (14 — усе місто, 17 — вулиця); MapLibre рахує на 1 менше (prMapGL).
const PR_GL = {
  js: 'https://unpkg.com/maplibre-gl@5.24.1/dist/maplibre-gl.js', jsSri: 'sha384-nXMl9YiLoSG5KBPTFgvxVuIqQQcqIvo0bFrvoEaGJC6r7IibIzF1S36Zbf/sKBtL',
  css: 'https://unpkg.com/maplibre-gl@5.24.1/dist/maplibre-gl.css', cssSri: 'sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK',
  style: 'https://tiles.openfreemap.org/styles/liberty',
  pitch: 50, // нахил мапи — будинки видно збоку
};
// Супутник — Esri World Imagery: над містом знімки 17.08.2025, 31 см на точку; 19-го масштабу тут нема — збільшуємо 18-й
const PR_SAT = { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  attr: 'Tiles &copy; Esri — Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community' };
// Межі міста — як на сервері: мітку деінде він не прийме
const PR_BOUNDS = { south: 48.43, north: 48.53, west: 33.93, east: 34.1 };
const PR_TEXT_MIN = 10, PR_TEXT_MAX = 500, PR_PHOTOS = 3, PR_LANDMARK_MAX = 120;
// Відео — до хвилини (довше — надішлемо перші 60 с), 720p ≈ 11 МБ за хвилину; сервер приймає до 25 МБ
const PR_VIDEO_SEC = 60, PR_VIDEO_BYTES = 25000000, PR_VIDEO_BITRATE = 1500000;
const PR_MB_URL = new URL('vendor/mediabunny.min.js?v=1.66.5', (document.currentScript && document.currentScript.src) || location.href).href;
const PR_JSON = { 'Content-Type': 'text/plain;charset=UTF-8' }; // text/plain — браузер не питає сервер окремим запитом

const PR_I = {
  tree: '<path d="M8 19a4 4 0 0 1-2.24-7.32A3.5 3.5 0 0 1 9 6.03V6a3 3 0 1 1 6 0v.04a3.5 3.5 0 0 1 3.24 5.65A4 4 0 0 1 16 19Z"/><path d="M12 19v3"/>',
  drop: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
  cone: '<path d="M9.7 3.5h4.6l4.5 15.5H5.2z"/><path d="M7.6 10.5h8.8M6.4 14.8h11.2"/><path d="M3 21h18"/>',
  bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6M14 11v6"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  swing: '<path d="M4 21V4M20 21V4M2 4h20"/><path d="M9 4v10M15 4v10"/><path d="M7.5 14h9"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3.5"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  locate: '<path d="M2 12h3M19 12h3M12 2v3M12 19v3"/><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/>',
  thumb: '<path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  map: '<path d="M14.1 5.9 9.9 4 3 6.6v13.4l6.9-2.6 4.2 1.9 6.9-2.6V3.3z"/><path d="M9.9 4v13.4M14.1 5.9v13.4"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>',
  video: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m22 8-6 4 6 4z"/>',
  tap: '<path d="M22 14a8 8 0 0 1-8 8"/><path d="M18 11v-1a2 2 0 0 0-4 0"/><path d="M14 10V9a2 2 0 0 0-4 0v1"/><path d="M10 9.5V4a2 2 0 0 0-4 0v10"/><path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
  sat: '<path d="M13 7 9 3 5 7l4 4"/><path d="m17 11 4 4-4 4-4-4"/><path d="m8 12 4 4 6-6-4-4Z"/><path d="m16 8 3-3"/><path d="M9 21a6 6 0 0 0-6-6"/>',
  play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>',
  arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
};
function prIco(n, s = 20, w = 2) {
  return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PR_I[n] || ''}</svg>`;
}

// Що сталося — ті самі коди, що на сервері (server/src/problems.js «Адмінки ВО»)
const PR_CATS = {
  tree:   { name: 'Дерева', long: 'Сухі та аварійні дерева', c: '#4ade80', i: 'tree' },
  water:  { name: 'Калюжі', long: 'Калюжі та підтоплення', c: '#38bdf8', i: 'drop' },
  road:   { name: 'Дороги', long: 'Ями на дорогах', c: '#fb923c', i: 'cone' },
  light:  { name: 'Освітлення', long: 'Освітлення', c: '#facc15', i: 'bulb', dark: true },
  trash:  { name: 'Сміття', long: 'Сміття та звалища', c: '#a78bfa', i: 'trash' },
  danger: { name: 'Небезпечно', long: 'Небезпечні місця', c: '#fb7185', i: 'alert' },
  play:   { name: 'Майданчики', long: 'Майданчики та лавки', c: '#f472b6', i: 'swing' },
  other:  { name: 'Інше', long: 'Інше', c: '#94a3b8', i: 'more' },
};
const PR_ST = {
  review: { t: 'На перевірці', c: '#dbe4ef' },
  new:    { t: 'Нове', c: '#7dd3fc' },
  sent:   { t: 'Передано', c: '#ffc65c' },
  work:   { t: 'В роботі', c: '#c4b5fd' },
  done:   { t: 'Вирішено', c: '#6ef2b4' },
  rej:    { t: 'Відхилено', c: '#ff9aa2' },
};
// Рядок історії на картці
const PR_STEP = { review: 'Надіслано мешканцем', new: 'Перевірено та опубліковано', sent: 'Передано', work: 'В роботі', done: 'Вирішено', rej: 'Відхилено' };
// Етапи по черзі (з 13.12.2026, ідея мешканця: «шоб я розумів які наступні етапи моєї заявки»): пройдені — зелені
// з часом, наступні — сірі; позеленіють, коли адміни переведуть звернення далі (prSteps)
const PR_FLOW = ['review', 'new', 'sent', 'work', 'done'];
const PR_MONTHS = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];

const PR = {
  items: null, at: 0, loading: null, error: '',
  status: 'all',            // all | open | done — фільтр угорі мапи
  hidden: new Set(),        // види, вимкнені в легенді
  view: 'map',              // map | list | place | form | mine
  card: 0, cardFrom: 'map', // відкрита картка (0 — жодної) і звідки її відкрили
  cardBig: 0,               // картку з мапи розгорнули (торкнулися відео) — номер звернення; інакше вона невелика
  map: null,                // мапа: об'ємна (prMapGL) чи пласка (prMapLeaflet) — однакові дії, див. «MARK: - Мапа»
  mapBusy: false,           // бібліотека об'ємної мапи ще вантажиться
  useLeaflet: /[?&]prflat=1/.test(location.search), // пласка мапа Leaflet замість об'ємної (?prflat=1 — перевірка запасного шляху)
  markKey: '',              // які мітки вже на мапі (prSyncMarkers)
  mapTries: 0, placeTimer: 0, geoSeq: 0,
  tapTimer: 0,              // дотик до мапи чекає мить — раптом це подвійний дотик (наближення), prMapClick
  roomObs: null,            // стежить за висотою верхніх кнопок і нижньої панелі (prMapRoom)
  base: 'map',              // map | sat — що показує мапа (вибір запам'ятовуємо, з 12.12.2026)
  mine: null, mineAt: 0, mineUid: '', mineState: 'idle', supported: new Set(),
  devSup: null,             // що підтримали з цього телефону без входу (localStorage pr_sup), prDevSup
  draft: null, sending: false, done: 0,
  doneGuest: false,         // останнє надіслали без входу — у «Моїх» його не буде
  noLogin: false,           // сервер дозволяє надіслати без входу (було 08.12–13.12.2026)
  after: null,              // що зробити, щойно людина ввійде: { kind: 'new' } | { kind: 'support', id }
  mounted: false,
  sendNote: '',             // що пише кнопка, поки надсилаємо («Готуємо відео…», «Надсилаємо відео… 45%»)
  vfail: null,              // звернення надіслано, а відео — ні: { id, token, blob, err } — «Надіслати відео ще раз»
  formV: {},                // що вже намальовано в частинах форми (prRenderForm)
  saveTimer: 0,             // чернетку зберігаємо, коли людина на мить перестала писати (prDraftSave)
  photoJob: null,           // фото саме зменшуються — «Надіслати» їх дочекається
  starting: false,          // натиснули «Повідомити» — чекаємо, чи людина ввійшла
  afterPick: null,          // автор вибрав фото «після» до свого звернення: { id, photos, sending } (з 13.12.2026)
};
PR.draft = prDraftLoad() || prBlankDraft();
try { if (localStorage.getItem('pr_base') === 'sat') PR.base = 'sat'; } catch (e) {} // минулого разу дивилися супутник
function prBlankDraft() { return { lat: null, lng: null, address: '', addrState: 'idle', landmark: '', cat: '', text: '', photos: [], video: null }; }

// Чернетка нового звернення — ще й у пам'яті цієї вкладки (sessionStorage), на годину: телефон, якому забракло пам'яті на камеру,
// перезавантажує сторінку, і фото з описом зникли б. Надіслали — стираємо. Фото — окремим записом: пишемо, лише коли вони змінилися
// (photos). Не вмістилися всі (вкладці дозволено до 5 МБ) — скільки вмістилось. Відео не зберігаємо — завелике.
function prDraftSave(photos) {
  const d = PR.draft;
  if (PR.sending) return; // уже надсилається: перед цим збережено, після — стерто
  try {
    if (!d.photos.length && !d.text.trim() && !d.landmark.trim() && !d.cat) { prDraftForget(); return; }
    sessionStorage.setItem('pr_draft', JSON.stringify({ at: Date.now(), lat: d.lat, lng: d.lng, address: d.address, landmark: d.landmark, cat: d.cat, text: d.text }));
    if (!photos) return;
    sessionStorage.removeItem('pr_draft_ph');
    for (let n = d.photos.length; n > 0; n--) {
      try { sessionStorage.setItem('pr_draft_ph', JSON.stringify(d.photos.slice(0, n))); return; } catch (e) {}
    }
  } catch (e) {} // приватний режим — без запасної копії
}
function prDraftForget() {
  clearTimeout(PR.saveTimer);
  try { sessionStorage.removeItem('pr_draft'); sessionStorage.removeItem('pr_draft_ph'); } catch (e) {}
}
function prDraftLoad() {
  try {
    const o = JSON.parse(sessionStorage.getItem('pr_draft') || 'null');
    if (!o || !(Date.now() - o.at < 3600000)) { prDraftForget(); return null; }
    const d = prBlankDraft(), str = (v, n) => String(v == null ? '' : v).slice(0, n);
    if (prInBounds(o.lat, o.lng)) { d.lat = o.lat; d.lng = o.lng; d.address = str(o.address, 120); d.addrState = d.address ? 'ok' : 'idle'; }
    d.landmark = str(o.landmark, PR_LANDMARK_MAX); d.text = str(o.text, PR_TEXT_MAX); d.cat = Object.prototype.hasOwnProperty.call(PR_CATS, o.cat) ? o.cat : '';
    const ph = JSON.parse(sessionStorage.getItem('pr_draft_ph') || '[]');
    d.photos = (Array.isArray(ph) ? ph : []).filter(x => typeof x === 'string' && /^data:image\/jpeg;base64,/.test(x) && !/["'<>\s]/.test(x)).slice(0, PR_PHOTOS);
    return d;
  } catch (e) { return null; }
}

// MARK: - Дрібниці

const prEsc = (s) => escapeHTML(s == null ? '' : String(s));
function prInBounds(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= PR_BOUNDS.south && lat <= PR_BOUNDS.north && lng >= PR_BOUNDS.west && lng <= PR_BOUNDS.east;
}
// «6 грудня, 09:14» за Києвом; сьогодні/вчора — словом
function prDate(ms) {
  if (!ms) return '';
  try {
    const parts = (d) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(d).map(p => [p.type, p.value]));
    const p = parts(new Date(ms)), now = parts(new Date()), y = parts(new Date(Date.now() - 864e5));
    const same = (a) => a.year === p.year && a.month === p.month && a.day === p.day;
    const day = same(now) ? 'сьогодні' : same(y) ? 'вчора' : `${Number(p.day)} ${PR_MONTHS[Number(p.month) - 1]}${p.year !== now.year ? ' ' + p.year : ''}`;
    return `${day}, ${p.hour}:${p.minute}`;
  } catch (e) { return new Date(ms).toLocaleString('uk-UA'); }
}
function prTitle(p) {
  if (p.title) return p.title;
  const t = String(p.text || '').replace(/\s+/g, ' ').trim();
  return t.length > 70 ? t.slice(0, 68).replace(/\s+\S*$/, '').replace(/[\s.,;:!?…—–-]+$/, '') + '…' : t; // без «№3.…»
}
function prWhere(p) { return [p.address, p.landmark].filter(Boolean).join(' — '); }
const prCat = (p) => PR_CATS[p && p.cat] || PR_CATS.other;
const prPill = (s, t) => `<span class="pr-pill" style="--pc:${(PR_ST[s] || PR_ST.new).c}">${prEsc(t || (PR_ST[s] || PR_ST.new).t)}</span>`;
const prCatChip = (k, long) => { const c = PR_CATS[k] || PR_CATS.other; return `<span class="pr-cchip" style="--c:${c.c}">${prIco(c.i, 14, 2.5)}${prEsc(long ? c.long : c.name)}</span>`; };
function prFind(id) {
  id = Number(id);
  return (PR.items || []).find(p => p.id === id) || (PR.mine || []).find(p => p.id === id) || null;
}
// Своє звернення (з «Моїх звернень» того, хто зараз увійшов) — з фото «після», що чекають перевірки
function prMineItem(id) {
  id = Number(id);
  return cabUser && PR.mineUid === cabUser.uid ? (PR.mine || []).find(p => p.id === id) || null : null;
}
// Чи підтримали: акаунтом (той, хто зараз увійшов; після виходу — ні) або з цього телефону без входу
function prSupported(id) {
  id = Number(id);
  return !!(cabUser && PR.mineUid === cabUser.uid && PR.supported.has(id)) || prDevSup().has(id);
}
// «Підтримати» без входу (з 13.12.2026): ключ цього браузера — сервер рахує один голос з одного телефону
// (зберігає не ключ, а його відбиток). Без localStorage (приватний режим) — ключ до перезавантаження.
function prDevKey() {
  const ok = (k) => /^[A-Za-z0-9_-]{16,64}$/.test(k || '');
  let k = '';
  try { k = localStorage.getItem('pr_dev') || ''; } catch (e) {}
  if (ok(k)) return k;
  if (!ok(PR._dev)) {
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    PR._dev = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  }
  try { localStorage.setItem('pr_dev', PR._dev); } catch (e) {}
  return PR._dev;
}
function prDevSup() {
  if (!PR.devSup) {
    let a = [];
    try { a = JSON.parse(localStorage.getItem('pr_sup') || '[]'); } catch (e) {}
    PR.devSup = new Set((Array.isArray(a) ? a : []).map(Number).filter((n) => n > 0));
  }
  return PR.devSup;
}
function prDevSupSave() { try { localStorage.setItem('pr_sup', JSON.stringify([...prDevSup()].slice(-500))); } catch (e) {} }
function prNeedsVerify() {
  const u = cabUser;
  return !!(u && !u.emailVerified && (u.providerData || []).some(p => p && p.providerId === 'password'));
}
const PR_VERIFY = 'Підтвердьте e-mail: лист — у вашій пошті, далі «Я підтвердив» у «Моєму кабінеті»';
// Заблокований акаунт (кабінет) — звернень не приймаємо, як і оголошень
function prBlocked() {
  if (!(cabUser && cabBanned)) return false;
  showToast('🚫 Ваш акаунт заблоковано: надсилати звернення не можна', 'error');
  return true;
}
async function prPost(path, body, timeoutMs) {
  const res = await fetchWithTimeout(PR_API + path, { method: 'POST', headers: PR_JSON, body: JSON.stringify(body) }, timeoutMs || 15000);
  const j = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(j.error || `HTTP ${res.status}`); e.status = res.status; e.login = !!j.login; throw e; }
  return j;
}
// Запит від того, хто ввійшов. Сервер вірить ключу входу, а він живе до години: людина щойно підтвердила пошту (чи годинник телефону
// збився) — у ключі ще старе, і сервер відмовляє. Тоді беремо свіжий ключ і надсилаємо ще раз. idToken — першим у тілі: так його шукає сервер
async function prPostAs(u, path, body, timeoutMs) {
  const send = async (fresh) => prPost(path, Object.assign({ idToken: u ? await u.getIdToken(fresh) : '' }, body), timeoutMs);
  try { return await send(false); } catch (e) { if (!u || e.status !== 401) throw e; }
  return send(true);
}
// Акаунт видаляють (app.js, cabBye): ім'я й пошту автора сервер стирає і з його звернень. Самі звернення лишаються — на мапі вони без підпису
async function prForget() {
  try { await prPostAs(cabUser, '/forget', {}); }
  catch (e) { logSectionError('проблеми міста: видалення акаунта', e); }
}
function prErrText(e) {
  if (e && /^auth\/(network|timeout|internal)/.test(e.code || '')) return 'Немає зв\'язку із сервером — перевірте інтернет і спробуйте ще раз';
  if (e && /^auth\/(user-disabled|too-many)/.test(e.code || '')) return cabError(e);
  if (e && /^auth\//.test(e.code || '')) return 'Вхід застарів — увійдіть у «Мій кабінет» ще раз'; // Firebase пояснює англійською
  if (e && e.name === 'AbortError') return 'Зв\'язок повільний — спробуйте ще раз';
  if (e && e.message && !/^HTTP \d+$|Failed to fetch|NetworkError|Load failed/i.test(e.message)) return e.message;
  return 'Немає зв\'язку із сервером — перевірте інтернет і спробуйте ще раз';
}

// «Бонуси» за звернення (js/bonusy.js) — поки що лише в беті: у решти того файла нема, і все нижче — без нього
const prBn = () => typeof bnOn === 'function' && bnOn();

// MARK: - Відкриття розділу й кроки історії

// Мітка цього завантаження сторінки в наших кроках історії. Крок, записаний до оновлення сторінки, — чужий:
// інакше «Назад» після оновлення посеред «Нового звернення» відкривав би той старий крок замість головної
const PR_LOAD = Math.random().toString(36).slice(2, 10);

// Викликає switchAppTab, коли відкривають розділ (з плитки, з кабінету чи за посиланням)
function prOpen() {
  prMount();
  PR.card = 0; PR.cardFrom = 'map';
  if (prBn()) bnOpen();
  prShow('map');
  prLoad();
  cabWhenKnown(() => { if (cabUser) prLoadMine(); });
}
// Крок розділу, який записав app.js, — теж наш (на нього повертаємося з картки, списку, нового звернення)
function prTagBase() {
  const st = history.state;
  if (st && st.tileSection === 'problems-tab' && !st.prl) { try { history.replaceState(Object.assign({}, st, { prl: PR_LOAD }), ''); } catch (e) {} }
}

// Крок усередині розділу: окремий запис в історії, «Назад» (і системний) повертає на попередній
function prGo(view, extra) {
  prTagBase();
  const st = history.state || {};
  const d = (Number(st.d) || 0) + 1;
  try { history.pushState(Object.assign({ tileSection: 'problems-tab', pr: view, d: d, prl: PR_LOAD }, extra || {}), ''); } catch (e) {}
  prApplyState(history.state || Object.assign({ pr: view }, extra || {}));
}
// На мапу — скільки кроків треба назад (після надсилання звернення)
function prGoMap() {
  const d = Number((history.state || {}).d) || 0;
  if (d > 0) { try { history.go(-d); return; } catch (e) {} }
  PR.card = 0; prShow('map');
}
// Обробник «Назад» з app.js питає першим: крок усередині розділу — наш
function prOwnsPop(st) {
  const root = document.documentElement;
  if (!root.classList.contains('pr-open') || !root.classList.contains('section-open') || root.classList.contains('cabinet-open')) return false;
  if (!st || st.tileSection !== 'problems-tab' || st.prl !== PR_LOAD) return false; // старий крок — розділ закриє app.js
  prApplyState(st);
  return true;
}
function prApplyState(st) {
  const view = st.pr || 'map';
  if (prBn()) bnState(st);
  if (view === 'card') {
    const id = Number(st.id) || 0;
    if (id !== PR.card) PR.cardBig = 0;
    PR.card = id; PR.cardFrom = st.from || 'map'; prShow(PR.cardFrom); return;
  }
  PR.card = 0; PR.cardBig = 0;
  // Звернення вже надіслано (не дійшло лише відео) — кроку «Де проблема?» в нього нема: з «Надіслати відео ще раз» — одразу на мапу
  if (view === 'place' && PR.vfail) { prGoMap(); return; }
  prShow(view);
}
// Після «Назад» із кабінету (app.js ставить заголовок розділу) — заголовок і кнопка нашого кроку
window.addEventListener('popstate', () => {
  const root = document.documentElement;
  if (root.classList.contains('pr-open') && !root.classList.contains('cabinet-open')) prSyncBar();
});

const PR_TITLES = { map: 'Проблеми міста', list: 'Проблеми міста', place: 'Нове звернення', form: 'Нове звернення', mine: 'Мої звернення' };
function prShow(view) {
  if (!PR_TITLES[view]) view = 'map';
  const prev = PR.view;
  PR.view = view;
  const root = document.getElementById('pr-root');
  if (!root) return;
  root.dataset.view = view;
  if (view === 'map' || view === 'place') {
    prEnsureMap();
    if (PR.map) setTimeout(() => { if (PR.map) PR.map.resize(); }, 30);
  }
  if (view === 'place' && prev !== 'place') prPlaceStart();
  else if (view === 'map' && PR.map) PR.map.place(false); // після кроку «Де проблема?» мапа знову нахилена
  if (view === 'mine' && cabUser) prLoadMine();
  prRenderAll();
  const page = document.getElementById('pr-page');
  if (page && prev !== view) page.scrollTop = prev === 'bngift' && view === 'bonus' ? BN.top : 0; // з форми подарунка — туди, де були
}

function prSyncBar() {
  const root = document.documentElement;
  if (!root.classList.contains('pr-open') || root.classList.contains('cabinet-open')) return;
  const title = document.getElementById('section-bar-title');
  if (title) title.textContent = PR_TITLES[PR.view] || 'Проблеми міста';
  const right = prBarSlot();
  if (!right) return;
  let html = '';
  if (PR.view === 'map') html = `<button type="button" class="sb-pr-btn" data-pr="list">${prIco('list', 17, 2.4)}Списком</button>`;
  else if (PR.view === 'list') html = `<button type="button" class="sb-pr-btn" data-pr="tomap">${prIco('map', 17, 2.2)}Мапою</button>`;
  else if (PR.view === 'place') html = '<span class="sb-pr-step">Крок 1 з 2</span>';
  else if (PR.view === 'form') html = '<span class="sb-pr-step">Крок 2 з 2</span>';
  if (right.dataset.v !== html) { right.dataset.v = html; right.innerHTML = html; }
}
function prBarSlot() {
  let el = document.getElementById('sb-pr');
  if (el) return el;
  const bar = document.getElementById('section-bar');
  if (!bar) return null;
  el = document.createElement('span');
  el.id = 'sb-pr'; el.className = 'sb-pr';
  el.addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('[data-pr]'); if (b) prAction(b.dataset.pr, b); });
  bar.appendChild(el);
  return el;
}

// MARK: - Розмітка

function prMount() {
  if (PR.mounted) return;
  const root = document.getElementById('pr-root');
  if (!root) return;
  PR.mounted = true;
  root.innerHTML = `
    <div class="pr-mapwrap">
      <div id="pr-map" class="pr-map"></div>
      <div class="pr-top" id="pr-top"></div>
      <svg class="pr-pick" viewBox="0 0 44 56" aria-hidden="true"><path d="M22 2C11 2 3 10.4 3 21c0 13.6 19 33 19 33s19-19.4 19-33C41 10.4 33 2 22 2z" fill="#ffcc00" stroke="#fff" stroke-width="3"/><circle cx="22" cy="21" r="7" fill="#0b1d3a"/></svg>
      <span class="pr-pick-dot"></span>
      <div class="pr-bot" id="pr-bot"></div>
    </div>
    <div class="pr-page" id="pr-page" hidden></div>
    <div id="pr-sheet-box"></div>
    <input type="file" id="pr-file" accept="image/*" multiple hidden>
    <input type="file" id="pr-vfile" accept="video/*" hidden>
    <input type="file" id="pr-afile" accept="image/*" multiple hidden>`;
  // Наші кнопки й мітки перемальовуються просто під час натискання; загальний обробник кліків сайту (app.js)
  // бачив би вже «відірвану» кнопку як клік поза розділом і закривав увесь розділ — тож далі клік не йде
  root.addEventListener('click', (e) => {
    e.stopPropagation();
    const b = e.target.closest('[data-pr]');
    if (b && root.contains(b)) prAction(b.dataset.pr, b, e);
  });
  // «Надіслати» одразу після опису: курсор лишаємо в полі, поки кнопка не спрацює (prSend забере його сам). Інакше на Android поле
  // втрачало його ще до самого натискання, нижня панель ставала на своє місце — палець влучав повз, і перше «Надіслати» пропадало
  root.addEventListener('mousedown', (e) => {
    const a = document.activeElement;
    if (a && a.id === 'pr-text' && e.target.closest('.pr-dock [data-pr]')) e.preventDefault();
  });
  root.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'pr-landmark') PR.draft.landmark = t.value.slice(0, PR_LANDMARK_MAX);
    if (t.id === 'pr-text') {
      PR.draft.text = t.value.slice(0, PR_TEXT_MAX);
      const n = document.getElementById('pr-text-cnt'); if (n) n.textContent = `${PR.draft.text.length} / ${PR_TEXT_MAX}`;
    }
    clearTimeout(PR.saveTimer); PR.saveTimer = setTimeout(prDraftSave, 500);
  });
  root.addEventListener('keydown', (e) => {
    if (e.target.id === 'pr-landmark' && e.key === 'Enter') { e.preventDefault(); prAction('next'); }
  });
  const file = document.getElementById('pr-file');
  if (file) file.addEventListener('change', () => { const files = Array.from(file.files || []); file.value = ''; prAddPhotos(files); });
  const vfile = document.getElementById('pr-vfile');
  if (vfile) vfile.addEventListener('change', () => { const f = vfile.files && vfile.files[0]; vfile.value = ''; if (f) prAddVideo(f); });
  const afile = document.getElementById('pr-afile');
  if (afile) afile.addEventListener('change', () => { const files = Array.from(afile.files || []); afile.value = ''; prAfterAdd(files); });
  // Гортання фото в картці — лічильник «1 / 3»
  root.addEventListener('scroll', (e) => {
    const s = e.target;
    if (!s.classList || !s.classList.contains('pr-ph-strip')) return;
    const n = Math.round(s.scrollLeft / Math.max(1, s.clientWidth)) + 1;
    const c = s.parentElement && s.parentElement.querySelector('.cnt');
    if (c) c.textContent = `${n} / ${s.children.length}`;
  }, true);
}

function prRenderAll() {
  prRenderTop(); prRenderBot(); prRenderPage(); prRenderSheet(); prSyncMarkers(); prSyncBar();
  if (prBn()) bnSheet();
}

function prCounts() {
  const items = PR.items || [];
  const done = items.filter(p => p.status === 'done').length;
  return { all: items.length, open: items.length - done, done: done };
}
function prVisible() {
  return (PR.items || []).filter(p => !PR.hidden.has(p.cat in PR_CATS ? p.cat : 'other')
    && (PR.status === 'all' || (PR.status === 'done') === (p.status === 'done')));
}
function prChipsHtml(withMine) {
  const n = prCounts(), chip = (v, t, k) => `<button type="button" class="pr-chip${PR.status === v ? ' on' : ''}" data-pr="status" data-v="${v}">${t}${PR.items ? ` <span class="n">${k}</span>` : ''}</button>`;
  return `<div class="pr-chips">${chip('all', 'Усі', n.all)}${chip('open', 'Відкриті', n.open)}${chip('done', 'Вирішені', n.done)}`
    + (withMine ? `<button type="button" class="pr-chip mine" data-pr="mine">${prIco('user', 15, 2.4)}Мої</button>` : '') + '</div>';
}

function prRenderTop() {
  const el = document.getElementById('pr-top');
  if (!el) return;
  let html = '';
  if (PR.view === 'map') html = prChipsHtml(true) + (prBn() ? bnTopHtml(prBaseHtml()) : prBaseHtml());
  else if (PR.view === 'place') html = '<div class="pr-hint"><b>Де проблема?</b><span>Торкніться потрібного місця — мітка стане туди.</span></div>' + prBaseHtml();
  if (el.dataset.v !== html) { el.dataset.v = html; el.innerHTML = html; }
}

function prRenderBot() {
  const el = document.getElementById('pr-bot');
  if (!el) return;
  let html = '';
  el.classList.toggle('place', PR.view === 'place');
  if (PR.view === 'map') {
    const present = Object.keys(PR_CATS).filter(k => (PR.items || []).some(p => (p.cat in PR_CATS ? p.cat : 'other') === k));
    const legend = present.length ? `<div class="pr-legend">${present.map(k => `<button type="button" class="pr-lg${PR.hidden.has(k) ? ' off' : ''}" data-pr="cat" data-v="${k}" aria-pressed="${!PR.hidden.has(k)}"><i style="--c:${PR_CATS[k].c}"></i>${prEsc(PR_CATS[k].name)}</button>`).join('')}</div>` : '';
    let float = '';
    if (PR.sending) {
      float = `<div class="pr-float"><span id="pr-sendnote">${prEsc(PR.sendNote || 'Надсилаємо…')}</span></div>`;
    } else if (PR.vfail) {
      float = `<div class="pr-float">${prIco('video', 20, 2.2)}<span>Звернення №${Number(PR.vfail.id) || ''} надіслано, а відео — ні</span><button type="button" class="pr-link" data-pr="vform">Надіслати відео ще раз</button></div>`;
    } else if (PR.done) {
      float = `<div class="pr-float ok">${prIco('check', 20, 3)}<span>Звернення №${PR.done} надіслано на перевірку. Після перевірки воно з'явиться на мапі.</span>${PR.doneGuest ? '' : '<button type="button" class="pr-link" data-pr="mine">Мої звернення</button>'}</div>`;
    } else if (PR.loading && !PR.items) {
      float = '<div class="pr-float"><span>Завантаження звернень…</span></div>';
    } else if (PR.error && !PR.items) {
      float = `<div class="pr-float"><span>${prEsc(PR.error)}</span><button type="button" class="pr-link" data-pr="reload">Ще раз</button></div>`;
    } else if (PR.items && !PR.items.length) {
      float = '<div class="pr-float"><span>Поки що звернень немає. Побачили проблему — повідомте першим.</span></div>';
    }
    html = `<div class="pr-bot-in">${legend}${float}<div class="pr-tap">${prIco('tap', 16, 2.2)}<span>Або просто торкніться мапи в потрібному місці</span></div><button type="button" class="pr-cta" data-pr="new">${prIco('camera', 21, 2.3)}Повідомити про проблему${prBn() ? bnPlusHtml() : ''}</button></div>`;
  } else if (PR.view === 'place') {
    html = `<div class="pr-bot-in"><div class="pr-place" id="pr-place-panel">
      <button type="button" class="pr-locate" data-pr="locate">${prIco('locate', 18, 2.2)}Моє місце</button>${prPlaceInfoHtml()}
      <label class="pr-flabel" for="pr-landmark">Орієнтир <em>необов'язково</em></label>
      <input class="pr-input" id="pr-landmark" type="text" maxlength="${PR_LANDMARK_MAX}" autocomplete="off" enterkeyhint="next" placeholder="Напр.: біля зупинки, за школою, у дворі" value="${prEsc(PR.draft.landmark)}">
      <button type="button" class="pr-cta" data-pr="next">Далі</button></div></div>`;
  }
  if (el.dataset.v === html) return;
  // Поле «Орієнтир» не перемальовуємо, поки в ньому пишуть: панель оновлює лише адресу
  if (PR.view === 'place' && el.dataset.view === 'place' && document.getElementById('pr-place-info')) { prRenderPlaceInfo(); return; }
  el.dataset.v = html; el.dataset.view = PR.view; el.innerHTML = html;
}

function prPlaceInfoHtml() {
  const d = PR.draft, ok = prInBounds(d.lat, d.lng);
  const addr = !ok ? 'Мітка поза Вільногірськом' : d.addrState === 'loading' && !d.address ? 'Визначаємо адресу…' : d.address || 'Адресу не визначено — допишіть орієнтир';
  const sub = !ok ? 'Пересуньте мапу до місця проблеми в місті' : `Визначено за міткою · ${d.lat.toFixed(5)}, ${d.lng.toFixed(5)}`;
  return `<div id="pr-place-info"><div class="pr-flabel">Місце</div><div class="pr-place-addr">${prEsc(addr)}</div><div class="pr-place-sub${ok ? '' : ' bad'}">${prEsc(sub)}</div></div>`;
}
function prRenderPlaceInfo() {
  const el = document.getElementById('pr-place-info');
  if (!el) return;
  const html = prPlaceInfoHtml();
  if (el.outerHTML !== html) el.outerHTML = html;
}

function prRenderPage() {
  const el = document.getElementById('pr-page');
  if (!el) return;
  const bn = PR.view === 'bonus' || PR.view === 'bngift'; // «Бонуси»
  const page = bn || PR.view === 'list' || PR.view === 'form' || PR.view === 'mine';
  el.hidden = !page;
  if (PR.view === 'form' && !PR.vfail) {
    if (el.dataset.v !== 'form' || !document.getElementById('pr-text')) { el.dataset.v = 'form'; el.innerHTML = prFormHtml(); PR.formV = {}; }
    prRenderForm();
    return;
  }
  let html = '';
  if (PR.view === 'list') html = prListHtml();
  else if (PR.view === 'form') html = prVfailHtml();
  else if (PR.view === 'mine') html = prMineHtml();
  else if (bn) html = bnPageHtml();
  if (el.dataset.v === html) return;
  el.dataset.v = html;
  el.innerHTML = html;
}

// Форму, яка вже на екрані, оновлюємо частинами — лише те, що змінилося (фото, відео, вид, кнопка). Цілком не можна: на iPhone
// дотик до кнопки не забирає курсор з «Опису», тож поле мусить лишатися тим самим — інакше зникли б курсор, клавіатура й слово,
// яке саме пишуть. (До 23.12.2026 з курсором в «Описі» форма не оновлювалась зовсім: обраний вид і додане фото було не видно.)
const PR_FORM = { 'pr-f-loc': prFormLocHtml, 'pr-f-photos': prSlotsHtml, 'pr-vbox': prVideoHtml, 'pr-f-cats': prCatsHtml, 'pr-f-note': prFormNoteHtml, 'pr-f-dock': prFormDockHtml };
function prRenderForm() {
  for (const id of Object.keys(PR_FORM)) {
    const e = document.getElementById(id), html = PR_FORM[id]();
    if (e && PR.formV[id] !== html) { PR.formV[id] = html; e.innerHTML = html; }
  }
  const ta = document.getElementById('pr-text');
  if (ta) ta.readOnly = PR.sending;
}

function prItemRow(p, mine) {
  const ph = (p.photos || [])[0] || (p.video && p.video.poster) || '';
  const st = PR_ST[p.status] || PR_ST.new;
  let sub = '';
  if (mine && p.status === 'review') sub = `Надіслано ${prDate(p.created)}. Після перевірки з'явиться на мапі.`;
  else if (mine && p.status === 'rej') sub = p.reason ? `Причина: ${p.reason}` : 'Не пройшло перевірку.';
  else {
    const last = (p.history || []).slice().reverse().find(h => h.note);
    sub = [prWhere(p), last && p.status !== 'new' ? last.note : '', p.sup ? `підтримали ${p.sup}` : '',
      mine && p.afterWait && p.afterWait.length ? 'фото «після» на перевірці' : ''].filter(Boolean).join(' · ');
  }
  return `<button type="button" class="pr-item${p.status === 'done' || p.status === 'rej' ? ' dim' : ''}" data-pr="card" data-id="${p.id}" data-from="${mine ? 'mine' : 'list'}">
    <span class="th">${ph ? `<img src="${prEsc(ph)}" alt="" loading="lazy" decoding="async">` : ''}${p.video && p.video.url ? `<i>${prIco('play', 22)}</i>` : ''}</span>
    <span><span class="mt" style="display:block">${prEsc(prTitle(p))}</span><span class="pr-row">${prPill(p.status, st.t)}${prCatChip(p.cat)}</span>${sub ? `<span class="ms" style="display:block">${prEsc(sub)}</span>` : ''}</span></button>`;
}

function prListHtml() {
  const items = prVisible().slice().sort((a, b) => (b.published || b.created || 0) - (a.published || a.created || 0));
  let body;
  if (!PR.items) body = `<div class="pr-empty">${PR.error ? `${prEsc(PR.error)}<br><button type="button" class="pr-btn" data-pr="reload">Спробувати ще раз</button>` : 'Завантаження…'}</div>`;
  else if (!items.length) body = `<div class="pr-empty">${PR.items.length ? 'За цим фільтром звернень немає.' : 'Поки що звернень немає. Побачили проблему — повідомте першим.'}</div>`;
  else body = items.map(p => prItemRow(p, false)).join('');
  return `<div class="pr-page-in">${prChipsHtml(false)}${body}</div>
    <div class="pr-dock"><div class="pr-dock-in"><button type="button" class="pr-cta" data-pr="new">${prIco('camera', 21, 2.3)}Повідомити про проблему</button></div></div>`;
}

// Форма: незмінне — тут, а частини, що міняються, поки її заповнюють, — у PR_FORM (кожна у своєму елементі)
function prFormHtml() {
  const d = PR.draft;
  return `<div class="pr-page-in">
    <div class="pr-card pr-locrow" id="pr-f-loc"></div>
    <div><div class="pr-flabel">Фото <em>до ${PR_PHOTOS}</em></div><div class="pr-slots" id="pr-f-photos"></div></div>
    <div><div class="pr-flabel">Відео <em>до 1 хвилини</em></div><div id="pr-vbox"></div><div class="pr-hint-s">Людей і номери авто краще не знімати.</div></div>
    <div><div class="pr-flabel">Що сталося?</div><div class="pr-cats" id="pr-f-cats"></div></div>
    <div><label class="pr-flabel" for="pr-text">Опис</label><div class="pr-ta-wrap"><textarea class="pr-ta" id="pr-text" maxlength="${PR_TEXT_MAX}" rows="4" placeholder="Що сталося і чим це заважає? Напр.: після дощу весь тротуар біля зупинки в калюжах">${prEsc(d.text)}</textarea><span class="pr-ta-cnt" id="pr-text-cnt">${d.text.length} / ${PR_TEXT_MAX}</span></div></div>
    <div class="pr-note" id="pr-f-note"></div>
  </div>
  <div class="pr-dock"><div class="pr-dock-in" id="pr-f-dock"></div></div>`;
}
function prFormLocHtml() {
  const d = PR.draft, where = d.address || (prInBounds(d.lat, d.lng) ? `${d.lat.toFixed(5)}, ${d.lng.toFixed(5)}` : 'Місце не обрано');
  return `${prIco('pin', 22, 2.2)}<div class="lt">${prEsc(where)}${d.landmark ? `<span>${prEsc(d.landmark)}</span>` : ''}</div><button type="button" class="pr-link" data-pr="back">Змінити</button>`;
}
function prSlotsHtml() {
  const d = PR.draft, off = PR.sending ? ' disabled' : '';
  return d.photos.map((src, i) => `<div class="pr-slot"><img src="${src}" alt="Фото ${i + 1}"><button type="button" class="rm" data-pr="rmphoto" data-i="${i}" aria-label="Прибрати фото ${i + 1}"${off}>${prIco('x', 14, 3)}</button></div>`).join('')
    + (d.photos.length < PR_PHOTOS ? `<button type="button" class="pr-slot add" data-pr="addphoto"${PR.photoJob ? ' disabled' : off}>${prIco('camera', 24, 2)}${PR.photoJob ? 'Готуємо…' : 'Додати'}</button>` : '');
}
function prCatsHtml() {
  const d = PR.draft, off = PR.sending ? ' disabled' : '';
  return Object.keys(PR_CATS).map(k => { const c = PR_CATS[k]; return `<button type="button" class="pr-cat${d.cat === k ? ' on' : ''}" style="--c:${c.c}" data-pr="pickcat" data-v="${k}" aria-pressed="${d.cat === k}"${off}>${prIco(c.i, 22, 2.2)}${prEsc(c.name)}</button>`; }).join('');
}
function prFormNoteHtml() {
  return `${prIco('shield', 20, 2.2)}<div><b>Ваше ім'я не публікуємо</b>На мапі — лише фото, місце та опис з підписом «Мешканець».${cabUser ? ' Ім\'я та пошту бачить тільки адміністратор.' : ''} Дані з фото та відео (телефон, GPS) видаляємо.</div>`;
}
function prFormDockHtml() {
  return `<button type="button" class="pr-cta go" id="pr-send" data-pr="send"${PR.sending ? ' disabled' : ''}>${PR.sending ? prEsc(PR.sendNote || 'Надсилаємо…') : `${prIco('check', 20, 3)}Надіслати на перевірку`}</button><div class="pr-under">Після перевірки звернення з'явиться на мапі</div>`;
}

// Відео у формі: «Додати відео» або картка — кадр, поступ стискання, готове чи що не так
function prVideoHtml() {
  const v = PR.draft.video;
  if (!v) return `<button type="button" class="pr-vadd" data-pr="addvideo"${PR.sending ? ' disabled' : ''}>${prIco('video', 22, 2)}Додати відео</button>`;
  let title = 'Відео', line = '';
  if (v.state === 'work') line = `<span class="pr-vline">Готуємо відео… <b class="pr-vpct">${v.pct}%</b></span><span class="pr-vbar"><i style="width:${v.pct}%"></i></span>`;
  else if (v.state === 'error') line = `<span class="pr-vline bad">${prEsc(v.err)}</span>`;
  else { title = `Відео · ${prClock(v.seconds)}`; line = `<span class="pr-vline">${v.cut ? 'Довше за хвилину — надішлемо перші 60 секунд' : 'Готове до надсилання'}</span>`; }
  return `<div class="pr-vcard${v.state === 'error' ? ' bad' : ''}"><span class="pr-vth">${v.poster ? `<img src="${v.poster}" alt="">` : ''}${v.state === 'ready' ? `<i>${prIco('play', 22)}</i>` : ''}</span>`
    + `<span class="pr-vtx"><b>${title}</b>${line}</span><button type="button" class="rm" data-pr="rmvideo" aria-label="Прибрати відео"${PR.sending ? ' disabled' : ''}>${prIco('x', 14, 3)}</button></div>`;
}
// Звернення пішло, а відео — ні (зв'язок): надіслати відео ще раз або завершити без нього
function prVfailHtml() {
  const f = PR.vfail;
  return `<div class="pr-page-in"><div class="pr-card pr-vfail">${prIco('video', 24, 2.2)}<div><b>Звернення №${Number(f.id) || ''} надіслано, а відео — ні</b>${prEsc(f.err)}</div></div></div>
  <div class="pr-dock"><div class="pr-dock-in"><button type="button" class="pr-cta go" id="pr-send" data-pr="vretry"${PR.sending ? ' disabled' : ''}>${PR.sending ? prEsc(PR.sendNote || 'Надсилаємо…') : 'Надіслати відео ще раз'}</button><button type="button" class="pr-link pr-vskip" data-pr="vskip"${PR.sending ? ' disabled' : ''}>Завершити без відео</button></div></div>`;
}

function prMineHtml() {
  let body;
  if (!cabUser) {
    body = `<div class="pr-card pr-login"><b>Мої звернення</b><p>${PR.noLogin
      ? 'Увійдіть у «Мій кабінет», щоб стежити за своїми зверненнями: що на перевірці, передано чи вже вирішено. Надіслані без входу тут не з\'являються — їх видно на мапі після перевірки.'
      : 'Увійдіть у «Мій кабінет», щоб надсилати звернення та стежити за ними: що на перевірці, передано чи вже вирішено.'}</p>
      <button type="button" class="pr-cta" data-pr="login">Увійти</button></div>`;
  } else if (!PR.mine) {
    body = `<div class="pr-empty">${PR.mineState === 'error' ? 'Не вдалося завантажити ваші звернення.<br><button type="button" class="pr-btn" data-pr="minereload">Спробувати ще раз</button>' : 'Завантаження…'}</div>`;
  } else if (!PR.mine.length) {
    body = '<div class="pr-empty">Ви ще не надсилали звернень. Побачили проблему в місті — сфотографуйте і позначте її на мапі.</div>';
  } else {
    const done = PR.mine.filter(p => p.status === 'done').length, n = PR.mine.length;
    body = `<div class="pr-head"><span>${n} ${pluralUk(n, 'звернення', 'звернення', 'звернень')}</span>${done ? `<em>${done} ${pluralUk(done, 'вирішено', 'вирішено', 'вирішено')}</em>` : ''}</div>`
      + PR.mine.map(p => prItemRow(p, true)).join('');
  }
  return `<div class="pr-page-in">${body}</div>
    <div class="pr-dock"><div class="pr-dock-in"><button type="button" class="pr-cta" data-pr="new">${prIco('camera', 21, 2.3)}Повідомити про проблему</button></div></div>`;
}

// Картка звернення — знизу поверх мапи (зі списку й «Моїх звернень» — на весь екран)
function prRenderSheet() {
  const box = document.getElementById('pr-sheet-box');
  if (!box) return;
  const p = PR.card ? prFind(PR.card) : null;
  let html = '';
  if (PR.card && !p) {
    html = `<div class="pr-sheet"><div class="pr-sheet-scroll"><div class="pr-grab"></div><div class="pr-empty">${PR.items || PR.error ? 'Звернення не знайдено — можливо, його ще не опублікували.' : 'Завантаження…'}</div></div><button type="button" class="pr-x" data-pr="close" aria-label="Закрити">${prIco('x', 16, 2.6)}</button></div>`;
  } else if (p) {
    html = prCardHtml(p);
  }
  if (box.dataset.v === html) return;
  const sc = box.querySelector('.pr-sheet-scroll'), top = sc ? sc.scrollTop : 0, same = box.dataset.id === String(PR.card);
  // Змінилась лише кількість підтримок — оновлюємо саму кнопку: відео, що грає в картці, не обривається
  const sup = same && p ? box.querySelector('[data-pr="sup"]') : null, rest = (s) => String(s || '').replace(/<button[^>]*data-pr="sup"[^]*?<\/button>/, '');
  if (sup && rest(box.dataset.v) === rest(html)) {
    const on = prSupported(p.id);
    sup.classList.toggle('on', on);
    sup.setAttribute('aria-pressed', String(on));
    sup.innerHTML = prSupInner(p, on);
    box.dataset.v = html;
    return;
  }
  box.dataset.v = html; box.dataset.id = String(PR.card);
  box.innerHTML = html;
  // Оновили ту саму картку (підтримка) — без стрибка вгору
  if (same && top) { const s2 = box.querySelector('.pr-sheet-scroll'); if (s2) s2.scrollTop = top; }
  if (p && PR.cardFrom === 'map' && PR.view === 'map') prFocusPin(p);
}

const prSupInner = (p, on) => `${prIco('thumb', 18, 2.2)}${on ? 'Ви підтримали' : 'Підтримати'} · ${Number(p.sup) || 0}`;

// Етапи звернення для картки: що вже було (з часом) і що далі (next: true — сірим, без часу).
// Пропущений етап (з «Передано» одразу «Вирішено») зникає — його ж не було. Відхилене — лише те, що було.
function prSteps(p) {
  const done = [{ s: 'review', at: p.created, note: '' }].concat((p.history || []).filter(h => h.s !== 'review' && h.s !== 'rej'));
  const at = PR_FLOW.indexOf(p.status);
  if (at < 0) return done;
  // Давнє звернення без запису в історії — нинішній етап однаково пройдений (лише без часу)
  if (at > 0 && done[done.length - 1].s !== p.status) done.push({ s: p.status, at: 0, note: '' });
  return done.concat(PR_FLOW.slice(at + 1).map(s => ({ s, next: true })));
}

// Без «Назви на мапі» заголовок — початок опису (до 70 знаків), тож довгий опис показуємо ще й повністю під ним.
// З мапи картка невелика (з 13.12.2026: «очень большое окно. уменьши») — мініатюра, поруч назва й адреса, одразу
// кнопки, нижче опис та історія; торкнулися мініатюри — фото на весь екран, відео — картка розгортається (cardBig).
// Зі списку й «Моїх» — велика, як сторінка.
function prCardHtml(p) {
  const photos = p.photos || [], v = p.video;
  const pub = p.status in { new: 1, sent: 1, work: 1, done: 1 };
  const on = prSupported(p.id);
  // Етапи: між пройденими — зелена лінія (lk), останній пройдений, поки є що далі, — пульсує (cur), наступні — сірі
  const steps = prSteps(p), last = steps.filter(h => !h.next).length - 1;
  const tl = steps.map((h, i) => {
    const nx = steps[i + 1], cls = h.next ? ' next' : (nx && !nx.next ? ' lk' : '') + (i === last && nx ? ' cur' : '');
    return `<div class="pr-tl-i${cls}"><span class="pr-tl-dot"></span><div><div class="pr-tl-t">${prEsc(PR_STEP[h.s] || '')}${h.note ? `<small>${prEsc(h.note)}</small>` : ''}</div>${h.next ? '' : `<div class="pr-tl-d">${prEsc(prDate(h.at))}</div>`}</div></div>`;
  }).join('');
  let state = '';
  if (p.status === 'review') state = '<div class="pr-state"><b>На перевірці</b>Звернення бачите лише ви. Після перевірки воно з\'явиться на мапі.</div>';
  else if (p.status === 'rej') state = `<div class="pr-state bad"><b>Відхилено</b>${prEsc(p.reason || 'Не пройшло перевірку.')}</div>`;
  const btns = pub ? `<div class="pr-btns"><button type="button" class="pr-btn fill sup${on ? ' on' : ''}" data-pr="sup" data-id="${p.id}" aria-pressed="${on}">${prSupInner(p, on)}</button><button type="button" class="pr-btn" data-pr="share" data-id="${p.id}">${prIco('share', 18, 2.2)}Поділитися</button></div>` : '';
  const where = prWhere(p);
  const addr = where ? `<div class="pr-addr">${prIco('pin', 16, 2.4)}<span>${prEsc(where)}</span></div>` : '';
  const txt = p.text && prTitle(p) !== String(p.text).replace(/\s+/g, ' ').trim() ? `<p class="pr-txt">${prEsc(p.text)}</p>` : '';
  const meta = `<div class="pr-meta"><span class="pr-ava">${prIco('user', 15, 2.2)}</span>Мешканець · ${prEsc(prDate(p.created))}</div>`;
  // На перевірці (бачить лише автор у «Моїх») — теж: що буде далі
  const histHtml = pub || p.status === 'review' ? `<div class="pr-sec">Історія</div><div>${tl}</div>` : '';
  const close = `<button type="button" class="pr-x" data-pr="close" aria-label="Закрити">${prIco('x', 16, 2.6)}</button>`;
  const mineAfter = prAfterHtml(p);
  const hasV = !!(v && (v.url || v.poster));
  if (PR.cardFrom === 'map' && PR.cardBig !== p.id) {
    const ba = prBaHtml(p, false);
    const head = `<div class="pr-row">${prCatChip(p.cat)}${prPill(p.status)}</div><h3 class="pr-h1">${prEsc(prTitle(p))}</h3>${addr}`;
    let top;
    if (ba) top = `<div class="pr-peek-i wide">${head}</div>${ba}`; // «До → Після» — на всю ширину, під назвою
    else {
      const n = photos.length + (hasV ? 1 : 0), src = (hasV && v.poster) || photos[0] || '';
      const thumb = n ? `<button type="button" class="pr-thumb${hasV ? ' v' : ''}" ${hasV ? `data-pr="big" aria-label="${v.url ? 'Відео' : 'Кадр з відео'}"` : 'data-pr="photo" data-i="0" aria-label="Фото 1"'}>${src ? `<img src="${prEsc(src)}" alt="" decoding="async">` : ''}${hasV && v.url ? `<span class="pl">${prIco('play', 18, 2.4)}</span>` : ''}${n > 1 ? `<span class="n">${prIco('image', 12, 2.4)}${n}</span>` : ''}</button>` : '';
      top = `<div class="pr-peek">${thumb}<div class="pr-peek-i">${head}</div></div>`;
    }
    return `<div class="pr-sheet peek" role="dialog" aria-label="${prEsc(prTitle(p))}"><div class="pr-sheet-scroll"><div class="pr-grab"></div>
    ${top}
    ${state}${btns}${mineAfter}${txt}${meta}${histHtml}
  </div>${close}</div>`;
  }
  // Відео — першим (грає тут же, вантажиться лише після «▶»); ще не дійшло — лише кадр з нього
  const vid = v && v.url ? `<video src="${prEsc(v.url)}"${v.poster ? ` poster="${prEsc(v.poster)}"` : ''} controls playsinline preload="none" aria-label="Відео"></video>`
    : v && v.poster ? `<img src="${prEsc(v.poster)}" alt="Кадр з відео" decoding="async" class="still">` : '';
  // Є фото «після» — угорі «До → Після»; відео звернення — під ними
  const ba = prBaHtml(p, true);
  let ph;
  if (ba) ph = ba + (v && v.url ? `<div class="pr-ph hasv"><div class="pr-ph-strip">${vid}</div></div>` : '');
  else {
    const n = photos.length + (vid ? 1 : 0);
    ph = n ? `<div class="pr-ph${vid ? ' hasv' : ''}"><div class="pr-ph-strip">${vid}${photos.map((u, i) => `<img src="${prEsc(u)}" alt="Фото ${i + 1}" decoding="async" data-pr="photo" data-i="${i}">`).join('')}</div>${n > 1 ? `<span class="cnt">1 / ${n}</span>` : ''}</div>` : '';
  }
  return `<div class="pr-sheet${PR.cardFrom === 'map' ? '' : ' full'}" role="dialog" aria-label="${prEsc(prTitle(p))}"><div class="pr-sheet-scroll"><div class="pr-grab"></div>
    ${ph}
    <div class="pr-row">${prCatChip(p.cat, true)}${prPill(p.status)}</div>
    <h3 class="pr-h1">${prEsc(prTitle(p))}</h3>
    ${addr}${txt}${meta}
    ${state}${btns}${mineAfter}
    ${histHtml}
  </div>${close}</div>`;
}

// «До → Після» (з 13.12.2026): перше фото звернення й фото після вирішення — поруч; під ними — коли вирішено.
// «До» — переглядач фото звернення (лише відео — грати), «Після» — переглядач фото «після»
function prBaHtml(p, big) {
  const after = p.after || [];
  if (!after.length) return '';
  const photos = p.photos || [], v = p.video, hasV = !!(v && (v.url || v.poster));
  const onlyV = !photos.length && hasV;
  const tile = (src, lab, cls, act, n, play) => `<button type="button" class="pr-ba-t ${cls}" ${act} aria-label="${lab}">${src ? `<img src="${prEsc(src)}" alt="" decoding="async">` : ''}${play ? `<span class="pl">${prIco('play', 16, 2.4)}</span>` : ''}<span class="lab">${lab}</span>${n > 1 ? `<span class="n">${prIco('image', 11, 2.4)}${n}</span>` : ''}</button>`;
  const bact = photos.length ? 'data-pr="photo" data-i="0"' : onlyV ? `data-pr="${big ? 'bvid' : 'big'}"` : 'disabled';
  const done = p.status === 'done' ? (p.history || []).slice().reverse().find(h => h.s === 'done') : null;
  const cap = done ? `<div class="pr-ba-cap">${prIco('check', 15, 3)}<span>Вирішено ${prEsc(prDay(done.at))}${done.note ? ` · ${prEsc(done.note)}` : ''}</span></div>` : '';
  return `<div class="pr-ba${big ? ' big' : ''}">${tile(photos[0] || (hasV && v.poster) || '', 'До', 'b', bact, photos.length, onlyV && !!v.url)}<span class="arr">${prIco('arrow', 15, 2.8)}</span>${tile(after[0], 'Після', 'a', 'data-pr="aphoto" data-i="0"', after.length, false)}</div>${cap}`;
}
// «14 грудня» / «сьогодні» — день без часу
function prDay(ms) { return prDate(ms).replace(/, \d\d:\d\d$/, ''); }

// Автор додає фото «після» до свого звернення (з 13.12.2026): спершу їх бачать адміністратори, на мапі — після перевірки
function prAfterHtml(p) {
  const m = prMineItem(p.id);
  if (!m || !(m.status in { new: 1, sent: 1, work: 1, done: 1 })) return '';
  const wait = m.afterWait || [];
  const room = PR_PHOTOS - (m.after || []).length - wait.length;
  const pick = PR.afterPick && PR.afterPick.id === p.id && (PR.afterPick.photos.length || PR.afterPick.busy) ? PR.afterPick : null;
  const off = pick && (pick.sending || pick.busy) ? ' disabled' : '';
  let html = '';
  if (wait.length) html += `<div class="pr-aw"><span class="th">${wait.map(u => `<img src="${prEsc(u)}" alt="" decoding="async">`).join('')}</span><span><b>Фото «після» на перевірці</b>${wait.length > 1 ? 'З\'являться' : 'З\'явиться'} на мапі, щойно адміністратор перевірить.</span></div>`;
  if (pick) {
    html += `<div class="pr-slots">${pick.photos.map((src, i) => `<div class="pr-slot"><img src="${src}" alt="Фото «після» ${i + 1}"><button type="button" class="rm" data-pr="afterrm" data-i="${i}" aria-label="Прибрати фото ${i + 1}"${off}>${prIco('x', 14, 3)}</button></div>`).join('')}${pick.photos.length < room ? `<button type="button" class="pr-slot add" data-pr="afteradd"${off}>${prIco('camera', 24, 2)}${pick.busy ? 'Готуємо…' : 'Додати'}</button>` : ''}</div>
      <div class="pr-btns"><button type="button" class="pr-btn fill go" data-pr="aftersend"${off}>${pick.sending ? 'Надсилаємо…' : pick.busy ? 'Готуємо фото…' : 'Надіслати фото «після»'}</button><button type="button" class="pr-btn" data-pr="aftercancel"${off}>Скасувати</button></div>`;
  } else if (room > 0) {
    html += `<button type="button" class="pr-btn pr-afbtn" data-pr="afteradd">${prIco('camera', 18, 2.2)}Додати фото «після»</button><p class="pr-afhint">Проблему вирішили? Сфотографуйте це місце зараз — фото з'явиться поруч із першим після перевірки.</p>`;
  }
  return html ? `<div class="pr-af">${html}</div>` : '';
}
async function prAfterAdd(files) {
  const id = PR.card, m = prMineItem(id);
  if (!m || !files.length) return;
  const room = PR_PHOTOS - (m.after || []).length - (m.afterWait || []).length;
  if (!PR.afterPick || PR.afterPick.id !== id) PR.afterPick = { id: id, photos: [], sending: false, busy: false };
  const pick = PR.afterPick;
  if (pick.sending || pick.busy) return;
  pick.busy = true; prRenderSheet(); // фото саме зменшуються
  for (const f of files) {
    if (pick.photos.length >= room) { showToast(`Фото «після» — до ${PR_PHOTOS}`, 'info'); break; }
    try { pick.photos.push(await shrinkPhoto(f)); } // 1600 px, JPEG — як у новому зверненні
    catch (e) { showToast('Не вдалося прочитати фото — оберіть інше (JPG чи PNG)', 'error'); }
  }
  pick.busy = false;
  prRenderSheet();
}
async function prAfterSend() {
  const pick = PR.afterPick;
  if (!pick || pick.sending || pick.busy || !pick.photos.length) return;
  if (!cabUser) { prLoginFirst(null); return; }
  if (prBlocked()) return;
  if (prNeedsVerify()) { showToast(PR_VERIFY, 'info'); return; }
  const u = cabUser;
  pick.sending = true; prRenderSheet();
  try {
    const j = await prPostAs(u, '/after', { id: pick.id, photos: pick.photos }, 90000);
    const i = j.item && PR.mine ? PR.mine.findIndex(x => x.id === j.item.id) : -1;
    if (i >= 0) PR.mine[i] = j.item;
    if (PR.afterPick === pick) PR.afterPick = null;
    showToast(pick.photos.length > 1 ? 'Фото «після» надіслано на перевірку — на мапі вони з\'являться після перевірки'
      : 'Фото «після» надіслано на перевірку — на мапі воно з\'явиться після перевірки', 'success');
  } catch (e) {
    pick.sending = false;
    if (e.login) prLoginFirst(null);
    else showToast(prErrText(e), 'error');
    if (e.status === 409 || e.status === 403 || e.status === 404) prLoadMine(true); // звернення змінилося — свіже
  }
  prRenderAll();
}

// MARK: - Мапа
// Дві мапи з однаковими діями (PR.map): об'ємна MapLibre (prMapGL) і запасна пласка Leaflet (prMapLeaflet).
// Масштаб z — як у Leaflet. resize(), setBase('map'|'sat'), view(lat, lng, z, animate), zoom(), setZoom(z), center(),
// point(lat, lng) → {x, y} на екрані, size() → {x, y}, lead(lat, lng, x, y), place(on) — крок «Де проблема?» (мапа рівна згори),
// markers(items, card) — мітки звернень.

function prEnsureMap() {
  if (PR.map || PR.mapBusy) return;
  const el = document.getElementById('pr-map');
  if (!el) return;
  if (PR.useLeaflet || !prCanGL()) { PR.useLeaflet = true; prEnsureLeaflet(el); return; }
  PR.mapBusy = true;
  prLoadGL().then(() => {
    PR.mapBusy = false;
    if (PR.map) return;
    try { PR.map = prMapGL(el); prAfterMap(); } catch (e) { prGLFail(el, e); }
  }, (e) => { PR.mapBusy = false; prGLFail(el, e); });
}
// Об'ємна не вийшла — пласка, як до 13.12.2026
function prGLFail(el, e) {
  console.warn('[Проблеми міста] об\'ємна мапа не відкрилася — показуємо пласку:', e && e.message ? e.message : e);
  if (PR.map && PR.map.kind === 'gl') { try { PR.map.remove(); } catch (x) {} }
  PR.map = null; PR.useLeaflet = true; PR.markKey = '';
  el.innerHTML = ''; el.className = 'pr-map';
  prEnsureLeaflet(el);
}
// Чи вміє браузер WebGL (без нього MapLibre не малює) — перевіряємо до того, як вантажити бібліотеку (~300 КБ)
function prCanGL() {
  try {
    const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl');
    if (!g) return false;
    const lose = g.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext(); // перевірили — звільняємо
    return true;
  } catch (e) { return false; }
}
function prLoadGL() {
  if (window.maplibregl) return Promise.resolve();
  if (PR.glLoad) return PR.glLoad;
  PR.glLoad = new Promise((ok, no) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = PR_GL.css; css.integrity = PR_GL.cssSri; css.crossOrigin = 'anonymous';
    document.head.appendChild(css);
    const s = document.createElement('script');
    s.src = PR_GL.js; s.integrity = PR_GL.jsSri; s.crossOrigin = 'anonymous'; s.async = true;
    const t = setTimeout(() => no(new Error('бібліотека мапи не дійшла за 20 с')), 20000);
    s.onload = () => { clearTimeout(t); if (window.maplibregl) ok(); else no(new Error('немає maplibregl')); };
    s.onerror = () => { clearTimeout(t); no(new Error('бібліотека мапи не завантажилась')); };
    document.head.appendChild(s);
  });
  return PR.glLoad;
}
// Мапа щойно з'явилась (об'ємна — коли довантажилась бібліотека): мітки, крок «Де проблема?», відкрита картка
function prAfterMap() {
  if (!PR.map) return;
  PR.markKey = ''; PR._focused = 0;
  PR.map.setBase(PR.base);
  prWatchRoom();
  setTimeout(() => { if (PR.map) PR.map.resize(); }, 30);
  if (PR.view === 'place') prPlaceStart();
  prRenderAll();
  const p = PR.card && PR.view === 'map' && PR.cardFrom === 'map' ? prFind(PR.card) : null;
  if (p) prFocusPin(p);
}
function prEnsureLeaflet(el) {
  if (PR.map) return;
  if (typeof L === 'undefined') { // Leaflet ще вантажиться — почекаємо, але не вічно
    if (PR.mapTries++ < 40) { setTimeout(() => { if (!PR.map && (PR.view === 'map' || PR.view === 'place')) prEnsureLeaflet(el); }, 250); return; }
    el.innerHTML = '<div class="pr-map-err">Не вдалося завантажити мапу. Перевірте інтернет і оновіть сторінку.</div>';
    return;
  }
  PR.map = prMapLeaflet(el);
  prAfterMap();
}

// Підказки кнопок мапи — українською
const PR_GL_LOCALE = {
  'NavigationControl.ZoomIn': 'Збільшити', 'NavigationControl.ZoomOut': 'Зменшити', 'NavigationControl.ResetBearing': 'Повернути мапу на північ',
  'AttributionControl.ToggleAttribution': 'Джерела мапи', 'AttributionControl.MapFeedback': 'Виправити мапу', 'Map.Title': 'Мапа', 'Marker.Title': 'Мітка',
};
function prSatStyle() {
  return { version: 8, sources: { sat: { type: 'raster', tiles: [PR_SAT.url], tileSize: 256, maxzoom: 18, attribution: PR_SAT.attr } },
    layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#3c4637' } }, { id: 'sat', type: 'raster', source: 'sat' }] };
}
// Підписи — лише українською (у стилі — латиницею й кирилицею разом); значки без назви (безіменні «громадські будівлі»
// мало не на кожному будинку) — геть, щоб не заважали міткам
function prGLTune(m) {
  const st = m.getStyle();
  if (!st || !st.sources || !st.sources.openmaptiles) return; // супутник
  for (const l of st.layers) {
    const tf = l.layout && l.layout['text-field'];
    if (tf && JSON.stringify(tf).includes('name')) m.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:uk'], ['get', 'name']]);
    if (l['source-layer'] === 'poi') m.setFilter(l.id, l.filter ? ['all', l.filter, ['has', 'name']] : ['has', 'name']);
  }
}

// Об'ємна мапа (MapLibre). Її масштаб на 1 менший за Leaflet (плитки 512 точок), тож z - 1 туди і z + 1 назад
function prMapGL(el) {
  const gl = window.maplibregl, fine = !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches);
  const styleOf = (b) => (b === 'sat' ? prSatStyle() : PR_GL.style);
  // Об'ємна (нахилена) — лише мапа; супутник — рівний згори, як був (він: «без спутника в 3д. а со спутника 2д», 13.12.2026),
  // і крок «Де проблема?» — теж рівно й на північ, щоб жовта мітка стала точно (будинок збоку не заважав)
  let base = PR.base === 'sat' ? 'sat' : 'map', onPlace = false, isFlat = base === 'sat', marks = [], loaded = false;
  let tilt = { pitch: PR_GL.pitch, bearing: 0 }; // нахил мапи, до якого повертаємось із рівної
  let back = false; // мапа саме нахиляється назад — тоді нахил беремо збережений, а не проміжний з анімації
  const m = new gl.Map({
    // Спершу — центр міста ближче, ніж у пласкої (там 14): так будинки вже об'ємні, а нахил показує й дальші квартали
    container: el, style: styleOf(base), center: [PR_CENTER[1], PR_CENTER[0]], zoom: 14.2, minZoom: 11, maxZoom: 18,
    pitch: isFlat ? 0 : PR_GL.pitch, maxPitch: 70, maxBounds: [[33.8, 48.36], [34.24, 48.6]],
    attributionControl: false, locale: PR_GL_LOCALE,
  });
  // Підпис джерел мапи — ліворуч унизу: праворуч на кроці «Де проблема?» кнопка «Моє місце»
  m.addControl(new gl.AttributionControl({ compact: true }), 'bottom-left');
  // Повертати й нахиляти мапу (двома пальцями, правою кнопкою, клавішами) — лише коли вона об'ємна
  const turn = (on) => {
    if (on) { m.dragRotate.enable(); m.touchPitch.enable(); m.touchZoomRotate.enableRotation(); m.keyboard.enableRotation(); }
    else { m.dragRotate.disable(); m.touchPitch.disable(); m.touchZoomRotate.disableRotation(); m.keyboard.disableRotation(); }
  };
  const applyFlat = () => {
    const want = base === 'sat' || onPlace;
    if (want === isFlat) return;
    isFlat = want;
    el.classList.toggle('pr-flat', want);
    turn(!want);
    if (want) {
      if (!back) tilt = { pitch: m.getPitch(), bearing: m.getBearing() };
      back = false;
      if (m.getPitch() || m.getBearing()) m.easeTo({ pitch: 0, bearing: 0, duration: 450 });
    } else { m.easeTo({ pitch: tilt.pitch, bearing: tilt.bearing, duration: 450 }); back = true; } // після easeTo: перерваний рух уже скінчився (moveend)
  };
  el.classList.toggle('pr-flat', isFlat);
  if (isFlat) turn(false);
  // Стиль мапи не дійшов (сервер мапи недоступний чи відповів помилкою) — пласка
  const guard = setTimeout(() => { if (!loaded && PR.map === api) prGLFail(el, new Error('мапа не завантажилась за 15 с')); }, 15000);
  m.on('style.load', () => { loaded = true; clearTimeout(guard); prGLTune(m); });
  m.on('error', (ev) => { if (!loaded && PR.map === api) prGLFail(el, (ev && ev.error) || new Error('помилка мапи')); });
  // Кількох значків (офіс, спорт) у наборі стилю нема — порожній замість попереджень у консолі
  m.on('styleimagemissing', (ev) => { if (!m.hasImage(ev.id)) m.addImage(ev.id, { width: 1, height: 1, data: new Uint8Array(4) }); });
  // Кнопки масштабу — лише на комп'ютері; компас — на об'ємній: двома пальцями її можна повернути, він — назад на північ
  // (на рівній повертати нічого — ховаємо, css .pr-flat; на телефоні там лише компас — тоді й усю рамку, .pr-nav-c)
  m.addControl(new gl.NavigationControl({ showZoom: fine, showCompass: true, visualizePitch: false }), 'top-right');
  if (!fine) { const g = el.querySelector('.maplibregl-ctrl-top-right .maplibregl-ctrl-group'); if (g) g.classList.add('pr-nav-c'); }
  m.on('click', (e) => {
    const t = e.originalEvent && e.originalEvent.target;
    if (t && t.closest && t.closest('.maplibregl-marker')) return; // торкнулися мітки — її картка, не нове звернення
    // Подвійний дотик на телефоні: мапа наближається вже з другого дотику, а його «клік» приходить слідом — не мітка
    if (m.isZooming()) return;
    prMapClick({ lat: e.lngLat.lat, lng: e.lngLat.lng });
  });
  m.on('moveend', () => { back = false; prPlaceMoved(); });
  for (const ev of ['dblclick', 'dragstart', 'zoomstart', 'rotatestart', 'pitchstart']) m.on(ev, () => clearTimeout(PR.tapTimer)); // рух мапи — не мітка
  const api = {
    kind: 'gl',
    remove() { clearTimeout(guard); m.remove(); },
    resize() { m.resize(); },
    setBase(v) {
      v = v === 'sat' ? 'sat' : 'map';
      el.classList.toggle('pr-sat', v === 'sat');
      if (v !== base) { base = v; m.setStyle(styleOf(v), { diff: false }); } // мітки — не частина стилю, лишаються
      applyFlat(); // супутник — рівний, мапа — знову нахилена
    },
    view(lat, lng, z, animate) { const o = { center: [lng, lat], zoom: z - 1 }; if (animate === false) m.jumpTo(o); else m.easeTo(o); },
    zoom() { return m.getZoom() + 1; },
    setZoom(z) { m.jumpTo({ zoom: z - 1 }); },
    center() { const c = m.getCenter(); return { lat: c.lat, lng: c.lng }; },
    point(lat, lng) { const p = m.project([lng, lat]); return { x: p.x, y: p.y }; },
    size() { const c = m.getContainer(); return { x: c.clientWidth, y: c.clientHeight }; },
    // Точку мапи — на це місце екрана. Не panBy: мапа нахилена, і здалеку мітка не доїжджала — лишалась наполовину за краєм
    lead(lat, lng, x, y) { const s = api.size(); m.easeTo({ center: [lng, lat], offset: [x - s.x / 2, y - s.y / 2], duration: 350 }); },
    // «Де проблема?» — рівна; повернулися на мапу — знову як була (на супутнику — лишається рівною).
    // Підпис джерел мапи тут — лише значком «i» (розгорнутий ліз би під «Моє місце»), як після першого руху мапи
    place(on) {
      onPlace = !!on;
      applyFlat();
      const a = on && el.querySelector('.maplibregl-ctrl-attrib.maplibregl-compact-show');
      if (a) a.classList.remove('maplibregl-compact-show');
    },
    markers(items, card) {
      marks.forEach(x => x.remove());
      marks = [];
      for (const p of items) {
        const big = p.id === card, e = document.createElement('div');
        e.className = 'pr-pin-ic'; e.innerHTML = prPinHtml(p, big); e.title = prTitle(p);
        e.style.zIndex = big ? '3' : p.status === 'done' ? '1' : '2'; // відкрита — згори, вирішені — під іншими
        const open = (ev) => { ev.stopPropagation(); prOpenCard(p.id, 'map'); };
        e.addEventListener('click', open);
        e.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(ev); } });
        marks.push(new gl.Marker({ element: e, anchor: 'bottom', offset: [0, 2] }).setLngLat([p.lng, p.lat]).addTo(m));
        e.setAttribute('role', 'button'); e.setAttribute('aria-label', prTitle(p)); e.tabIndex = 0;
      }
    },
  };
  return api;
}

// Пласка мапа (Leaflet, як до 13.12.2026) — коли об'ємна не може: OpenStreetMap чи супутник Esri
function prMapLeaflet(el) {
  const map = L.map(el, { center: PR_CENTER, zoom: 14, minZoom: 12, maxZoom: 19, zoomControl: false, attributionControl: true,
    maxBounds: [[48.36, 33.8], [48.6, 34.24]], maxBoundsViscosity: 0.7 });
  const tiles = {
    map: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }),
    sat: L.tileLayer(PR_SAT.url, { maxZoom: 19, maxNativeZoom: 18, attribution: PR_SAT.attr }),
  };
  // Підпис мапи на кроці «Де проблема?» — одним рядком ліворуч (css); торкнулися — розгортається весь
  map.attributionControl.getContainer().addEventListener('click', (e) => { if (!e.target.closest('a')) el.classList.toggle('pr-attr-open'); });
  if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) L.control.zoom({ position: 'topright', zoomInTitle: 'Збільшити', zoomOutTitle: 'Зменшити' }).addTo(map);
  const layer = L.layerGroup().addTo(map);
  map.on('moveend', prPlaceMoved);
  map.on('click', (e) => prMapClick({ lat: e.latlng.lat, lng: e.latlng.lng }));
  map.on('dblclick dragstart zoomstart', () => clearTimeout(PR.tapTimer)); // наближення чи рух мапи — не мітка
  return {
    kind: 'flat',
    remove() { map.remove(); },
    resize() { map.invalidateSize(); },
    setBase(v) {
      const on = tiles[v === 'sat' ? 'sat' : 'map'], off = tiles[v === 'sat' ? 'map' : 'sat'];
      if (map.hasLayer(off)) map.removeLayer(off);
      if (!map.hasLayer(on)) on.addTo(map);
      el.classList.toggle('pr-sat', v === 'sat');
    },
    view(lat, lng, z, animate) { map.setView([lat, lng], z, animate === false ? { animate: false } : undefined); },
    zoom() { return map.getZoom(); },
    setZoom(z) { map.setZoom(z, { animate: false }); },
    center() { const c = map.getCenter(); return { lat: c.lat, lng: c.lng }; },
    point(lat, lng) { const p = map.latLngToContainerPoint([lat, lng]); return { x: p.x, y: p.y }; },
    size() { const s = map.getSize(); return { x: s.x, y: s.y }; },
    lead(lat, lng, x, y) { const p = map.latLngToContainerPoint([lat, lng]); map.panBy([p.x - x, p.y - y], { animate: true }); },
    place() {},
    markers(items, card) {
      layer.clearLayers();
      items.forEach(p => {
        const big = p.id === card;
        const icon = L.divIcon({ className: 'pr-pin-ic', iconSize: [36, 46], iconAnchor: [18, 44], html: prPinHtml(p, big) });
        L.marker([p.lat, p.lng], { icon, title: prTitle(p), keyboard: true, riseOnHover: true, zIndexOffset: big ? 1000 : p.status === 'done' ? -200 : 0 })
          .on('click', () => prOpenCard(p.id, 'map')).addTo(layer);
      });
    },
  };
}

// Дотик до мапи поза мітками (з 13.12.2026): відкрита картка — закривається, як і раніше; на мапі звернень — нове
// звернення одразу з міткою там, де торкнулися; на кроці «Де проблема?» — мітка переходить туди (тягнути мапу не треба).
// Чекаємо мить: другий дотик — це наближення, тоді мітку не ставимо. at — { lat, lng }, де торкнулися
function prMapClick(at) {
  if (PR.view === 'map' && PR.card) { history.back(); return; }
  clearTimeout(PR.tapTimer);
  const view = PR.view;
  if ((view !== 'map' && view !== 'place') || !at) return;
  PR.tapTimer = setTimeout(() => {
    if (PR.view !== view || !PR.map || (view === 'map' && PR.card)) return; // поки чекали, все змінилося
    if (view === 'place') { PR.map.view(at.lat, at.lng, Math.max(PR.map.zoom(), 17)); return; } // адресу визначить prPlaceMoved
    const lat = Math.round(at.lat * 1e6) / 1e6, lng = Math.round(at.lng * 1e6) / 1e6;
    if (!prInBounds(lat, lng) || prBusy()) return; // поза Вільногірськом звернень не приймаємо
    const d = PR.draft;
    d.lat = lat; d.lng = lng; d.address = ''; d.addrState = 'idle';
    prStartNew(); // крок «Де проблема?» стане на цю мітку (prPlaceStart) і наблизить мапу
  }, 320);
}

// «Мапа | Супутник» — праворуч під фільтрами (на кроці «Де проблема?» — під підказкою)
function prBaseHtml() {
  const b = (v, ico, t) => `<button type="button" class="pr-bm${PR.base === v ? ' on' : ''}" data-pr="base" data-v="${v}" aria-pressed="${PR.base === v}">${prIco(ico, 15, 2.3)}${t}</button>`;
  return `<div class="pr-bms" role="group" aria-label="Вигляд мапи">${b('map', 'map', 'Мапа')}${b('sat', 'sat', 'Супутник')}</div>`;
}
function prSetBase(v, save = true) {
  PR.base = v === 'sat' ? 'sat' : 'map';
  if (save) { try { if (PR.base === 'sat') localStorage.setItem('pr_base', 'sat'); else localStorage.removeItem('pr_base'); } catch (e) {} }
  if (PR.map) PR.map.setBase(PR.base);
  prRenderTop();
}

// Кнопки масштабу (на комп'ютері) — під верхніми кнопками, а підпис мапи (© OpenStreetMap, Esri) — над нижньою
// панеллю, не під нею: висоту обох панелей стежимо (вони міняються з кроком, шириною екрана, адресою)
function prWatchRoom() {
  const top = document.getElementById('pr-top'), bot = document.getElementById('pr-bot');
  if (!top || !bot || PR.roomObs || typeof ResizeObserver === 'undefined') return;
  PR.roomObs = new ResizeObserver(prMapRoom);
  PR.roomObs.observe(top);
  PR.roomObs.observe(bot);
}
function prMapRoom() {
  const wrap = document.querySelector('#pr-root .pr-mapwrap'), top = document.getElementById('pr-top'), inner = document.querySelector('#pr-bot .pr-bot-in');
  if (!wrap || !top || !wrap.offsetHeight) return; // мапу сховано (інший крок) — порахуємо, щойно з'явиться
  wrap.style.setProperty('--pr-top-h', (top.offsetTop + top.offsetHeight) + 'px');
  const w = wrap.getBoundingClientRect();
  wrap.style.setProperty('--pr-bot-h', (inner ? Math.max(0, Math.round(w.bottom - inner.getBoundingClientRect().top)) : 0) + 'px');
}

// Мітка звернення (36×46, вістря — на 2 точки вище низу): колір виду, вирішене — блідіше з ✓, відкрита — більша з кільцем
function prPinHtml(p, big) {
  const c = prCat(p), done = p.status === 'done';
  return `<div class="pr-pin${done ? ' done' : ''}${big ? ' big' : ''}" style="--c:${c.c}">${big ? '<span class="pr-ring"></span>' : ''}<div class="pr-pinb${c.dark && !done ? ' dark' : ''}">${prIco(c.i, 17, 2.4)}</div>${done ? `<span class="pr-pok">${prIco('check', 10, 4)}</span>` : ''}</div>`;
}

function prSyncMarkers() {
  if (!PR.map) return;
  const items = PR.view === 'map' ? prVisible() : [];
  const key = items.map(p => `${p.id}:${p.status}:${p.cat}:${p.lat}:${p.lng}:${p.id === PR.card ? 1 : 0}`).join('|');
  if (PR.markKey === key) return;
  PR.markKey = key;
  PR.map.markers(items, PR.card);
}

// Мітку відкритої картки — над карткою, не під нею
function prFocusPin(p) {
  if (!PR.map || PR._focused === p.id) return;
  PR._focused = p.id;
  setTimeout(() => {
    if (!PR.map || PR.card !== p.id) return;
    const size = PR.map.size(), pt = PR.map.point(p.lat, p.lng);
    const sheet = document.querySelector('#pr-sheet-box .pr-sheet');
    const top = document.getElementById('pr-top');
    const head = (top ? top.offsetTop + top.offsetHeight : 0) + 64; // збільшена мітка — під фільтрами, а не за ними
    const free = size.y - (sheet ? sheet.offsetHeight : size.y * 0.6);
    const want = Math.max(head, Math.min(free * 0.6, free - 12));
    if (pt.y < head || pt.y > free - 8 || pt.x < 30 || pt.x > size.x - 30) PR.map.lead(p.lat, p.lng, size.x / 2, want);
  }, 60);
}

function prOpenCard(id, from) {
  id = Number(id);
  if (!id) return;
  PR._focused = 0;
  if (PR.card) { // інша картка вже відкрита — замінюємо, не нагромаджуючи кроків
    try { history.replaceState(Object.assign({}, history.state, { pr: 'card', id: id, from: from || PR.cardFrom }), ''); } catch (e) {}
    prApplyState(history.state || { pr: 'card', id: id, from: from });
    return;
  }
  prGo('card', { id: id, from: from || 'map' });
}

// MARK: - Крок 1: де проблема

function prPlaceStart() {
  if (!PR.map) return;
  const d = PR.draft;
  if (prInBounds(d.lat, d.lng)) PR.map.view(d.lat, d.lng, Math.max(PR.map.zoom(), 17), false);
  else if (PR.map.zoom() < 16) PR.map.setZoom(16);
  PR.map.place(true);
  setTimeout(prPlaceMoved, 60);
}
function prPlaceMoved() {
  if (PR.view !== 'place' || !PR.map) return;
  const c = PR.map.center(), d = PR.draft;
  const lat = Math.round(c.lat * 1e6) / 1e6, lng = Math.round(c.lng * 1e6) / 1e6;
  if (lat === d.lat && lng === d.lng && d.addrState !== 'idle') return;
  d.lat = lat; d.lng = lng; d.address = ''; d.addrState = 'loading';
  prRenderPlaceInfo();
  clearTimeout(PR.placeTimer);
  PR.placeTimer = setTimeout(() => prReverse(lat, lng), 700); // адреса — коли мапу відпустили, не на кожен рух
}
async function prReverse(lat, lng) {
  const d = PR.draft;
  if (!prInBounds(lat, lng)) { d.addrState = 'out'; prRenderPlaceInfo(); return; }
  const seq = ++PR.geoSeq;
  let address = '';
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=uk`;
    const res = await fetchWithTimeout(url, {}, 8000);
    if (res.ok) address = prAddress(await res.json());
  } catch (e) {}
  if (seq !== PR.geoSeq || d.lat !== lat || d.lng !== lng) return; // мапу вже посунули
  d.address = address; d.addrState = address ? 'ok' : 'fail';
  prRenderPlaceInfo();
}
// Адреса з відповіді Nominatim: «вул. Центральна, 67»
function prAddress(j) {
  const a = (j && j.address) || {};
  let road = a.road || a.pedestrian || a.footway || a.path || a.square || a.residential || a.neighbourhood || '';
  road = String(road).trim()
    .replace(/^(.+?)\s+вулиця$/i, 'вулиця $1').replace(/^(.+?)\s+провулок$/i, 'провулок $1').replace(/^(.+?)\s+бульвар$/i, 'бульвар $1')
    .replace(/^вулиця\s+/i, 'вул. ').replace(/^провулок\s+/i, 'пров. ').replace(/^проспект\s+/i, 'просп. ').replace(/^бульвар\s+/i, 'бульв. ').replace(/^площа\s+/i, 'пл. ');
  const house = String(a.house_number || '').trim();
  let s = road ? (house ? `${road}, ${house}` : road) : '';
  if (!s && j && j.name) s = String(j.name);
  return s.slice(0, 120);
}
function prLocate(btn) {
  if (!navigator.geolocation) { showToast('Браузер не визначає місце — пересуньте мапу самі', 'info'); return; }
  if (btn) btn.disabled = true;
  navigator.geolocation.getCurrentPosition((pos) => {
    if (btn) btn.disabled = false;
    const lat = pos.coords.latitude, lng = pos.coords.longitude;
    if (!prInBounds(lat, lng)) { showToast('Ви зараз поза Вільногірськом — пересуньте мапу до місця проблеми', 'info'); return; }
    if (PR.map && PR.view === 'place') PR.map.view(lat, lng, 18);
  }, (err) => {
    if (btn) btn.disabled = false;
    showToast(err && err.code === 1 ? 'Доступ до місця заборонено — пересуньте мапу самі' : 'Не вдалося визначити місце — пересуньте мапу самі', 'info');
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
}

// MARK: - Крок 2: фото, що сталося, опис

function prAddPhotos(files) {
  if (!files.length || PR.sending) return PR.photoJob;
  const before = PR.photoJob, d = PR.draft;
  const job = (async () => {
    await before; // ще готуються попередні — по черзі
    for (const f of files) {
      if (d.photos.length >= PR_PHOTOS) { showToast(`Не більше ${PR_PHOTOS} фото`, 'info'); break; }
      try { d.photos.push(await shrinkPhoto(f)); prDraftSave(true); } // 1600 px, JPEG — спільне з техпідтримкою (app.js)
      catch (e) { showToast('Не вдалося прочитати фото — оберіть інше (JPG чи PNG)', 'error'); }
      prRenderPage();
    }
    if (PR.photoJob === job) PR.photoJob = null;
    prRenderPage();
  })();
  PR.photoJob = job;
  prRenderPage();
  return job;
}

function prCheck() {
  const d = PR.draft;
  if (!prInBounds(d.lat, d.lng)) return 'Поставте мітку на місце проблеми в місті';
  if (!d.photos.length && !d.video) return 'Додайте хоча б одне фото чи відео';
  if (d.video && d.video.state === 'error') return 'Відео не вдалося підготувати — приберіть його або оберіть інше';
  if (!d.cat) return 'Оберіть, що сталося';
  if (d.text.trim().length < PR_TEXT_MIN) return 'Опишіть проблему — хоча б кілька слів';
  return '';
}

async function prSend() {
  if (PR.sending) return;
  const ta = document.getElementById('pr-text');
  if (ta) { PR.draft.text = ta.value.slice(0, PR_TEXT_MAX); prDraftSave(); ta.blur(); } // клавіатура телефону закривається — видно, що відбувається
  if (PR.photoJob) { prSending('Готуємо фото…'); await PR.photoJob; prSending(''); prDraftSave(true); }
  const err = prCheck();
  if (err) { showToast(err, 'error'); return; }
  // Тимчасово (сервер: noLogin) — і без входу; хто ввійшов, той надсилає від себе (звернення буде в «Моїх»)
  if (!cabUser && !PR.noLogin) { prLoginFirst({ kind: 'form' }); return; }
  if (prBlocked()) return;
  if (prNeedsVerify() && !PR.noLogin) { showToast(PR_VERIFY, 'info'); return; }
  const d = PR.draft, u = cabUser, v = d.video;
  // Що надсилаємо — таким, як є зараз: поки стискається відео, людина може повернутися на крок назад і зрушити мапу
  const body = { lat: d.lat, lng: d.lng, address: d.address, landmark: d.landmark.trim(), cat: d.cat, text: d.text.trim(), photos: d.photos.slice() };
  prSending(v && v.state === 'work' ? 'Готуємо відео…' : 'Надсилаємо…');
  let j;
  try {
    // Відео ще стискається — дочекаємося (кнопка каже, що відбувається)
    if (v && v.state === 'work') await v.done;
    if (v && v.state !== 'ready') throw new Error(v.err || 'Відео не вдалося підготувати — приберіть його або оберіть інше');
    prSendNote('Надсилаємо…');
    j = await prPostAs(u, '/new', Object.assign(body, { video: v ? { seconds: v.seconds, size: v.blob.size, poster: v.poster } : null }), 90000);
  } catch (e) {
    prSending('');
    // Сервер знову просить вхід (без входу вже не можна) — до кабінету, як раніше
    if (e.login) { PR.noLogin = false; prLoginFirst({ kind: 'form' }); return; }
    showToast('⚠️ ' + prErrText(e), 'error');
    return;
  }
  PR.done = j.id || 0;
  PR.doneGuest = !u;
  if (u && j.item && PR.mine && PR.mineUid === u.uid && !PR.mine.some(x => x.id === j.item.id)) PR.mine.unshift(j.item);
  PR.mineAt = 0;
  siteStat('problems_sent', 'problems');
  prDraftForget();
  // Звернення вже є — тепер саме відео (сервер дав ключ лише для нього)
  if (v && j.upload && !(await prSendVideo(j.id, j.upload, v.blob))) return;
  if (PR.draft === d) PR.draft = prBlankDraft();
  prSendDone();
}
// Надсилаємо (note — що пише кнопка) чи вже ні ('')
function prSending(note) { PR.sending = !!note; PR.sendNote = note; prRenderAll(); }
// Поки надсилається одне, друге не починаємо (і мітку не зрушуємо): скажемо, що зайнято
function prBusy() {
  if (PR.sending) showToast('Зачекайте — ще надсилаємо попереднє звернення', 'info');
  return PR.sending;
}
// Усе надіслано — на мапу з «Звернення №… надіслано» (якщо людина ще на кроці форми чи повернулася на «Де проблема?»)
function prSendDone() {
  PR.sending = false; PR.sendNote = ''; PR.vfail = null;
  if (PR.view === 'form' || PR.view === 'place') prGoMap(); else prRenderAll();
}
// Де саме пише, що відбувається: кнопка форми й смуга на мапі (повернулися на мапу, не дочекавшись)
function prSendNote(t) {
  PR.sendNote = t;
  for (const id of ['pr-send', 'pr-sendnote']) { const e = document.getElementById(id); if (e) e.textContent = t; }
}
// Відео до щойно надісланого звернення; не вийшло й після повторів — крок «Надіслати відео ще раз»
async function prSendVideo(id, token, blob) {
  PR.sending = true; prSendNote('Надсилаємо відео… 0%');
  try {
    await prUploadVideo(id, token, blob, (n) => prSendNote(`Надсилаємо відео… ${n}%`));
    return true;
  } catch (e) {
    PR.draft = prBlankDraft();
    PR.vfail = { id, token, blob, err: prErrText(e) };
    PR.sending = false; PR.sendNote = '';
    if (PR.view === 'form') { prRenderPage(); return false; }
    showToast(`Звернення №${id} надіслано, а відео — ні: ${prErrText(e)}`, 'error');
    if (PR.view === 'place') prGoMap(); else prRenderAll(); // «Надіслати відео ще раз» — і на мапі
    return false;
  }
}
// Надсилання з поступом (XMLHttpRequest — fetch не каже, скільки вже пішло); зв'язок перервався — ще двічі
function prUploadOnce(id, token, blob, onPct) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', `${PR_API}/upload?id=${encodeURIComponent(id)}&t=${encodeURIComponent(token)}`);
    x.setRequestHeader('Content-Type', 'video/mp4');
    x.timeout = 10 * 60 * 1000;
    x.upload.onprogress = (e) => { if (e.lengthComputable && e.total) onPct(Math.min(99, Math.floor(e.loaded / e.total * 100))); };
    x.onload = () => {
      let r = {}; try { r = JSON.parse(x.responseText || '{}'); } catch (e) {}
      if (x.status >= 200 && x.status < 300 && r.ok) { resolve(r); return; }
      const e = new Error(r.error || `HTTP ${x.status}`); e.status = x.status; reject(e);
    };
    x.onerror = () => reject(new Error('Failed to fetch'));
    x.ontimeout = () => { const e = new Error('timeout'); e.name = 'AbortError'; reject(e); };
    x.send(blob);
  });
}
async function prUploadVideo(id, token, blob, onPct) {
  let last;
  for (let i = 0; i < 3; i++) {
    if (i) await new Promise(r => setTimeout(r, i === 1 ? 2000 : 6000));
    try { return await prUploadOnce(id, token, blob, onPct); }
    catch (e) { last = e; if (e.status && e.status < 500 && e.status !== 408 && e.status !== 429) break; } // відмова сервера — повтор не допоможе
  }
  throw last;
}

// MARK: - Відео: стискання на телефоні

const PR_VERR = {
  open: 'Не вдалося відкрити це відео — оберіть інше',
  codec: 'Цей браузер не вміє стискати відео — оновіть його або відкрийте сайт у Chrome чи Safari',
  big: 'Відео завелике навіть після стискання — оберіть коротше',
  fail: 'Не вдалося підготувати відео — спробуйте ще раз або оберіть інше',
};
function prVErr(code) { const e = new Error(PR_VERR[code] || PR_VERR.fail); e.prv = code; return e; }
function prClock(s) { const t = Math.max(0, Math.round(Number(s) || 0)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; }
let PR_MB = null;
function prMediabunny() {
  if (!PR_MB) PR_MB = import(PR_MB_URL).catch((e) => { PR_MB = null; throw e; });
  return PR_MB;
}

function prAddVideo(file) {
  prDropVideo();
  const v = { state: 'work', pct: 0, poster: '', seconds: 0, cut: false, blob: null, err: '', conv: null };
  PR.draft.video = v;
  prRenderPage();
  v.done = prVideoMake(file, v).then(() => { v.state = 'ready'; }, (e) => {
    v.state = 'error'; v.err = e && e.prv ? e.message : PR_VERR.fail;
    if (!(e && e.prv) && PR.draft.video === v) console.warn('video:', e); // прибрали посеред стискання — то не збій
  }).then(() => { v.conv = null; if (PR.draft.video === v) prRenderPage(); });
}
// Прибрали відео (чи обрали інше) — стискання зупиняємо
function prDropVideo() {
  const v = PR.draft.video;
  PR.draft.video = null;
  if (v && v.conv) v.conv.cancel().catch(() => {});
}
function prVideoPct(v) {
  if (PR.draft.video !== v) return;
  const b = document.querySelector('#pr-vbox .pr-vpct'), bar = document.querySelector('#pr-vbox .pr-vbar i');
  if (b) b.textContent = `${v.pct}%`;
  if (bar) bar.style.width = `${v.pct}%`;
}

// Відео → MP4 720p (H.264, звук AAC) не довше хвилини; дані про телефон, GPS і дату зйомки не переносимо
async function prVideoMake(file, v) {
  if (file.type && !/^video\//.test(file.type)) throw prVErr('open');
  let MB;
  try { MB = await prMediabunny(); } catch (e) { throw prVErr('fail'); }
  if (PR.draft.video !== v) return;
  const input = new MB.Input({ source: new MB.BlobSource(file), formats: MB.ALL_FORMATS });
  try {
    let track, total, t0;
    try {
      track = await input.getPrimaryVideoTrack();
      if (!track) throw prVErr('open');
      total = await input.computeDuration();
      t0 = Math.max(0, await track.getFirstTimestamp());
    } catch (e) { throw e && e.prv ? e : prVErr('open'); }
    const W = track.displayWidth, H = track.displayHeight;
    if (!W || !H) throw prVErr('open');
    const k = Math.min(1, 720 / Math.min(W, H), 1280 / Math.max(W, H));
    const w = Math.max(2, 2 * Math.round(W * k / 2)), h = Math.max(2, 2 * Math.round(H * k / 2));
    v.cut = total - t0 > PR_VIDEO_SEC + 0.5;
    v.seconds = Math.round(Math.min(PR_VIDEO_SEC, Math.max(0.1, total - t0)) * 10) / 10;
    // Кадр-обкладинка — одразу, поки відео стискається
    v.poster = await prVideoPoster(MB, track, w, h, t0).catch(() => prPosterViaVideo(file, w, h)).catch(() => '');
    if (PR.draft.video !== v) return;
    prRenderPage();
    const encode = await MB.canEncodeVideo('avc', { width: w, height: h, bitrate: PR_VIDEO_BITRATE }).catch(() => false);
    let fps = 0;
    try { fps = (await track.computePacketStats(60)).averagePacketRate || 0; } catch (e) {}
    const output = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new MB.BufferTarget() });
    const conv = await MB.Conversion.init({
      input, output, tracks: 'primary',
      // Не вміє стискати — переносимо як є (лише без даних про телефон і GPS); завелике — скажемо нижче
      video: encode ? Object.assign({ width: w, height: h, fit: 'fill', codec: 'avc', quality: new MB.Quality({ bitrate: PR_VIDEO_BITRATE }), forceTranscode: true }, fps > 32 ? { frameRate: 30 } : {}) : {},
      audio: { codec: 'aac' },
      trim: v.cut ? { start: t0, end: t0 + PR_VIDEO_SEC } : undefined,
      tags: () => ({ creationTime: null }),
      showWarnings: false,
    });
    if (!conv.isValid || conv.discardedTracks.some(t => t.track.type === 'video')) throw prVErr('codec');
    if (PR.draft.video !== v) return;
    v.conv = conv;
    conv.onProgress = (p) => { const n = Math.max(0, Math.min(99, Math.floor(p * 100))); if (n !== v.pct) { v.pct = n; prVideoPct(v); } };
    await conv.execute();
    const buf = output.target.buffer;
    if (!buf || buf.byteLength < 1000) throw prVErr('fail');
    if (buf.byteLength > PR_VIDEO_BYTES) throw prVErr(encode ? 'big' : 'codec');
    v.blob = new Blob([buf], { type: 'video/mp4' });
  } finally {
    try { input.dispose(); } catch (e) {}
  }
}
// Кадр з відео (трохи від початку — перший буває чорним) → JPEG
async function prVideoPoster(MB, track, w, h, t0) {
  if (!(await track.canDecode())) throw new Error('decode');
  const sink = new MB.CanvasSink(track, { width: w, height: h, fit: 'fill', poolSize: 1 });
  const wc = (await sink.getCanvas(t0 + 0.3)) || (await sink.getCanvas(t0));
  if (!wc) throw new Error('frame');
  return prJpeg(wc.canvas, w, h);
}
// Запасний шлях (браузер без WebCodecs): кадр через звичайний <video>
function prPosterViaVideo(file, w, h) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), el = document.createElement('video');
    let over = false;
    const end = (ok, x) => {
      if (over) return; over = true; clearTimeout(timer);
      el.removeAttribute('src'); try { el.load(); } catch (e) {}
      URL.revokeObjectURL(url);
      if (ok) resolve(x); else reject(x);
    };
    const timer = setTimeout(() => end(false, new Error('timeout')), 8000);
    el.muted = true; el.playsInline = true; el.preload = 'auto';
    el.onloadeddata = () => { try { el.currentTime = Math.min(0.3, (el.duration || 1) / 2); } catch (e) { end(false, e); } };
    el.onseeked = () => { try { end(true, prJpeg(el, w, h)); } catch (e) { end(false, e); } };
    el.onerror = () => end(false, new Error('video'));
    el.src = url;
  });
}
function prJpeg(src, w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d'); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); ctx.drawImage(src, 0, 0, w, h);
  const out = cv.toDataURL('image/jpeg', 0.8);
  if (!/^data:image\/jpeg;base64,/.test(out)) throw new Error('encode');
  return out;
}

// MARK: - Вхід, «Мої звернення», «Підтримати»

// Без входу не можна: «Мій кабінет» з поясненням; після входу — назад у розділ і далі (app.js: cabRunAfter)
function prLoginFirst(after) {
  PR.after = after || null;
  cabAfter = 'problems';
  openCabinet();
  try { history.pushState({ tileSection: 'cabinet', back: 'section' }, ''); } catch (e) {}
  if (KB) cabShowView('me', true); // новий кабінет: одразу екран «Вхід»
}
function prLoginNoteHtml() {
  if (PR.after && PR.after.kind === 'bonus') return '<div class="cab-note cab-after"><b>📍 Бонуси за звернення: збирати бали можна лише з входом</b><span>Увійдіть — і бали за ваші звернення нараховуватимуться самі.</span></div>';
  if (PR.noLogin) return `<div class="cab-note cab-after"><b>📍 Проблеми міста: бачити свої звернення можна лише з входом</b><span>Ваше ім'я та пошту на мапі не показуємо — лише «Мешканець».</span></div>`;
  return `<div class="cab-note cab-after"><b>📍 Проблеми міста: повідомляти можна лише з входом</b><span>Так на мапі не буде фейків і спаму. Ваше ім'я та пошту на мапі не показуємо — лише «Мешканець».</span></div>`;
}
function prAfterLogin() {
  const a = PR.after; PR.after = null;
  prLoadMine(true);
  if (prBn()) bnLoad(true);
  if (!a || !cabUser) return;
  if (prNeedsVerify()) { showToast(PR_VERIFY, 'info'); return; }
  if (a.kind === 'new' && PR.view !== 'place' && PR.view !== 'form') prGo('place');
  else if (a.kind === 'support') prSupport(a.id);
  else if (a.kind === 'form') showToast('Ви увійшли — тепер натисніть «Надіслати на перевірку»', 'success');
}

function prStartNew() {
  if (PR.starting) return; // уже натиснули й чекаємо
  PR.starting = true;
  const slow = setTimeout(() => showToast('Завантаження…', 'info'), 900); // зв'язок повільний — видно, що кнопка спрацювала
  const done = () => { PR.starting = false; clearTimeout(slow); };
  cabWhenKnown(() => { prStart().then(done, done); });
}
async function prStart() {
  // Чи можна без входу, сервер каже разом із мапою — якщо вона ще вантажиться, трохи чекаємо (не сказав — просимо увійти)
  if (!cabUser && PR.loading) await Promise.race([PR.loading, new Promise(r => setTimeout(r, 1500))]);
  const root = document.documentElement;
  if (!root.classList.contains('pr-open') || root.classList.contains('cabinet-open')) return; // поки чекали, розділ закрили
  if (!cabUser && !PR.noLogin) { prLoginFirst({ kind: 'new' }); return; }
  if (prBlocked() || prBusy()) return;
  if (prNeedsVerify() && !PR.noLogin) { showToast(PR_VERIFY, 'info'); return; }
  if (PR.view === 'place' || PR.view === 'form') return;
  PR.done = 0;
  PR.vfail = null; // нове звернення — відео до попереднього вже не надсилаємо
  prGo('place');
}

async function prLoad(force) {
  if (PR.loading) return PR.loading;
  if (!force && PR.items && Date.now() - PR.at < 60000) return;
  PR.error = '';
  PR.loading = (async () => {
    try {
      const res = await fetchWithTimeout(PR_API, {}, 12000);
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || `HTTP ${res.status}`);
      PR.items = (Array.isArray(j.items) ? j.items : []).filter(p => p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && p.id);
      PR.noLogin = j.noLogin === true;
      PR.at = Date.now();
    } catch (e) {
      PR.error = 'Не вдалося завантажити звернення';
      logSectionError('проблеми міста', e);
    } finally { PR.loading = null; }
    prRenderAll();
  })();
  prRenderAll();
  return PR.loading;
}

async function prLoadMine(force) {
  const u = cabUser;
  if (!u) { PR.mine = null; PR.mineUid = ''; PR.supported = new Set(); return; }
  if (PR.mineUid !== u.uid) { PR.mine = null; PR.supported = new Set(); PR.mineAt = 0; }
  if (PR.mineState === 'loading' || (!force && PR.mine && Date.now() - PR.mineAt < 60000)) return;
  PR.mineState = 'loading';
  try {
    const j = await prPostAs(u, '/mine', {});
    if (cabUser !== u) return;
    PR.mine = Array.isArray(j.items) ? j.items : []; PR.supported = new Set(j.supported || []);
    PR.mineUid = u.uid; PR.mineAt = Date.now(); PR.mineState = 'ready';
  } catch (e) {
    PR.mineState = 'error';
    logSectionError('проблеми міста — мої', e);
  }
  prRenderAll();
}

// Будь-хто (з 13.12.2026): хто ввійшов (і пошту підтвердив) — голос акаунта, хто ні — цього телефону.
// Сервер сам скаже, чий голос записав (acc), і зіллє голос телефону з голосом акаунта, щойно людина ввійде.
async function prSupport(id) {
  id = Number(id);
  const p = prFind(id); // і з «Моїх»: щойно опубліковане могло ще не дійти до загального списку
  if (!p || PR._supBusy) return;
  const acc = !!cabUser && !prNeedsVerify(), dev = prDevSup();
  if (acc && PR.mineUid !== cabUser.uid) { PR.supported = new Set(); PR.mineUid = cabUser.uid; PR.mine = null; }
  const on = !prSupported(id), before = Number(p.sup) || 0;
  const had = [PR.supported.has(id), dev.has(id)];
  PR._supBusy = true;
  if (on) (acc ? PR.supported : dev).add(id); else { PR.supported.delete(id); dev.delete(id); }
  p.sup = Math.max(0, before + (on ? 1 : -1));
  prRenderSheet(); prRenderPage();
  try {
    const body = { id: id, on: on, dev: prDevKey() };
    if (cabUser) body.idToken = await cabUser.getIdToken();
    const j = await prPost('/support', body);
    p.sup = Number(j.sup) || 0;
    if (on) {
      if (j.acc === true || (j.acc === undefined && acc)) { PR.supported.add(id); dev.delete(id); } // сервер без acc — ще старий, голос акаунта
      else dev.add(id);
    }
    prDevSupSave();
    if (on) showToast('Дякуємо! Ви підтримали звернення', 'success');
  } catch (e) {
    if (had[0]) PR.supported.add(id); else PR.supported.delete(id);
    if (had[1]) dev.add(id); else dev.delete(id);
    p.sup = before;
    if (e.login) prLoginFirst({ kind: 'support', id: id }); // сервер ще старий — без входу не приймає
    else showToast('⚠️ ' + prErrText(e), 'error');
  } finally { PR._supBusy = false; }
  prRenderSheet(); prRenderPage();
}

async function prShare(id) {
  const p = prFind(id);
  if (!p) return;
  const url = `https://vilnohirsk.online/?problem=${p.id}`;
  // Лише посилання (з 13.12.2026): з назвою й адресою «Копіювати» в меню телефону брало й їх — «…?problem=2 Назва — вул. …»
  try {
    if (navigator.share) { await navigator.share({ url: url }); return; }
    await navigator.clipboard.writeText(url);
    showToast('Посилання скопійовано', 'success');
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    showToast(url, 'info');
  }
}

// «Мої звернення» з кабінету: розділ одразу на цьому екрані, «Назад» — у кабінет
function prOpenMine() {
  cabGoSection('problems-tab', 'schedule');
  try { history.replaceState(Object.assign({}, history.state, { pr: 'mine', d: 0, prl: PR_LOAD }), ''); } catch (e) {}
  prShow('mine');
  prLoadMine(true);
}
// Плитка в кабінеті
function prCabTileHtml() {
  const n = PR.mine ? PR.mine.length : 0;
  const sub = n ? `${n} ${pluralUk(n, 'звернення', 'звернення', 'звернень')}` : 'Проблеми міста на мапі';
  return `<button type="button" class="th-tile th-w4" data-act="view-problems" style="--c:#FF8A4C;--rgb:255,138,76">${prIco('pin', 28, 2.2)}<span class="th-txt"><span class="th-l">Мої звернення</span><span class="th-d">${prEsc(sub)}</span></span></button>`;
}

// MARK: - Дії

function prAction(act, b, ev) {
  if (act.slice(0, 3) === 'bn-') { bnAction(act, b); return; } // «Бонуси»
  if (act === 'status') { PR.status = b.dataset.v || 'all'; prRenderAll(); return; }
  if (act === 'base') { prSetBase(b.dataset.v); return; }
  if (act === 'cat') { const k = b.dataset.v; if (PR.hidden.has(k)) PR.hidden.delete(k); else PR.hidden.add(k); prRenderAll(); return; }
  if (act === 'list') { PR.done = 0; prGo('list'); return; }
  if (act === 'tomap' || act === 'back' || act === 'close') { history.back(); return; }
  if (act === 'mine') { PR.done = 0; if (PR.view !== 'mine') prGo('mine'); return; }
  if (act === 'new') { prStartNew(); return; }
  if (act === 'reload') { prLoad(true); return; }
  if (act === 'minereload') { prLoadMine(true); return; }
  if (act === 'login') { prLoginFirst(null); return; }
  if (act === 'card') { prOpenCard(b.dataset.id, b.dataset.from || PR.view); return; }
  if (act === 'sup') { prSupport(b.dataset.id); return; }
  if (act === 'share') { prShare(b.dataset.id); return; }
  if (act === 'big') { // відео з невеликої картки — розгорнути її й одразу грати (той самий дотик — браузер дозволяє звук)
    PR.cardBig = PR.card; prRenderSheet();
    const vid = document.querySelector('#pr-sheet-box video');
    if (vid) { try { const pl = vid.play(); if (pl && pl.catch) pl.catch(() => {}); } catch (e) {} }
    return;
  }
  if (act === 'photo') {
    const p = prFind(PR.card);
    if (p && typeof openImageModal === 'function') openImageModal(p.photos || [], Number(b.dataset.i) || 0, ev);
    return;
  }
  if (act === 'aphoto') { // фото «після»
    const p = prFind(PR.card);
    if (p && typeof openImageModal === 'function') openImageModal(p.after || [], Number(b.dataset.i) || 0, ev);
    return;
  }
  if (act === 'bvid') { // «До» — лише відео: воно під «До → Після», грати
    const vid = document.querySelector('#pr-sheet-box video');
    if (vid) { try { vid.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); const pl = vid.play(); if (pl && pl.catch) pl.catch(() => {}); } catch (e) {} }
    return;
  }
  if (act === 'afteradd') { if (!(PR.afterPick && (PR.afterPick.sending || PR.afterPick.busy))) { const f = document.getElementById('pr-afile'); if (f) f.click(); } return; }
  if (act === 'afterrm') { const k = PR.afterPick; if (k && !k.sending && !k.busy) { k.photos.splice(Number(b.dataset.i) || 0, 1); prRenderSheet(); } return; }
  if (act === 'aftercancel') { if (PR.afterPick && !PR.afterPick.sending && !PR.afterPick.busy) { PR.afterPick = null; prRenderSheet(); } return; }
  if (act === 'aftersend') { prAfterSend(); return; }
  if (act === 'locate') { prLocate(b); return; }
  if (act === 'next') {
    const d = PR.draft;
    if (!prInBounds(d.lat, d.lng)) { showToast('Мітка поза Вільногірськом — пересуньте мапу до місця проблеми', 'error'); return; }
    const lm = document.getElementById('pr-landmark'); if (lm) d.landmark = lm.value.slice(0, PR_LANDMARK_MAX);
    prDraftSave();
    prGo('form');
    return;
  }
  if (PR.sending && (act === 'addphoto' || act === 'rmphoto' || act === 'addvideo' || act === 'pickcat')) return; // уже надсилається — таким, як було
  if (act === 'addphoto') { const f = document.getElementById('pr-file'); if (f) f.click(); return; }
  if (act === 'rmphoto') { PR.draft.photos.splice(Number(b.dataset.i) || 0, 1); prDraftSave(true); prRenderPage(); return; }
  if (act === 'addvideo') { const f = document.getElementById('pr-vfile'); if (f) f.click(); return; }
  if (act === 'rmvideo') { if (!PR.sending) { prDropVideo(); prRenderPage(); } return; }
  if (act === 'vform') { if (PR.vfail && PR.view !== 'form') prGo('form'); return; } // «Надіслати відео ще раз» — з мапи
  if (act === 'vretry') {
    const f = PR.vfail;
    if (!f || PR.sending) return;
    PR.sending = true; PR.sendNote = 'Надсилаємо відео… 0%'; prRenderPage();
    prSendVideo(f.id, f.token, f.blob).then((ok) => { if (ok) prSendDone(); });
    return;
  }
  if (act === 'vskip') { if (!PR.sending) prSendDone(); return; }
  if (act === 'pickcat') { PR.draft.cat = b.dataset.v; prDraftSave(); prRenderPage(); return; }
  if (act === 'send') { prSend(); return; }
}

// Посилання «Поділитися»: vilnohirsk.online/?problem=12 — розділ одразу з карткою
function prDeepLink() {
  let q; try { q = new URLSearchParams(location.search); } catch (e) { return; }
  const id = Number(q.get('problem'));
  if (!id || !document.getElementById('problems-tab')) return;
  q.delete('problem');
  try { history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q.toString() : '') + location.hash); } catch (e) {}
  openTileSection('problems-tab', 'schedule');
  prOpenCard(id, 'map');
}
document.addEventListener('DOMContentLoaded', () => setTimeout(prDeepLink, 400));
