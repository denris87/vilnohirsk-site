// «Проблеми міста» (08.12.2026, поки бета: vilnohirsk.online/?tiles=1). Мешканці позначають на мапі проблему —
// сухе дерево, калюжі, яму, темну вулицю — з фото й описом. Надіслати чи підтримати можна лише з входом
// у «Мій кабінет» (надіслати тимчасово можна й без входу — так скаже сервер полем noLogin поруч із мапою);
// на мапі — без імені й пошти, підпис «Мешканець». Спершу звернення перевіряє адміністратор
// (застосунок «Адмінка ВО»), потім воно на мапі зі станом: Нове → Передано → В роботі → Вирішено.
// Сервер — воркер «Адмінки ВО» (/public/problems), мапа — Leaflet + OpenStreetMap, адреса за міткою — Nominatim.
// Розділ відкривається плиткою, як інші (openTileSection('problems-tab', 'schedule')); кроки всередині
// (картка, список, нове звернення, «Мої звернення») — окремими кроками історії: «Назад» повертає на крок назад.

const PR_API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
  ? 'http://127.0.0.1:8799/public/problems'   // перевірка на своєму комп'ютері — тестовий сервер
  : 'https://dopysy-scheduler.dopysy-scheduler.workers.dev/public/problems';
const PR_CENTER = [48.4790, 34.0180];
// Межі міста — як на сервері: мітку деінде він не прийме
const PR_BOUNDS = { south: 48.43, north: 48.53, west: 33.93, east: 34.1 };
const PR_TEXT_MIN = 10, PR_TEXT_MAX = 500, PR_PHOTOS = 3, PR_LANDMARK_MAX = 120;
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
};
function prIco(n, s = 20, w = 2) {
  return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PR_I[n] || ''}</svg>`;
}

// Що сталося — ті самі коди, що на сервері (server/src/problems.js «Адмінки ВО»)
const PR_CATS = {
  tree:   { name: 'Дерева', long: 'Сухі й аварійні дерева', c: '#4ade80', i: 'tree' },
  water:  { name: 'Калюжі', long: 'Калюжі й підтоплення', c: '#38bdf8', i: 'drop' },
  road:   { name: 'Дороги', long: 'Ями на дорогах', c: '#fb923c', i: 'cone' },
  light:  { name: 'Освітлення', long: 'Освітлення', c: '#facc15', i: 'bulb', dark: true },
  trash:  { name: 'Сміття', long: 'Сміття й звалища', c: '#a78bfa', i: 'trash' },
  danger: { name: 'Небезпечно', long: 'Небезпечні місця', c: '#fb7185', i: 'alert' },
  play:   { name: 'Майданчики', long: 'Майданчики й лавки', c: '#f472b6', i: 'swing' },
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
const PR_STEP = { review: 'Надіслано мешканцем', new: 'Перевірено й опубліковано', sent: 'Передано', work: 'В роботі', done: 'Вирішено', rej: 'Відхилено' };
const PR_MONTHS = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];

const PR = {
  items: null, at: 0, loading: null, error: '',
  status: 'all',            // all | open | done — фільтр угорі мапи
  hidden: new Set(),        // види, вимкнені в легенді
  view: 'map',              // map | list | place | form | mine
  card: 0, cardFrom: 'map', // відкрита картка (0 — жодної) і звідки її відкрили
  map: null, layer: null, mapTries: 0, placeTimer: 0, geoSeq: 0,
  mine: null, mineAt: 0, mineUid: '', mineState: 'idle', supported: new Set(),
  draft: null, sending: false, done: 0,
  doneGuest: false,         // останнє надіслали без входу — у «Моїх» його не буде
  noLogin: false,           // сервер дозволяє надіслати без входу (тимчасово, з 08.12.2026)
  after: null,              // що зробити, щойно людина ввійде: { kind: 'new' } | { kind: 'support', id }
  mounted: false,
};
PR.draft = prBlankDraft();
function prBlankDraft() { return { lat: null, lng: null, address: '', addrState: 'idle', landmark: '', cat: '', text: '', photos: [] }; }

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
  return t.length > 70 ? t.slice(0, 68).replace(/\s+\S*$/, '') + '…' : t;
}
function prWhere(p) { return [p.address, p.landmark].filter(Boolean).join(' — '); }
const prCat = (p) => PR_CATS[p && p.cat] || PR_CATS.other;
const prPill = (s, t) => `<span class="pr-pill" style="--pc:${(PR_ST[s] || PR_ST.new).c}">${prEsc(t || (PR_ST[s] || PR_ST.new).t)}</span>`;
const prCatChip = (k, long) => { const c = PR_CATS[k] || PR_CATS.other; return `<span class="pr-cchip" style="--c:${c.c}">${prIco(c.i, 14, 2.5)}${prEsc(long ? c.long : c.name)}</span>`; };
function prFind(id) {
  id = Number(id);
  return (PR.items || []).find(p => p.id === id) || (PR.mine || []).find(p => p.id === id) || null;
}
// Чи підтримав саме той, хто зараз увійшов (після виходу — ні)
function prSupported(id) { return !!(cabUser && PR.mineUid === cabUser.uid && PR.supported.has(Number(id))); }
function prNeedsVerify() {
  const u = cabUser;
  return !!(u && !u.emailVerified && (u.providerData || []).some(p => p && p.providerId === 'password'));
}
async function prPost(path, body, timeoutMs) {
  const res = await fetchWithTimeout(PR_API + path, { method: 'POST', headers: PR_JSON, body: JSON.stringify(body) }, timeoutMs || 15000);
  const j = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(j.error || `HTTP ${res.status}`); e.status = res.status; e.login = !!j.login; throw e; }
  return j;
}
function prErrText(e) {
  if (e && e.name === 'AbortError') return 'Зв\'язок повільний — спробуйте ще раз';
  if (e && e.message && !/^HTTP \d+$|Failed to fetch|NetworkError|Load failed/i.test(e.message)) return e.message;
  return 'Немає зв\'язку із сервером — перевірте інтернет і спробуйте ще раз';
}

// MARK: - Відкриття розділу й кроки історії

// Мітка цього завантаження сторінки в наших кроках історії. Крок, записаний до оновлення сторінки, — чужий:
// інакше «Назад» після оновлення посеред «Нового звернення» відкривав би той старий крок замість головної
const PR_LOAD = Math.random().toString(36).slice(2, 10);

// Викликає switchAppTab, коли відкривають розділ (з плитки, з кабінету чи за посиланням)
function prOpen() {
  prMount();
  PR.card = 0; PR.cardFrom = 'map';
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
  if (view === 'card') { PR.card = Number(st.id) || 0; PR.cardFrom = st.from || 'map'; prShow(PR.cardFrom); return; }
  PR.card = 0;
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
    if (PR.map) setTimeout(() => { if (PR.map) PR.map.invalidateSize(); }, 30);
  }
  if (view === 'place' && prev !== 'place') prPlaceStart();
  if (view === 'mine' && cabUser) prLoadMine();
  prRenderAll();
  const page = document.getElementById('pr-page');
  if (page && prev !== view) page.scrollTop = 0;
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
    <input type="file" id="pr-file" accept="image/*" multiple hidden>`;
  // Наші кнопки й мітки перемальовуються просто під час натискання; загальний обробник кліків сайту (app.js)
  // бачив би вже «відірвану» кнопку як клік поза розділом і закривав увесь розділ — тож далі клік не йде
  root.addEventListener('click', (e) => {
    e.stopPropagation();
    const b = e.target.closest('[data-pr]');
    if (b && root.contains(b)) prAction(b.dataset.pr, b, e);
  });
  root.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'pr-landmark') PR.draft.landmark = t.value.slice(0, PR_LANDMARK_MAX);
    if (t.id === 'pr-text') {
      PR.draft.text = t.value.slice(0, PR_TEXT_MAX);
      const n = document.getElementById('pr-text-cnt'); if (n) n.textContent = `${PR.draft.text.length} / ${PR_TEXT_MAX}`;
    }
  });
  root.addEventListener('keydown', (e) => {
    if (e.target.id === 'pr-landmark' && e.key === 'Enter') { e.preventDefault(); prAction('next'); }
  });
  const file = document.getElementById('pr-file');
  if (file) file.addEventListener('change', () => { const files = Array.from(file.files || []); file.value = ''; prAddPhotos(files); });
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
  if (PR.view === 'map') html = prChipsHtml(true);
  else if (PR.view === 'place') html = '<div class="pr-hint"><b>Де проблема?</b><span>Пересуньте мапу, щоб мітка стала точно на місці.</span></div>';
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
    if (PR.done) {
      float = `<div class="pr-float ok">${prIco('check', 20, 3)}<span>Звернення №${PR.done} надіслано на перевірку. Після перевірки воно з'явиться на мапі.</span>${PR.doneGuest ? '' : '<button type="button" class="pr-link" data-pr="mine">Мої звернення</button>'}</div>`;
    } else if (PR.loading && !PR.items) {
      float = '<div class="pr-float"><span>Завантаження звернень…</span></div>';
    } else if (PR.error && !PR.items) {
      float = `<div class="pr-float"><span>${prEsc(PR.error)}</span><button type="button" class="pr-link" data-pr="reload">Ще раз</button></div>`;
    } else if (PR.items && !PR.items.length) {
      float = '<div class="pr-float"><span>Поки що звернень немає. Побачили проблему — повідомте першим.</span></div>';
    }
    html = `<div class="pr-bot-in">${legend}${float}<button type="button" class="pr-cta" data-pr="new">${prIco('camera', 21, 2.3)}Повідомити про проблему</button></div>`;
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
  const page = PR.view === 'list' || PR.view === 'form' || PR.view === 'mine';
  el.hidden = !page;
  let html = '';
  if (PR.view === 'list') html = prListHtml();
  else if (PR.view === 'form') html = prFormHtml();
  else if (PR.view === 'mine') html = prMineHtml();
  if (el.dataset.v === html) return;
  // Форма: поки людина пише опис, не перемальовуємо (інакше зникли б курсор і клавіатура);
  // самій формі фонові оновлення (свої звернення, підтримки) однаково нічого не міняють
  const ta = document.getElementById('pr-text');
  if (PR.view === 'form' && ta && document.activeElement === ta && el.querySelector('.pr-page-in')) return;
  el.dataset.v = html;
  el.innerHTML = html;
}

