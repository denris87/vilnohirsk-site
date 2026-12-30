// Розділ «Пам'ятаємо» — загиблі Герої громади. Поки що лише в беті (?tiles=1): решта відвідувачів цих файлів не вантажить.
// Дані: data/pamyat.json і фото в img/pamyat — їх щодня звіряє з порталом vilnohirsk-memory.site робот
// (.github/scripts/update_pamyat.py). Беремо лише відомості; життєпис читають на самому порталі — туди веде кнопка у вікні.
// Розділ підключає себе сам (назва, колір, «з початку»), тож у app.js про нього нічого немає. Плитка на головній завжди та сама — вона просто в index.html.
// «Герой» про загиблих — завжди з великої літери (про зниклих безвісти, у «ФЕНІКСі», — з малої). Вигляд — css/pamyat.css.

const PM_TAB = 'memory-tab', PM_SITE = 'https://vilnohirsk-memory.site', PM_IMG = './img/pamyat/';
const PM_MON = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];

let pmRaw = null, pmAll = [], pmNear = []; // як у файлі; з полічені роковинами за абеткою; ті самі — за найближчими роковинами
let pmDay = '', pmDown = false;            // за який день полічено; файл не відповів
let pmSort = 'abc', pmQuery = '', pmTimer = 0;

// ===== Дати: рахуємо цілими днями за Києвом =====
const pmParts = iso => iso.split('-').map(Number), pmNum = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5;
const pmDot = iso => iso.split('-').reverse().join('.');
function pmTake(x) {
  const [y, m, d] = pmParts(x.d), by = pmParts(x.b)[0], [ny, nm, nd] = pmParts(pmDay), today = pmNum(ny, nm, nd);
  let next = Math.max(ny, y + 1); // перші роковини — через рік
  if (pmNum(next, m, d) < today) next++;
  return { id: x.id, first: x.i, full: `${x.i} ${x.o || ''}`.trim(), sur: x.p, born: x.b, died: x.d, year: y, rank: x.r || '', ratio: x.k || 1.25, pic: PM_IMG + encodeURIComponent(x.f),
    left: pmNum(next, m, d) - today, day: `${d} ${PM_MON[m - 1]}`, span: `${by} — ${y}` };
}
function pmCount() {
  pmDay = getKyivDateISO();
  pmAll = pmRaw.map(pmTake).sort((a, b) => a.sur.localeCompare(b.sur, 'uk') || a.full.localeCompare(b.full, 'uk'));
  pmNear = pmAll.slice().sort((a, b) => a.left - b.left || a.sur.localeCompare(b.sur, 'uk'));
}
const pmWhen = x => (x.left === 0 ? 'сьогодні' : x.left === 1 ? 'завтра' : '');
const pmNames = n => `${n} ${pluralUk(n, 'ім’я', 'імені', 'імен')}`;
const pmLongSur = (x, n) => (x.sur.length >= n ? ' class="pm-l"' : ''); // довге прізвище — дрібнішим, щоб не рвалося
const pmPic = (x, size) => `<span class="pm-i"><img alt="" src="${x.pic}${size}.jpg" loading="lazy" decoding="async" onerror="this.style.visibility='hidden'"></span>`;

