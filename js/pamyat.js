// Розділ «Пам'ятаємо» — загиблі герої громади. Поки що лише в беті (?tiles=1): решта відвідувачів цих файлів не вантажить.
// Дані: data/pamyat.json і фото в img/pamyat — їх щодня звіряє з порталом vilnohirsk-memory.site робот
// (.github/scripts/update_pamyat.py). Беремо лише відомості; життєпис читають на самому порталі — туди веде кнопка у вікні.
// «Загинув» не пишемо: частина воїнів померла від хвороби чи поранень — тому «Роки життя».
// Розділ підключає себе сам (назва, колір, «з початку»), тож у app.js про нього нічого немає. Вигляд — css/pamyat.css.

const PM_TAB = 'memory-tab', PM_SITE = 'https://vilnohirsk-memory.site', PM_IMG = './img/pamyat/';
const PM_MON = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
const PM_CANDLE = `<svg viewBox="0 0 48 78" aria-hidden="true"><defs><radialGradient id="pmH"><stop offset="0" stop-color="#fff3c4" stop-opacity=".95"/><stop offset=".3" stop-color="#ffd257" stop-opacity=".5"/><stop offset="1" stop-color="#ffb000" stop-opacity="0"/></radialGradient><linearGradient id="pmW" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#cbb486"/><stop offset=".4" stop-color="#fffaf0"/><stop offset="1" stop-color="#c2a970"/></linearGradient><linearGradient id="pmF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9d1c"/><stop offset=".55" stop-color="#ffd95e"/><stop offset="1" stop-color="#fffbe6"/></linearGradient></defs><circle cx="24" cy="18" r="27" fill="url(#pmH)"/><path d="M15 38c0-1.700 4-3 9-3s9 1.300 9 3v35c0 1.700-4 3-9 3s-9-1.300-9-3z" fill="url(#pmW)"/><path d="M15 55c2 1.500 5.300 2.200 9 2.200s7-.7 9-2.200v5c-2 1.500-5.300 2.200-9 2.200s-7-.7-9-2.200z" fill="#2f8bff"/><path d="M15 60c2 1.500 5.300 2.200 9 2.200s7-.7 9-2.200v5c-2 1.500-5.300 2.200-9 2.200s-7-.7-9-2.200z" fill="#ffd23f"/><ellipse cx="24" cy="38" rx="9" ry="2.900" fill="#fff6d8"/><path d="M24 38v-8" stroke="#5a4320" stroke-width="1.700" stroke-linecap="round"/><path d="M24 2c5.500 8.500 8 13 8 18.500a8 8 0 0 1-16 0C16 15 18.500 10.500 24 2z" fill="url(#pmF)"/><path d="M24 14.500c2.700 4.200 3.900 6.400 3.900 9a3.900 3.900 0 0 1-7.800 0c0-2.600 1.200-4.800 3.900-9z" fill="#fffdf4"/></svg>`;

let pmRaw = null, pmAll = [], pmNear = []; // як у файлі; з полічені роковинами за абеткою; ті самі — за найближчими роковинами
let pmDay = '', pmDown = false;            // за який день полічено; файл не відповів
let pmSort = 'abc', pmQuery = '', pmTimer = 0;