function prItemRow(p, mine) {
  const ph = (p.photos || [])[0];
  const st = PR_ST[p.status] || PR_ST.new;
  let sub = '';
  if (mine && p.status === 'review') sub = `Надіслано ${prDate(p.created)}. Після перевірки з'явиться на мапі.`;
  else if (mine && p.status === 'rej') sub = p.reason ? `Причина: ${p.reason}` : 'Не пройшло перевірку.';
  else {
    const last = (p.history || []).slice().reverse().find(h => h.note);
    sub = [prWhere(p), last && p.status !== 'new' ? last.note : '', p.sup ? `підтримали ${p.sup}` : ''].filter(Boolean).join(' · ');
  }
  return `<button type="button" class="pr-item${p.status === 'done' || p.status === 'rej' ? ' dim' : ''}" data-pr="card" data-id="${p.id}" data-from="${mine ? 'mine' : 'list'}">
    <span class="th">${ph ? `<img src="${prEsc(ph)}" alt="" loading="lazy" decoding="async">` : ''}</span>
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

function prFormHtml() {
  const d = PR.draft;
  const slots = d.photos.map((src, i) => `<div class="pr-slot"><img src="${src}" alt="Фото ${i + 1}"><button type="button" class="rm" data-pr="rmphoto" data-i="${i}" aria-label="Прибрати фото ${i + 1}">${prIco('x', 14, 3)}</button></div>`).join('')
    + (d.photos.length < PR_PHOTOS ? `<button type="button" class="pr-slot add" data-pr="addphoto">${prIco('camera', 24, 2)}Додати</button>` : '');
  const cats = Object.keys(PR_CATS).map(k => { const c = PR_CATS[k]; return `<button type="button" class="pr-cat${d.cat === k ? ' on' : ''}" style="--c:${c.c}" data-pr="pickcat" data-v="${k}" aria-pressed="${d.cat === k}">${prIco(c.i, 22, 2.2)}${prEsc(c.name)}</button>`; }).join('');
  const where = d.address || (prInBounds(d.lat, d.lng) ? `${d.lat.toFixed(5)}, ${d.lng.toFixed(5)}` : 'Місце не обрано');
  return `<div class="pr-page-in">
    <div class="pr-card pr-locrow">${prIco('pin', 22, 2.2)}<div class="lt">${prEsc(where)}${d.landmark ? `<span>${prEsc(d.landmark)}</span>` : ''}</div><button type="button" class="pr-link" data-pr="back">Змінити</button></div>
    <div><div class="pr-flabel">Фото <em>до ${PR_PHOTOS}</em></div><div class="pr-slots">${slots}</div><div class="pr-hint-s">Людей і номери авто краще не знімати.</div></div>
    <div><div class="pr-flabel">Що сталося?</div><div class="pr-cats">${cats}</div></div>
    <div><label class="pr-flabel" for="pr-text">Опис</label><div class="pr-ta-wrap"><textarea class="pr-ta" id="pr-text" maxlength="${PR_TEXT_MAX}" rows="4" placeholder="Що сталося й чим це заважає? Напр.: після дощу весь тротуар біля зупинки в калюжах">${prEsc(d.text)}</textarea><span class="pr-ta-cnt" id="pr-text-cnt">${d.text.length} / ${PR_TEXT_MAX}</span></div></div>
    <div class="pr-note">${prIco('shield', 20, 2.2)}<div><b>Ваше ім'я не публікуємо</b>На мапі — лише фото, місце й опис з підписом «Мешканець».${cabUser ? ' Ім\'я та пошту бачить тільки адміністратор.' : ''} Дані з фото (телефон, GPS) видаляємо.</div></div>
  </div>
  <div class="pr-dock"><div class="pr-dock-in"><button type="button" class="pr-cta go" data-pr="send"${PR.sending ? ' disabled' : ''}>${PR.sending ? 'Надсилаємо…' : `${prIco('check', 20, 3)}Надіслати на перевірку`}</button><div class="pr-under">Після перевірки звернення з'явиться на мапі</div></div></div>`;
}