// ===== Розділ =====
function pmBuild(box) {
  box.innerHTML = `<h3 class="pm-h">Найближчі роковини</h3><div class="pm-near" id="pm-near"></div>
    <h3 class="pm-h">Усі Герої<span id="pm-n"></span></h3>
    <div class="pm-bar"><div class="pm-find">${ogIcon('search')}<input type="search" id="pm-q" placeholder="Прізвище або ім’я" aria-label="Пошук за прізвищем або ім’ям" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"><button type="button" id="pm-x" aria-label="Очистити пошук" hidden>${ogIcon('close')}</button></div>
      <div class="pm-seg"><button type="button" data-pm-sort="abc">За абеткою</button><button type="button" data-pm-sort="date">За датою</button></div></div>
    <div class="pm-grid" id="pm-grid"></div>
    <p class="pm-src">За матеріалами порталу «Пам’ятаємо»<br><a href="${PM_SITE}" target="_blank" rel="noopener">vilnohirsk-memory.site</a></p>`;
  const q = document.getElementById('pm-q'), x = document.getElementById('pm-x');
  const find = () => { pmQuery = q.value; x.hidden = !pmQuery; pmGrid(); };
  q.addEventListener('input', () => { clearTimeout(pmTimer); x.hidden = !q.value; pmTimer = setTimeout(find, 120); });
  q.addEventListener('keydown', ev => { if (ev.key === 'Enter') q.blur(); }); // сховати клавіатуру
  x.addEventListener('click', () => { clearTimeout(pmTimer); q.value = ''; find(); q.focus(); });
}
function pmNearDraw() {
  const [a, ...rest] = pmNear;
  document.getElementById('pm-near').innerHTML = `<button type="button" class="pm-one" data-pm="${a.id}" aria-haspopup="dialog">${pmPic(a, '-m')}<span><em>${a.day}${pmWhen(a) ? ' · ' + pmWhen(a) : ''}</em><b>${escapeHTML(a.full)} <u>${escapeHTML(a.sur)}</u></b><small>${pmDot(a.born)} — ${pmDot(a.died)}</small></span></button>`
    + rest.slice(0, 4).map(x => `<button type="button" class="pm-m" data-pm="${x.id}" aria-haspopup="dialog">${pmPic(x, '-m')}<em>${x.day}</em><b${pmLongSur(x, 10)}>${escapeHTML(x.first)}<br>${escapeHTML(x.sur)}</b></button>`).join('');
}
// Спершу — ті, у кого прізвище чи ім'я починається з набраного; нікого — шукаємо будь-де
function pmFound() {
  const q = foldForSearch(pmQuery).trim();
  if (!q) return pmAll;
  const names = x => [`${x.sur} ${x.full}`, `${x.first} ${x.sur}`, `${x.full} ${x.sur}`].map(foldForSearch), start = pmAll.filter(x => names(x).some(n => n.indexOf(q) === 0));
  return start.length ? start : pmAll.filter(x => names(x).some(n => n.indexOf(q) >= 0));
}
const pmCard = x => `<button type="button" class="pm-c" data-pm="${x.id}" aria-haspopup="dialog">${pmPic(x, '')}<b><u${pmLongSur(x, 12)}>${escapeHTML(x.sur)}</u>${escapeHTML(x.full)}</b><small>${x.span}</small></button>`;
function pmGrid() {
  const list = pmFound(), box = document.getElementById('pm-grid');
  document.getElementById('pm-n').textContent = pmNames(list.length);
  document.querySelectorAll('[data-pm-sort]').forEach(b => { const on = b.dataset.pmSort === pmSort; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  if (!list.length) { box.innerHTML = nxEmpty('search', 'Нікого не знайдено'); return; }
  if (pmSort === 'abc') { box.innerHTML = list.map(pmCard).join(''); return; }
  const sorted = list.slice().sort((a, b) => (a.died < b.died ? 1 : a.died > b.died ? -1 : a.sur.localeCompare(b.sur, 'uk'))); // новіші — вище
  box.innerHTML = sorted.map((x, i) => (i && sorted[i - 1].year === x.year ? '' : `<div class="pm-yr"><b>${x.year}</b><span>${pmNames(sorted.filter(z => z.year === x.year).length)}</span></div>`) + pmCard(x)).join('');
}
function pmDraw() {
  const box = document.getElementById(PM_TAB);
  if (!box) return;
  if (!pmRaw) { if (pmDown) showSectionFailure(PM_TAB, 'pmLoad', ''); return; }
  if (!document.getElementById('pm-grid')) pmBuild(box);
  pmNearDraw(); pmGrid();
}

// ===== Вікно Героя — те саме, що й на порталі: фото, ім'я, дати, «Віддав життя за Україну», звання чи посада. Нічого понад це =====
OG_COLORS.hero = '255,214,102';
OG_VIEWS.hero = x => {
  // Вікно ще не намальоване — розміри дістане одразу після цього: --pk — пропорції фото (рамка без смуг, текст не стрибає), --pn — довжина імені
  Promise.resolve().then(() => { if (ogWin) { ogWin.el.style.setProperty('--pk', x.ratio); ogWin.el.style.setProperty('--pn', x.full.length); } });
  return {
    color: 'hero', photos: [x.pic + '-b.jpg'], cls: 'pm-w' + (x.ratio < 1 ? ' pm-wide' : ''), title: `${x.full}\n${x.sur.toUpperCase()}`, price: '', text: '', top: '', under: '', foot: '',
    facts: `<p class="pm-dt">${pmDot(x.born)} — ${pmDot(x.died)}</p><p class="pm-vz">Віддав життя за Україну</p>${x.rank ? `<p class="pm-rk">${escapeHTML(x.rank)}</p>` : ''}`,
    calls: `<a class="og-call pm-read" href="${PM_SITE}/person/${x.id}" target="_blank" rel="noopener">${ogIcon('paper')}<span>Читати життєпис</span></a>`
  };
};
function pmOpen(id, from) {
  const x = pmAll.find(z => String(z.id) === String(id));
  if (!x) return;
  ogItems.set('hero' + x.id, { kind: 'hero', item: x });
  ogOpen('hero' + x.id, from);
}

// ===== Завантаження й підключення =====
async function pmLoad() {
  try {
    const list = ((await fetchCachedJson('./data/pamyat.json', 'pamyat', 30)).people || []).filter(x => x && x.i && x.p && /^\d{4}-\d\d-\d\d$/.test(x.b) && /^\d{4}-\d\d-\d\d$/.test(x.d));
    if (!list.length) throw new Error('порожній список');
    pmRaw = list; pmDown = false;
  } catch (e) { logSectionError('Пам’ятаємо', e); pmDown = true; }
  if (pmRaw) pmCount();
  pmDraw();
}
// Розділ щоразу відкривається з початку: повний список за абеткою
SEC_RESET[PM_TAB] = () => {
  const q = document.getElementById('pm-q');
  clearTimeout(pmTimer);
  if (q) { q.value = ''; document.getElementById('pm-x').hidden = true; }
  if (pmRaw && (pmQuery || pmSort !== 'abc')) { pmQuery = ''; pmSort = 'abc'; pmGrid(); }
  if (!pmRaw && pmDown) pmLoad();
};
TILE_TITLES[PM_TAB] = 'Пам’ятаємо';
NX_RGB[PM_TAB] = OG_COLORS.hero;
document.getElementById(PM_TAB).addEventListener('click', ev => {
  const card = ev.target.closest('[data-pm]'), sort = ev.target.closest('[data-pm-sort]');
  if (card) pmOpen(card.dataset.pm, card);
  else if (sort && sort.dataset.pmSort !== pmSort) { pmSort = sort.dataset.pmSort; pmGrid(); }
});
// Настав новий день — роковини вже інші
function pmTick() { if (!document.hidden && pmRaw && pmDay !== getKyivDateISO()) pmLoad(); }
document.addEventListener('visibilitychange', pmTick);
setInterval(pmTick, 60 * 1000);
pmLoad();
