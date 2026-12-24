// «Черга за адресою» (24.12.2026): вулиця → будинок → черга світла. Списки — data/cherhy.yaml, з картинок ЦЕК і ДТЕК.
// Поки бета (?tiles=1): файл вантажиться лише там. Кнопка — у вікні «Графік відключень» і в кабінеті, на місці посилань
// на сайти постачальників: список ЦЕК за тим посиланням — ще 2024 року, і вісім десятків будинків там у чужій черзі.
// Чого в списках немає — так і кажемо, черги не вгадуємо. Вигляд — css/cherha.css.

const CH_CITY = 'Вільногірськ';
let chData = null;   // [{ name, old, place, words, key, all: [{ id, … }], nums: Map(будинок → [{ id, … }]) }]
let chWait = null;   // списки вже вантажаться
let chAt = null;     // відкрите вікно: { el, st — вулиця, num — будинок }

// ---- Дані ----
const CH_LAT = { A: 'А', B: 'В', C: 'С', E: 'Е', H: 'Н', I: 'І', K: 'К', M: 'М', O: 'О', P: 'Р', T: 'Т', X: 'Х' };
// «45 б», «45-Б», «45/Б», «буд. 45б» і набране латиницею — той самий «45Б»; «7/1» лишається дробом
function chNum(v) {
  const s = String(v == null ? '' : v).toUpperCase().replace(/[A-Z]/g, c => CH_LAT[c] || c).replace(/^\s*(?:БУДИНОК|БУД\.?|Б\.|№)\s*/, '').replace(/[\s"«».,]/g, '');
  return /^Б[/\\]?Н$/.test(s) ? 'б/н' : s.replace(/\\/g, '/').replace(/(\d)[/-](?=[А-ЯІЇЄҐ])/g, '$1').replace(/(\d)-(?=\d)/g, '$1/');
}
// «1, 32–38, 20–28 (парні)» → окремі номери
function chNums(text) {
  const out = [];
  String(text).split(',').forEach(part => {
    const m = part.trim().match(/^(\d+)\s*[–—-]\s*(\d+)(?:\s*\((не)?парні\))?$/i), even = /\(парні\)/i.test(part), odd = /\(непарні\)/i.test(part);
    if (!m) { const n = chNum(part); if (n) out.push(n); return; }
    for (let i = +m[1]; i <= +m[2]; i++) if (!(even && i % 2) && !(odd && !(i % 2))) out.push(String(i));
  });
  return out;
}
// 7, 7А, 7/1, 8 … без номера — останнім
function chOrder(a, b) {
  const p = x => { const m = x.match(/^(\d+)(?:\/(\d+))?(.*)$/); return m ? [+m[1], +(m[2] || 0), m[3]] : [1e6, 0, x]; }, x = p(a), y = p(b);
  return x[0] - y[0] || x[1] - y[1] || x[2].localeCompare(y[2], 'uk');
}
// Для пошуку: без апострофів і м'яких знаків, а схожі літери — однакові, щоб знаходилось і набране російською
function chWords(text) {
  return String(text).toLowerCase().replace(/['’ʼ`ьъ]/g, '').replace(/[іїый]/g, 'и').replace(/[єэё]/g, 'е').replace(/ґ/g, 'г').split(/[^а-я0-9]+/).filter(w => w && !/^(вул|вулиця|ул|улица|пров|провулок|переулок|пер|бульвар|бул|бр|с|м|село|мисто)$/.test(w));
}
function chParse(data) {
  const map = new Map();
  (data && Array.isArray(data.lists) ? data.lists : []).forEach(l => {
    if (!l || l.name == null || l.queue == null) return;
    const list = { id: String(l.name) + '|' + String(l.queue), by: String(l.name), queue: String(l.queue), updated: String(l.updated || '') }, place = String(l.place || '');
    (Array.isArray(l.streets) ? l.streets : []).forEach(row => {
      const cut = String(row).indexOf(':'), head = (cut < 0 ? String(row) : String(row).slice(0, cut)).trim(), m = head.match(/^(.+?)\s*\((.+)\)$/);
      const name = m ? m[1] : head, key = place + '|' + chWords(name).join(' ') + '|' + (/^(?:\d+-й\s+)?пров/i.test(name) ? 'п' : '');
      if (!map.has(key)) map.set(key, { name: name, old: '', place: place, words: [], all: [], nums: new Map() });
      const st = map.get(key);
      if (m) st.old = m[2];
      if (cut < 0) st.all.push(list);
      else chNums(String(row).slice(cut + 1)).forEach(n => { const a = st.nums.get(n) || []; if (!a.some(x => x.id === list.id)) a.push(list); st.nums.set(n, a); });
    });
  });
  const title = s => s.name.replace(/^(?:(\d+-й)\s+)?(?:вул\.|пров\.|бульвар)\s*/i, '');
  return [...map.values()].map(s => Object.assign(s, { words: chWords(s.name + ' ' + s.old + ' ' + s.place), title: title(s) }))
    .sort((a, b) => a.place.localeCompare(b.place, 'uk') || a.title.localeCompare(b.title, 'uk') || a.name.localeCompare(b.name, 'uk'));
}
function chLoad() {
  if (chData) return Promise.resolve(chData);
  return chWait || (chWait = fetch('./data/cherhy.yaml?v=' + Date.now()).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
    .then(t => { const d = chParse(jsyaml.load(t)); if (!d.length) throw new Error('порожньо'); chData = d; return d; })
    .finally(() => { chWait = null; }));
}
// Вулиці за набраним: спершу — де кожне слово є початком слова в назві, а немає таких — схожі (перші чотири літери ті самі)
function chStreets(q) {
  const ws = chWords(q);
  if (!ws.length) return chData;
  const hit = chData.filter(s => ws.every(w => s.words.some(x => x.startsWith(w) || (x.length > 4 && w.startsWith(x)))));
  if (hit.length) return hit;
  return chData.filter(s => ws.some(w => w.length > 3 && s.words.some(x => x.slice(0, 4) === w.slice(0, 4))));
}
// Черги будинку. Є в списку сам номер — він; немає, але вулиця там уся — її черга. Два постачальники — обидві
function chQueues(st, num) {
  const own = st.nums.get(num) || [], out = own.slice();
  st.all.forEach(l => { if (!out.some(x => x.by === l.by)) out.push(l); });
  return out;
}

// ---- Вікно ----
// Кнопка на місці посилань «ЦЕК ↗ ДТЕК ↗»
function chBtnHtml() { return `<button type="button" class="ch-open" onclick="chOpen(event)">${ogIcon('search')}Знайти чергу за адресою</button>`; }
// У списку — без «вул.»: так назва більша й не рветься. Бульвар і провулок — як є
const chShort = name => name.replace(/^вул\.\s*/i, '');
function chStreetHtml(s, i) { return `<button type="button" class="ch-st" data-ch-st="${i}"><b>${escapeHTML(chShort(s.name))}</b>${s.old ? `<small>колишня ${escapeHTML(chShort(s.old))}</small>` : ''}</button>`; }
function chListHtml(q) {
  const list = chStreets(q), none = !list.length ? `<p class="ch-no">Такої вулиці немає в списках ЦЕК і ДТЕК</p>` : '', show = list.length ? list : chData;
  const groups = [...new Set(show.map(s => s.place))].map(place => {
    const rows = show.filter(s => s.place === place);
    return `<h4>${escapeHTML(place || CH_CITY)}</h4><div class="ch-sts">${rows.map(s => chStreetHtml(s, chData.indexOf(s))).join('')}</div>`;
  });
  return none + groups.join('');
}
function chHead(st, num) {
  return `<button type="button" class="ch-back" data-ch-back="${num ? 'num' : 'st'}">${ogIcon('next')}<span><b>${escapeHTML(st.name)}${num ? ', ' + escapeHTML(num) : ''}</b>${st.place ? `<small>${escapeHTML(st.place)}</small>` : ''}</span><i>Змінити</i></button>`;
}
function chNumsHtml(st, q) {
  const n = chNum(q), all = [...st.nums.keys()].sort(chOrder), show = n ? all.filter(x => x.startsWith(n)) : all;
  const chips = show.map(x => `<button type="button" class="ch-n${x === n ? ' on' : ''}" data-ch-n="${escapeHTML(x)}">${escapeHTML(x)}</button>`).join('');
  // Уся вулиця в одній черзі, а номера серед винятків немає — годиться будь-який
  const any = st.all.length && n && !st.nums.has(n) ? `<button type="button" class="ch-n ch-any" data-ch-n="${escapeHTML(n)}">Будинок ${escapeHTML(n)}</button>` : '';
  if (any || chips) return `<div class="ch-ns">${any}${chips}</div>`;
  return `<p class="ch-no">Будинку ${escapeHTML(n)} на цій вулиці немає в списках. Перевірте номер або спитайте свого постачальника</p>`;
}
function chResultHtml(st, num) {
  const qs = chQueues(st, num), mine = getSvitloChoice(), two = qs.length > 1;
  const card = l => {
    const on = l.id === mine;
    return `<div class="ch-res"><small>${escapeHTML(l.by)}</small><b>${escapeHTML(l.queue)}</b><button type="button" class="nb-btn${on ? ' ch-mine' : ''}" data-ch-set="${escapeHTML(l.id)}">${on ? ogIcon('check') + 'Ваша черга' : 'Обрати'}</button></div>`;
  };
  const dates = [...new Set(qs.map(l => `Список ${l.by} від ${l.updated}`))].map(t => `<span>${escapeHTML(t)}</span>`).join('');
  return `${two ? '<p class="ch-two">Цей будинок є в обох списках. Оберіть свого постачальника: він указаний у платіжці за світло</p>' : `<p class="ch-two">${num ? 'Ваша черга світла' : 'Уся вулиця — одна черга'}</p>`}<div class="ch-rs">${qs.map(card).join('')}</div><p class="ch-date">${dates}</p>`;
}
// Поле лишається на місці, поки набирають: перемальовуємо тільки те, що під ним
function chDraw() {
  if (!chAt) return;
  const box = chAt.el.querySelector('.ch-body'), st = chAt.st, all = st && !st.nums.size;
  const field = (id, name, mode) => `<label class="ch-in">${ogIcon(id === 'ch-q' ? 'search' : 'home')}<input id="${id}" type="text" placeholder="${name}" aria-label="${name}" inputmode="${mode}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></label><div class="ch-under"></div>`;
  if (!chData) { box.innerHTML = '<p class="ch-no">Завантаження…</p>'; return; }
  if (!st) { box.innerHTML = field('ch-q', 'Вулиця', 'text'); chType(); chFocus(); return; }
  if (all || chAt.num) { box.innerHTML = chHead(st, chAt.num) + chResultHtml(st, chAt.num); return; }
  box.innerHTML = chHead(st, '') + field('ch-h', 'Номер будинку', 'text'); chType(); chFocus();
}
// Курсор одразу в полі — лише на комп'ютері: на телефоні клавіатура закрила б список
function chFocus() { const i = chAt.el.querySelector('input'); if (i && window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches) i.focus(); }
function chType() {
  if (!chAt) return;
  const under = chAt.el.querySelector('.ch-under'), q = chAt.el.querySelector('#ch-q'), h = chAt.el.querySelector('#ch-h');
  if (under) under.innerHTML = q ? chListHtml(q.value) : h ? chNumsHtml(chAt.st, h.value) : '';
}
function chOpen(ev) {
  if (ev) ev.stopPropagation();
  chClose();
  const el = document.createElement('div');
  el.id = 'ch-modal'; el.className = 'custom-modal-overlay active nb-form nb-win ch-win'; el.style.setProperty('--rgb', '255,181,71');
  el.innerHTML = `<div class="custom-modal-box" role="dialog" aria-label="Черга за адресою"><button type="button" class="close-modal-btn" data-ch-x aria-label="Закрити">&times;</button><h3 class="form-title">${ogIcon('bulb')}<span>Черга за адресою</span></h3><div class="ch-body"></div></div>`;
  chAt = { el: el, st: null, num: '' };
  el.addEventListener('click', chClick);
  el.addEventListener('input', chType);
  el.addEventListener('keydown', chKey);
  document.body.appendChild(el); document.body.style.overflow = 'hidden';
  chDraw();
  if (!chData) chLoad().then(chDraw).catch(e => { logSectionError('черга за адресою', e); if (chAt && chAt.el === el) el.querySelector('.ch-body').innerHTML = '<p class="ch-no">Списки не завантажились. Перевірте інтернет і спробуйте ще раз</p>'; });
}
function chClose() {
  if (!chAt) return;
  chAt.el.remove(); chAt = null;
  if (!document.querySelector('.custom-modal-overlay.active') && !document.querySelector('.image-modal.active')) document.body.style.overflow = '';
}
function chGo(st, num) {
  chAt.st = st; chAt.num = num || '';
  chDraw();
  chAt.el.scrollTop = 0;
  const box = chAt.el.querySelector('.ch-under'); if (box) box.scrollTop = 0;
}
function chClick(e) {
  e.stopPropagation(); // кабінет і вікно графіка під цим вікном кліків не бачать
  if (e.target === chAt.el || e.target.closest('[data-ch-x]')) { chClose(); return; }
  const st = e.target.closest('[data-ch-st]'), n = e.target.closest('[data-ch-n]'), back = e.target.closest('[data-ch-back]'), set = e.target.closest('[data-ch-set]');
  if (st) chGo(chData[+st.dataset.chSt]);
  else if (n) chGo(chAt.st, n.dataset.chN);
  else if (back) chGo(back.dataset.chBack === 'num' ? chAt.st : null);
  else if (set) chSet(set.dataset.chSet);
}
function chKey(e) {
  if (e.key === 'Escape') { e.preventDefault(); chClose(); return; }
  if (e.key !== 'Enter' || !e.target.matches('input')) return;
  e.preventDefault();
  // «Готово» на клавіатурі: одна вулиця чи точний номер — далі, інакше просто ховаємо клавіатуру, щоб було видно список
  const rows = chAt.el.querySelectorAll('.ch-st, .ch-n'), on = chAt.el.querySelector('.ch-n.on, .ch-any') || (rows.length === 1 ? rows[0] : null);
  if (on && !chAt.el.querySelector('.ch-no')) on.click(); else e.target.blur();
}
// Обрали: черга запам'ятовується, як і з кнопок у вікні графіка, і під цим вікном усе вже про неї
function chSet(id) {
  setSvitloChoice(id); renderSvitloAll();
  chClose();
  if (typeof kbRender === 'function' && kbOpen()) { kbPick = false; kbRender(); }
  if (typeof zvDraw === 'function') zvDraw(); // обирали на екрані «За 30 хвилин до відключення»
}