function prMineHtml() {
  let body;
  if (!cabUser) {
    body = `<div class="pr-card pr-login"><b>Мої звернення</b><p>${PR.noLogin
      ? 'Увійдіть у «Мій кабінет», щоб стежити за своїми зверненнями: що на перевірці, передано чи вже вирішено. Надіслані без входу тут не з\'являються — їх видно на мапі після перевірки.'
      : 'Увійдіть у «Мій кабінет», щоб надсилати звернення й стежити за ними: що на перевірці, передано чи вже вирішено.'}</p>
      <button type="button" class="pr-cta" data-pr="login">Увійти</button></div>`;
  } else if (!PR.mine) {
    body = `<div class="pr-empty">${PR.mineState === 'error' ? 'Не вдалося завантажити ваші звернення.<br><button type="button" class="pr-btn" data-pr="minereload">Спробувати ще раз</button>' : 'Завантаження…'}</div>`;
  } else if (!PR.mine.length) {
    body = '<div class="pr-empty">Ви ще не надсилали звернень. Побачили проблему в місті — сфотографуйте й позначте її на мапі.</div>';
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
  box.dataset.v = html; box.dataset.id = String(PR.card);
  box.innerHTML = html;
  // Оновили ту саму картку (підтримка) — без стрибка вгору
  if (same && top) { const s2 = box.querySelector('.pr-sheet-scroll'); if (s2) s2.scrollTop = top; }
  if (p && PR.cardFrom === 'map' && PR.view === 'map') prFocusPin(p);
}

function prCardHtml(p) {
  const photos = p.photos || [];
  const pub = p.status in { new: 1, sent: 1, work: 1, done: 1 };
  const on = prSupported(p.id);
  const ph = photos.length ? `<div class="pr-ph"><div class="pr-ph-strip">${photos.map((u, i) => `<img src="${prEsc(u)}" alt="Фото ${i + 1}" decoding="async" data-pr="photo" data-i="${i}">`).join('')}</div>${photos.length > 1 ? `<span class="cnt">1 / ${photos.length}</span>` : ''}</div>` : '';
  const hist = (p.history || []).filter(h => h.s !== 'review' && h.s !== 'rej');
  const steps = [{ s: 'review', at: p.created, note: '' }].concat(hist);
  const tl = steps.map(h => `<div class="pr-tl-i"><span class="pr-tl-dot"></span><div><div class="pr-tl-t">${prEsc(PR_STEP[h.s] || '')}${h.note ? `<small>${prEsc(h.note)}</small>` : ''}</div><div class="pr-tl-d">${prEsc(prDate(h.at))}</div></div></div>`).join('');
  let state = '';
  if (p.status === 'review') state = '<div class="pr-state"><b>На перевірці</b>Звернення бачите лише ви. Після перевірки воно з\'явиться на мапі.</div>';
  else if (p.status === 'rej') state = `<div class="pr-state bad"><b>Відхилено</b>${prEsc(p.reason || 'Не пройшло перевірку.')}</div>`;
  const btns = pub ? `<div class="pr-btns"><button type="button" class="pr-btn fill sup${on ? ' on' : ''}" data-pr="sup" data-id="${p.id}" aria-pressed="${on}">${prIco('thumb', 18, 2.2)}${on ? 'Ви підтримали' : 'Підтримати'} · ${Number(p.sup) || 0}</button><button type="button" class="pr-btn" data-pr="share" data-id="${p.id}">${prIco('share', 18, 2.2)}Поділитися</button></div>` : '';
  return `<div class="pr-sheet${PR.cardFrom === 'map' ? '' : ' full'}" role="dialog" aria-label="${prEsc(prTitle(p))}"><div class="pr-sheet-scroll"><div class="pr-grab"></div>
    ${ph}
    <div class="pr-row">${prCatChip(p.cat, true)}${prPill(p.status)}</div>
    <h3 class="pr-h1">${prEsc(prTitle(p))}</h3>
    ${prWhere(p) ? `<div class="pr-addr">${prIco('pin', 16, 2.4)}<span>${prEsc(prWhere(p))}</span></div>` : ''}
    ${p.title && p.text ? `<p class="pr-txt">${prEsc(p.text)}</p>` : ''}
    <div class="pr-meta"><span class="pr-ava">${prIco('user', 15, 2.2)}</span>Мешканець · ${prEsc(prDate(p.created))}</div>
    ${state}${btns}
    ${pub ? `<div class="pr-sec">Історія</div><div>${tl}</div>` : ''}
  </div><button type="button" class="pr-x" data-pr="close" aria-label="Закрити">${prIco('x', 16, 2.6)}</button></div>`;
}

// MARK: - Мапа

function prEnsureMap() {
  if (PR.map) return;
  const el = document.getElementById('pr-map');
  if (!el) return;
  if (typeof L === 'undefined') { // Leaflet ще вантажиться — почекаємо, але не вічно
    if (PR.mapTries++ < 40) { setTimeout(() => { if (PR.view === 'map' || PR.view === 'place') prShow(PR.view); }, 250); return; }
    el.innerHTML = '<div class="pr-map-err">Не вдалося завантажити мапу. Перевірте інтернет і оновіть сторінку.</div>';
    return;
  }
  PR.map = L.map(el, { center: PR_CENTER, zoom: 14, minZoom: 12, maxZoom: 19, zoomControl: false, attributionControl: true,
    maxBounds: [[48.36, 33.8], [48.6, 34.24]], maxBoundsViscosity: 0.7 });
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
  }).addTo(PR.map);
  if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) L.control.zoom({ position: 'topright' }).addTo(PR.map);
  PR.layer = L.layerGroup().addTo(PR.map);
  PR.map.on('moveend', prPlaceMoved);
  // Торкнулися мапи поза міткою — картка закривається
  PR.map.on('click', () => { if (PR.view === 'map' && PR.card) history.back(); });
}