// ===== Дати: рахуємо цілими днями за Києвом =====
const pmParts = iso => iso.split('-').map(Number), pmNum = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5;
const pmLong = iso => { const [y, m, d] = pmParts(iso); return `${d} ${PM_MON[m - 1]} ${y}`; };
function pmTake(x) {
  const [y, m, d] = pmParts(x.d), [by, bm, bd] = pmParts(x.b), [ny, nm, nd] = pmParts(pmDay), today = pmNum(ny, nm, nd);
  let next = Math.max(ny, y + 1); // перші роковини — через рік
  if (pmNum(next, m, d) < today) next++;
  return { id: x.id, first: x.i, full: `${x.i} ${x.o || ''}`.trim(), sur: x.p, born: x.b, died: x.d, year: y, rank: x.r || '', awards: x.a || [], honor: !!x.h, place: x.m || '', pic: PM_IMG + encodeURIComponent(x.f),
    age: y - by - (m < bm || (m === bm && d < bd) ? 1 : 0), left: pmNum(next, m, d) - today, count: next - y, day: `${d} ${PM_MON[m - 1]}`, dm: `${x.d.slice(8)}.${x.d.slice(5, 7)}`, span: `${by} — ${y}` };
}
function pmCount() {
  pmDay = getKyivDateISO();
  pmAll = pmRaw.map(pmTake).sort((a, b) => a.sur.localeCompare(b.sur, 'uk') || a.full.localeCompare(b.full, 'uk'));
  pmNear = pmAll.slice().sort((a, b) => a.left - b.left || a.sur.localeCompare(b.sur, 'uk'));
}
const pmWhen = x => (x.left === 0 ? 'сьогодні' : x.left === 1 ? 'завтра' : '');
const pmYears = n => `${n} ${pluralUk(n, 'рік', 'роки', 'років')}`, pmNames = n => `${n} ${pluralUk(n, 'ім’я', 'імені', 'імен')}`;
const pmLongSur = (x, n) => (x.sur.length >= n ? ' class="pm-l"' : ''); // довге прізвище — дрібнішим, щоб не рвалося
const pmPic = (x, size, lazy) => `<span class="pm-i"><img alt="" src="${x.pic}${size}.jpg"${lazy ? ' loading="lazy"' : ''} decoding="async" onerror="this.style.visibility='hidden'"></span>`;

// ===== Плитка на головній: найближчі роковини, а в самий день — лише ці люди =====
function pmTile() {
  const el = document.getElementById('th-pm');
  if (!el || !pmNear.length) return;
  const now = pmNear.filter(x => x.left === 0), a = pmNear[0], name = (x, gap) => escapeHTML(x.first) + gap + escapeHTML(x.sur), candle = `<span class="pm-cd">${PM_CANDLE}</span>`;
  ['pm-d1', 'pm-d2', 'pm-d3'].forEach((c, i) => el.classList.toggle(c, Math.min(now.length, 3) === i + 1));
  if (now.length === 1) el.innerHTML = `${candle}<span class="pm-td">Сьогодні роковини</span><span class="pm-t" style="--k:${Math.max(a.first.length, a.sur.length)}">${name(a, ' <br>')}</span><span class="pm-s">${a.span}</span><span class="pm-big">${pmPic(a, '-m')}</span>`;
  else if (now.length) el.innerHTML = `${candle}<span class="pm-td">Сьогодні роковини</span>${now.map(x => `<span class="pm-f">${pmPic(x, '-m')}<b>${name(x, '<br>')}</b><i>${x.span}</i></span>`).join('')}`;
  else el.innerHTML = `${candle}<span class="pm-tx"><span class="pm-t">Пам’ятаємо</span><span class="pm-s">${pmAll.length} ${pluralUk(pmAll.length, 'герой', 'герої', 'героїв')} нашої громади</span><span class="pm-n">Роковини <b>${a.day}</b>: ${pmNear.filter(x => x.left === a.left).map(x => name(x, ' ')).join(', ')}</span></span><span class="pm-go">${ogIcon('next')}</span><span class="pm-fs">${pmNear.slice(0, 7).map(x => `<span class="pm-f">${pmPic(x, '-m')}<i>${x.dm}</i></span>`).join('')}</span>`;
}