function prPinIcon(p, big) {
  const c = prCat(p), done = p.status === 'done';
  return L.divIcon({ className: 'pr-pin-ic', iconSize: [36, 46], iconAnchor: [18, 44],
    html: `<div class="pr-pin${done ? ' done' : ''}${big ? ' big' : ''}" style="--c:${c.c}">${big ? '<span class="pr-ring"></span>' : ''}<div class="pr-pinb${c.dark && !done ? ' dark' : ''}">${prIco(c.i, 17, 2.4)}</div>${done ? `<span class="pr-pok">${prIco('check', 10, 4)}</span>` : ''}</div>` });
}

function prSyncMarkers() {
  if (!PR.map || !PR.layer) return;
  const items = PR.view === 'map' ? prVisible() : [];
  const key = items.map(p => `${p.id}:${p.status}:${p.cat}:${p.lat}:${p.lng}:${p.id === PR.card ? 1 : 0}`).join('|');
  if (PR.layer._prKey === key) return;
  PR.layer._prKey = key;
  PR.layer.clearLayers();
  items.forEach(p => {
    const big = p.id === PR.card;
    const m = L.marker([p.lat, p.lng], { icon: prPinIcon(p, big), title: prTitle(p), keyboard: true, riseOnHover: true,
      zIndexOffset: big ? 1000 : p.status === 'done' ? -200 : 0 });
    m.on('click', () => prOpenCard(p.id, 'map'));
    m.addTo(PR.layer);
  });
}

// Мітку відкритої картки — над карткою, не під нею
function prFocusPin(p) {
  if (!PR.map || PR._focused === p.id) return;
  PR._focused = p.id;
  setTimeout(() => {
    if (!PR.map || PR.card !== p.id) return;
    const size = PR.map.getSize(), pt = PR.map.latLngToContainerPoint([p.lat, p.lng]);
    const sheet = document.querySelector('#pr-sheet-box .pr-sheet');
    const top = document.getElementById('pr-top');
    const head = (top ? top.offsetTop + top.offsetHeight : 0) + 64; // збільшена мітка — під фільтрами, а не за ними
    const free = size.y - (sheet ? sheet.offsetHeight : size.y * 0.6);
    const want = Math.max(head, Math.min(free * 0.6, free - 12));
    if (pt.y < head || pt.y > free - 8 || pt.x < 30 || pt.x > size.x - 30) PR.map.panBy([pt.x - size.x / 2, pt.y - want], { animate: true });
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
  if (prInBounds(d.lat, d.lng)) PR.map.setView([d.lat, d.lng], Math.max(PR.map.getZoom(), 17), { animate: false });
  else if (PR.map.getZoom() < 16) PR.map.setZoom(16, { animate: false });
  setTimeout(prPlaceMoved, 60);
}
function prPlaceMoved() {
  if (PR.view !== 'place' || !PR.map) return;
  const c = PR.map.getCenter(), d = PR.draft;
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
    if (PR.map && PR.view === 'place') PR.map.setView([lat, lng], 18);
  }, (err) => {
    if (btn) btn.disabled = false;
    showToast(err && err.code === 1 ? 'Доступ до місця заборонено — пересуньте мапу самі' : 'Не вдалося визначити місце — пересуньте мапу самі', 'info');
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
}

// MARK: - Крок 2: фото, що сталося, опис

async function prAddPhotos(files) {
  for (const f of files) {
    if (PR.draft.photos.length >= PR_PHOTOS) { showToast(`Не більше ${PR_PHOTOS} фото`, 'info'); break; }
    try { PR.draft.photos.push(await prShrink(f)); }
    catch (e) { showToast('Не вдалося прочитати фото — оберіть інше (JPG чи PNG)', 'error'); }
  }
  prRenderPage();
}
// Зменшуємо до 1600 px і перекодовуємо в JPEG: так фото швидше йде й без даних про телефон і GPS
function prShrink(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type || 'image/')) { reject(new Error('not an image')); return; }
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      try {
        const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
        let q = 0.82, out = cv.toDataURL('image/jpeg', q);
        while (out.length > 2400000 && q > 0.45) { q -= 0.1; out = cv.toDataURL('image/jpeg', q); }
        URL.revokeObjectURL(url);
        if (!/^data:image\/jpeg;base64,/.test(out)) { reject(new Error('encode')); return; }
        resolve(out);
      } catch (e) { URL.revokeObjectURL(url); reject(e); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')); };
    img.src = url;
  });
}