// ===== Розділ =====
function pmBuild(box) {
  box.innerHTML = `<div class="pm-top"><span class="pm-cd">${PM_CANDLE}</span><div><h2>Вільногірськ пам’ятає героїв</h2><p>Завдяки кожному з них — є кожен з нас!</p></div></div>
    <h3 class="pm-h">Найближчі роковини</h3><div class="pm-near" id="pm-near"></div>
    <h3 class="pm-h">Усі герої<span id="pm-n"></span></h3>
    <div class="pm-bar"><div class="pm-find">${ogIcon('search')}<input type="search" id="pm-q" placeholder="Прізвище або ім’я" aria-label="Пошук за прізвищем або ім’ям" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"><button type="button" id="pm-x" aria-label="Очистити пошук" hidden>${ogIcon('close')}</button></div>
      <div class="pm-seg"><button type="button" data-pm-sort="abc">За абеткою</button><button type="button" data-pm-sort="date">За датою</button></div></div>
    <div class="pm-grid" id="pm-grid"></div>`;
  const q = document.getElementById('pm-q'), x = document.getElementById('pm-x');
  const find = () => { pmQuery = q.value; x.hidden = !pmQuery; pmGrid(); };
  q.addEventListener('input', () => { clearTimeout(pmTimer); x.hidden = !q.value; pmTimer = setTimeout(find, 120); });
  q.addEventListener('keydown', ev => { if (ev.key === 'Enter') q.blur(); }); // сховати клавіатуру
  x.addEventListener('click', () => { clearTimeout(pmTimer); q.value = ''; find(); q.focus(); });
}
function pmNearDraw() {
  const [a, ...rest] = pmNear;
  document.getElementById('pm-near').innerHTML = `<button type="button" class="pm-one" data-pm="${a.id}" aria-haspopup="dialog">${pmPic(a, '-m')}<span><em>${a.day}${pmWhen(a) ? ' · ' + pmWhen(a) : ''}</em><b>${escapeHTML(a.full)} <u>${escapeHTML(a.sur)}</u></b><small>${a.born.split('-').reverse().join('.')} — ${a.died.split('-').reverse().join('.')}</small></span></button>`
    + rest.slice(0, 4).map(x => `<button type="button" class="pm-m" data-pm="${x.id}" aria-haspopup="dialog">${pmPic(x, '-m')}<em>${x.day}</em><b${pmLongSur(x, 10)}>${escapeHTML(x.first)}<br>${escapeHTML(x.sur)}</b></button>`).join('');
}
// Спершу — ті, у кого прізвище чи ім'я починається з набраного; нікого — шукаємо будь-де
function pmFound() {
  const q = foldForSearch(pmQuery).trim();
  if (!q) return pmAll;
  const names = x => [`${x.sur} ${x.full}`, `${x.first} ${x.sur}`, `${x.full} ${x.sur}`].map(foldForSearch), start = pmAll.filter(x => names(x).some(n => n.indexOf(q) === 0));
  return start.length ? start : pmAll.filter(x => names(x).some(n => n.indexOf(q) >= 0));
}
const pmCard = x => `<button type="button" class="pm-c" data-pm="${x.id}" aria-haspopup="dialog">${pmPic(x, '', true)}<b><u${pmLongSur(x, 12)}>${escapeHTML(x.sur)}</u>${escapeHTML(x.full)}</b><small>${x.span}</small></button>`;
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

// ===== Вікно героя — те саме, що й у решті розділів (js/ogoloshennya.js) =====
OG_COLORS.hero = '255,214,102';
OG_VIEWS.hero = x => {
  const wide = (label, icon, lines) => (lines.length ? ogTile(label, icon, lines.map(escapeHTML).join('<br>'), true) : '');
  return {
    color: 'hero', photos: [x.pic + '-b.jpg'], cls: 'og-wf fx-w pm-w', title: `${x.full}\n${x.sur.toUpperCase()}`, price: '', text: '', top: '<span class="og-src">Віддав життя за Україну</span>', under: escapeHTML(x.rank),
    facts: `<dl class="og-facts">${wide('Роки життя', 'week', [`${pmLong(x.born)} — ${pmLong(x.died)}`])}${ogTile('Вік', 'user', pmYears(x.age))}${ogTile('Роковини', 'time', `${ogCap(pmWhen(x) || x.day)}, ${pmYears(x.count)}`)}${wide('Звання', 'shield', x.honor ? ['Почесний громадянин громади (посмертно)'] : [])}${wide(x.awards.length > 1 ? 'Державні нагороди' : 'Державна нагорода', 'star', x.awards)}${wide('Похований', 'pin', x.place ? [x.place] : [])}</dl>`,
    foot: 'За матеріалами порталу «Пам’ятаємо»<br>vilnohirsk-memory.site',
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
  if (pmRaw) { pmCount(); pmTile(); }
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