function prCheck() {
  const d = PR.draft;
  if (!prInBounds(d.lat, d.lng)) return 'Поставте мітку на місце проблеми в місті';
  if (!d.photos.length) return 'Додайте хоча б одне фото';
  if (!d.cat) return 'Оберіть, що сталося';
  if (d.text.trim().length < PR_TEXT_MIN) return 'Опишіть проблему — хоча б кілька слів';
  return '';
}

async function prSend() {
  if (PR.sending) return;
  const ta = document.getElementById('pr-text'); if (ta) PR.draft.text = ta.value.slice(0, PR_TEXT_MAX);
  const err = prCheck();
  if (err) { showToast(err, 'error'); return; }
  // Тимчасово (сервер: noLogin) — і без входу; хто ввійшов, той надсилає від себе (звернення буде в «Моїх»)
  if (!cabUser && !PR.noLogin) { prLoginFirst({ kind: 'form' }); return; }
  if (prNeedsVerify() && !PR.noLogin) { showToast('Підтвердьте e-mail: лист — у вашій пошті, далі «Я підтвердив» у «Моєму кабінеті»', 'info'); return; }
  const d = PR.draft, u = cabUser;
  PR.sending = true; prRenderPage();
  try {
    const j = await prPost('/new', { idToken: u ? await u.getIdToken() : '', lat: d.lat, lng: d.lng, address: d.address, landmark: d.landmark.trim(),
      cat: d.cat, text: d.text.trim(), photos: d.photos }, 90000);
    PR.done = j.id || 0;
    PR.doneGuest = !u;
    PR.draft = prBlankDraft();
    if (u && j.item && PR.mine && PR.mineUid === u.uid) PR.mine.unshift(j.item);
    PR.mineAt = 0;
    try { window.dataLayer = window.dataLayer || []; window.dataLayer.push({ event: 'problem_sent', problem_cat: d.cat }); } catch (e) {}
    PR.sending = false;
    prGoMap();
  } catch (e) {
    PR.sending = false; prRenderPage();
    // Сервер знову просить вхід (без входу вже не можна) — до кабінету, як раніше
    if (e.login) { PR.noLogin = false; prLoginFirst({ kind: 'form' }); return; }
    showToast('⚠️ ' + prErrText(e), 'error');
  }
}

// MARK: - Вхід, «Мої звернення», «Підтримати»

// Без входу не можна: «Мій кабінет» з поясненням; після входу — назад у розділ і далі (app.js: cabRunAfter)
function prLoginFirst(after) {
  PR.after = after || null;
  cabAfter = 'problems';
  openCabinet();
  try { history.pushState({ tileSection: 'cabinet', back: 'section' }, ''); } catch (e) {}
}
function prLoginNoteHtml() {
  if (PR.noLogin) return `<div class="cab-note cab-after"><b>📍 Проблеми міста: підтримати звернення й бачити свої можна лише з входом</b><span>Так підтримку не накрутять. Ваше ім'я та пошту на мапі не показуємо — лише «Мешканець».</span></div>`;
  return `<div class="cab-note cab-after"><b>📍 Проблеми міста: повідомляти й підтримувати можна лише з входом</b><span>Так на мапі не буде фейків і спаму. Ваше ім'я та пошту на мапі не показуємо — лише «Мешканець».</span></div>`;
}
function prAfterLogin() {
  const a = PR.after; PR.after = null;
  prLoadMine(true);
  if (!a || !cabUser) return;
  if (prNeedsVerify()) { showToast('Підтвердьте e-mail: лист — у вашій пошті, далі «Я підтвердив» у «Моєму кабінеті»', 'info'); return; }
  if (a.kind === 'new' && PR.view !== 'place' && PR.view !== 'form') prGo('place');
  else if (a.kind === 'support') prSupport(a.id);
  else if (a.kind === 'form') showToast('Ви увійшли — тепер натисніть «Надіслати на перевірку»', 'success');
}

function prStartNew() {
  cabWhenKnown(async () => {
    // Чи можна без входу, сервер каже разом із мапою — якщо вона ще вантажиться, чекаємо
    if (!cabUser && PR.loading) {
      await PR.loading;
      const root = document.documentElement;
      if (!root.classList.contains('pr-open') || root.classList.contains('cabinet-open')) return; // поки чекали, розділ закрили
    }
    if (!cabUser && !PR.noLogin) { prLoginFirst({ kind: 'new' }); return; }
    if (prNeedsVerify() && !PR.noLogin) { showToast('Підтвердьте e-mail: лист — у вашій пошті, далі «Я підтвердив» у «Моєму кабінеті»', 'info'); return; }
    if (PR.view === 'place' || PR.view === 'form') return;
    PR.done = 0;
    prGo('place');
  });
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
    const j = await prPost('/mine', { idToken: await u.getIdToken() });
    if (cabUser !== u) return;
    PR.mine = Array.isArray(j.items) ? j.items : []; PR.supported = new Set(j.supported || []);
    PR.mineUid = u.uid; PR.mineAt = Date.now(); PR.mineState = 'ready';
  } catch (e) {
    PR.mineState = 'error';
    logSectionError('проблеми міста — мої', e);
  }
  prRenderAll();
}

async function prSupport(id) {
  id = Number(id);
  const p = (PR.items || []).find(x => x.id === id);
  if (!p) return;
  if (!cabUser) { prLoginFirst({ kind: 'support', id: id }); return; }
  if (prNeedsVerify()) { showToast('Підтвердьте e-mail: лист — у вашій пошті, далі «Я підтвердив» у «Моєму кабінеті»', 'info'); return; }
  if (PR._supBusy) return;
  if (PR.mineUid !== cabUser.uid) { PR.supported = new Set(); PR.mineUid = cabUser.uid; PR.mine = null; }
  const on = !PR.supported.has(id), before = Number(p.sup) || 0;
  PR._supBusy = true;
  if (on) PR.supported.add(id); else PR.supported.delete(id);
  p.sup = Math.max(0, before + (on ? 1 : -1));
  prRenderSheet(); prRenderPage();
  try {
    const j = await prPost('/support', { idToken: await cabUser.getIdToken(), id: id, on: on });
    p.sup = Number(j.sup) || 0;
    if (on) showToast('Дякуємо! Ви підтримали звернення', 'success');
  } catch (e) {
    if (on) PR.supported.delete(id); else PR.supported.add(id);
    p.sup = before;
    if (e.login) prLoginFirst({ kind: 'support', id: id });
    else showToast('⚠️ ' + prErrText(e), 'error');
  } finally { PR._supBusy = false; }
  prRenderSheet(); prRenderPage();
}

async function prShare(id) {
  const p = prFind(id);
  if (!p) return;
  const url = `https://vilnohirsk.online/?problem=${p.id}`;
  const text = `${prTitle(p)}${p.address ? ' — ' + p.address : ''}`;
  try {
    if (navigator.share) { await navigator.share({ title: 'Проблеми міста — Smart Вільногірськ', text: text, url: url }); return; }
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
// Плитка в кабінеті (поки бета)
function prCabTileHtml() {
  if (!document.documentElement.classList.contains('beta-mode')) return '';
  const n = PR.mine ? PR.mine.length : 0;
  const sub = n ? `${n} ${pluralUk(n, 'звернення', 'звернення', 'звернень')}` : 'Проблеми міста на мапі';
  return `<button type="button" class="th-tile th-w4" data-act="view-problems" style="--c:#FF8A4C;--rgb:255,138,76">${prIco('pin', 28, 2.2)}<span class="th-txt"><span class="th-l">Мої звернення</span><span class="th-d">${prEsc(sub)}</span></span></button>`;
}

// MARK: - Дії

function prAction(act, b, ev) {
  if (act === 'status') { PR.status = b.dataset.v || 'all'; prRenderAll(); return; }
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
  if (act === 'photo') {
    const p = prFind(PR.card);
    if (p && typeof openImageModal === 'function') openImageModal(p.photos || [], Number(b.dataset.i) || 0, ev);
    return;
  }
  if (act === 'locate') { prLocate(b); return; }
  if (act === 'next') {
    const d = PR.draft;
    if (!prInBounds(d.lat, d.lng)) { showToast('Мітка поза Вільногірськом — пересуньте мапу до місця проблеми', 'error'); return; }
    const lm = document.getElementById('pr-landmark'); if (lm) d.landmark = lm.value.slice(0, PR_LANDMARK_MAX);
    prGo('form');
    return;
  }
  if (act === 'addphoto') { const f = document.getElementById('pr-file'); if (f) f.click(); return; }
  if (act === 'rmphoto') { PR.draft.photos.splice(Number(b.dataset.i) || 0, 1); prRenderPage(); return; }
  if (act === 'pickcat') { PR.draft.cat = b.dataset.v; prRenderPage(); return; }
  if (act === 'send') { prSend(); return; }
}

// Посилання «Поділитися»: vilnohirsk.online/?problem=12 — розділ одразу з карткою (поки бета)
function prDeepLink() {
  let q; try { q = new URLSearchParams(location.search); } catch (e) { return; }
  const id = Number(q.get('problem'));
  if (!id || !document.getElementById('problems-tab')) return;
  q.delete('problem');
  try { history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q.toString() : '') + location.hash); } catch (e) {}
  if (!document.documentElement.classList.contains('beta-mode')) return;
  openTileSection('problems-tab', 'schedule');
  prOpenCard(id, 'map');
}
document.addEventListener('DOMContentLoaded', () => setTimeout(prDeepLink, 400));
