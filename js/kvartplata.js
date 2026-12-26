// «Квартплата» (25.12.2026): кошторис свого будинку. Людина обирає адресу, вводить площу — і бачить, скільки платити
// за місяць, а в «Докладніше» — з чого складається ціна: бланк для всіх один, змінюються лише числа будинку.
// Дані — data/kv.bin, вантажимо, коли картку розгорнули. Плитку й картку ставить на місце komunalni.js
// (kuTile, kuWays, kuWaysToggle). Поки що — лише в бета-версії (?tiles=1).
const KV_KEY = 'kv_home'; // адреса й площа пам'ятаються лише на цьому пристрої
let kvData = null;     // { form, tax, from, source, streets } з файлу
let kvFail = false;    // файл не завантажився
let kvHome = null;     // обраний будинок: { street, house }
let kvPick = null;     // вулиця, чиї будинки показуємо
let kvText = '';       // що ввели в пошук адреси
let kvSize = '';       // площа, як її ввели
let kvSizeOf = null;   // для якого будинку її ввели
let kvMore = false;    // чи розгорнуто «Докладніше»

function kvOn(s) { return s.icon === 'home' && !s.meter && document.documentElement.classList.contains('beta-mode'); }

// ---- Числа. Ціни — цілими десятитисячними гривні: 4,3567 → 43567 — додаємо й множимо без похибок ----
function kvTax(v) { return Math.floor(v * kvData.tax / 100 + 0.5); }
function kvFull(v) { return v + kvTax(v); }
function kvNum(v) { return (v / 1e4).toFixed(4).replace('.', ','); }
// Площа — сотими метра: «52,3» → 5230; не число чи не схоже на квартиру — 0
function kvArea(text) {
  const t = String(text).replace(/\s/g, '').replace(',', '.');
  const v = /^(\d+\.?\d*|\.\d+)$/.test(t) ? Math.round(Number(t) * 100) : 0;
  return v > 0 && v <= 100000 ? v : 0;
}
// Скільки за місяць: площа × «ВСЬОГО» за 1 м², до копійки
function kvMoney(area, price) {
  const cents = Math.round(area * price / 1e4);
  return String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+$)/g, '\u00a0') + ',' + String(cents % 100).padStart(2, '0');
}

// ---- Пошук адреси: «центральна 6», «Миру, 11б», «гагарина 12 а», «ул. Садовая 15» ----
// Службові слова пропускаємо — і недописані, коли вулицю вже назвали: «садова буди», «миру д 5»
const KV_SKIP = ['вулиця', 'улица', 'имени', 'будинок', 'дом', 'квартира'], KV_CITY = /^(вул|ул|им|вильногирськ|вольногорск)$/;
function kvQuery(raw) {
  const words = smFold(raw).replace(/(^|[\s,])кв(артира)?[\s.]*\d+/g, ' ').replace(/(^|[\s,.])м\./g, ' ').replace(/б-р/g, 'бульвар').replace(/[.,;()№]/g, ' ')
    .replace(/\\/g, '/').replace(/(\d)-(\d)/g, '$1/$2').replace(/([a-zа-я])(\d)/g, '$1 $2').replace(/(\d)[\s-]+([a-zа-я])(?![a-zа-я])/g, '$1$2')
    .split(/\s+/).filter(Boolean).filter((w, i) => !KV_CITY.test(w) && !KV_SKIP.some(s => s === w || (i && s.indexOf(w) === 0)));
  const house = words.find(w => /^\d/.test(w)) || '';
  return { words: words.filter(w => !/^\d/.test(w)), house: smFold(house) };
}
// Російські назви — лише з трьох літер: інакше «с» знаходило б і «Будівельників» (Строителей)
function kvStreets(q) { return kvData.streets.filter(st => q.words.every(w => st.find.concat(w.length > 2 ? st.also : []).some(f => f.indexOf(w) === 0))); }
function kvHouses(st, q) { return st.houses.filter(h => h.find.indexOf(q.house) === 0); }

// ---- Розмітка ----
function kvTile(i) {
  return '<div class="ku-tm"><p class="ku-tl">кошторис</p><div class="ku-td"><b>Скільки за місяць</b><small>за вашу квартиру</small></div>'
    + `<button type="button" class="ku-go" aria-expanded="${i === kuWaysOpen}" aria-controls="ku-ww${i}" onclick="kuWaysToggle(${i})"><b>Порахувати</b> <small>за адресою</small>${KU_CHEVRON}</button></div>`;
}
function kvCard(s, i) {
  return `<div class="ku-ww kv${i === kuWaysOpen ? ' ku-wo' : ''}" id="ku-ww${i}" style="--rgb:${KU_ICONS[s.icon][0]};--c2:${i % 2};--c4:${i % 4}"><div class="ku-wh">${kuNeon(s.icon)}<b>Кошторис вашого будинку</b><button type="button" class="ku-up" aria-label="Згорнути" onclick="kuWaysToggle(${i})">${KU_CHEVRON}</button></div>`
    + `<div class="kv-b" id="kv-b">${kvBody()}</div></div>`;
}
function kvBody() {
  if (kvFail) return '<p class="kv-msg">Не вдалося завантажити кошториси. Схоже, зник інтернет.</p><button type="button" class="ku-go kv-go" onclick="kvLoad()"><b>Спробувати ще раз</b></button>';
  if (!kvData) return '<p class="kv-msg">Завантаження...</p>';
  return kvHome ? kvChosen() : kvFind();
}
// Крок 1 — адреса: пошук, а нижче вулиці кнопками; обрали вулицю — номери будинків
const KV_LOUPE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.4 15.4 20.5 20.5"/></svg>';
function kvFind() {
  return `<div class="kv-f"><label for="kv-q">Адреса будинку</label><div class="kv-in kv-find">${KV_LOUPE}<input id="kv-q" type="search" placeholder="Вулиця й номер будинку" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" value="${escapeHTML(kvText)}" oninput="kvSearch(this.value)" onkeydown="kvEnter(event)"></div></div><div class="kv-l" id="kv-l">${kvList()}</div>`;
}
function kvList() {
  const q = kvQuery(kvText), typed = q.words.length || q.house, all = kvData.streets, id = (st) => all.indexOf(st);
  const streets = (list) => `<div class="kv-ss">${list.map(st => `<button type="button" class="kv-s" onclick="kvOpenStreet(${id(st)})"><b>${escapeHTML(st.short)}</b>${st.old ? `<small>${escapeHTML(st.old)}</small>` : ''}</button>`).join('')}</div>`;
  const houses = (st, list, back) => `<div class="kv-g"><p>${back ? `<button type="button" class="kv-back" aria-label="Усі вулиці" onclick="kvOpenStreet(-1)">${KU_CHEVRON}</button>` : ''}<b>${escapeHTML(st.name)}</b></p><div class="kv-hs">${list.map(h => `<button type="button" class="kv-n" aria-label="${escapeHTML(`${st.name}, ${h.no}`)}" onclick="kvChoose(${id(st)},${st.houses.indexOf(h)})">${escapeHTML(h.no)}</button>`).join('')}</div></div>`;
  if (!typed) return kvPick ? houses(kvPick, kvPick.houses, true) : streets(all);
  const hits = kvStreets(q);
  if (!q.house && hits.length > 1) return streets(hits);
  const groups = hits.map(st => ({ st, list: kvHouses(st, q) })).filter(g => g.list.length);
  return groups.length ? groups.map(g => houses(g.st, g.list, false)).join('') : '<p class="kv-msg">Такої адреси немає в кошторисах УК «Жилкомсервіс»</p>';
}
// Крок 2 — площа, і одразу сума
function kvChosen() {
  const { street, house } = kvHome;
  return `<div class="kv-a">${KU_HOUSE}<p><b>${escapeHTML(`${street.name},\u00a0${house.no}`)}</b>${street.old ? `<small>раніше ${escapeHTML(street.old)}</small>` : ''}</p><button type="button" class="kv-ch" onclick="kvChange()">Змінити</button></div>`
    + `<div class="kv-c"><div class="kv-f"><label for="kv-m">Загальна площа квартири</label><div class="kv-in kv-m"><input id="kv-m" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" maxlength="7" placeholder="0" value="${escapeHTML(kvSize)}" oninput="kvResize(this.value)" onkeydown="if(event.key==='Enter')this.blur()"><span>м²</span></div></div>`
    + `<div class="kv-sum" id="kv-sum" aria-live="polite">${kvSum()}</div></div>`
    + `<button type="button" class="ku-go kv-go" id="kv-more" aria-expanded="${kvMore}" aria-controls="kv-doc" onclick="kvToggle(!kvMore)"><b>Докладніше</b> <small>з чого складається ціна</small>${KU_CHEVRON}</button>`
    + `<div class="kv-doc${kvMore ? ' on' : ''}" id="kv-doc">${kvDoc()}</div>` + kvNote();
}
// Під числами — з якого дня тарифи, звідки дані й чому їх можна показувати
const KV_SHIELD = '<svg viewBox="3.8 1.8 16.4 20.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.8 19.2 5.5v5.4c0 4.7-3 8.2-7.2 10.3-4.2-2.1-7.2-5.6-7.2-10.3V5.5z"/><path d="m8.7 11.9 2.4 2.4 4.3-4.7"/></svg>';
function kvNote() {
  const { from, source } = kvData;
  return from || source ? `<div class="kv-src">${KV_SHIELD}<div>${from ? `<b>Тарифи діють з\u00a0${escapeHTML(from)}</b>` : ''}`
    + (source ? `<p>Джерело: <a href="${escapeHTML(source)}" target="_blank" rel="noopener">офіційний сайт Вільногірської міської <span>ради${KU_OUT}</span></a></p><small>Публічна інформація відповідно до\u00a0Закону України «Про\u00a0доступ до\u00a0публічної інформації»</small>` : '') + '</div></div>' : '';
}
function kvSum() {
  const n = kvHome.house.n, price = kvFull(n.all), low = n.low ? kvFull(n.low) : 0, area = kvArea(kvSize), nb = (t) => t.replace(/ /g, '\u00a0');
  return `<small>${area ? 'До сплати за місяць' : 'За 1 м² на місяць'}</small><strong>${area ? kvMoney(area, price) : kvNum(price)}<i>\u00a0грн</i></strong>`
    + (area ? `<p>${nb(`${String(area / 100).replace('.', ',')} м² × ${kvNum(price)} грн`)}</p>` : '')
    + (low ? `<p>${nb(`на 1 поверсі — ${area ? kvMoney(area, low) : kvNum(low)} грн`)}</p>` : '');
}
// «Докладніше»: бланк кошторису. На комп'ютері — таблиця, як на папері; на телефоні розділи — окремими плитками,
// у рядку — суть і одна ціна, разом з податком (kvartplata.css)
// Короткі слова («в», «та», «до») на телефоні не лишаються самі наприкінці рядка
function kvWords(text) { return escapeHTML(text).replace(/(^|[\s(])((?:[а-яіїєґ]{1,2} )+\S+)/gi, '$1<span class="kv-w">$2</span>'); }
// Назва з рискою — «суть| решта»: на телефоні решта дрібнішим рядком нижче (кома перед нею там зайва)
function kvName(text) {
  const cut = text.indexOf('|'), m = cut < 0 ? null : text.slice(cut + 1).match(/^([\s,]*)([^]*)$/);
  return `<span>${kvWords(cut < 0 ? text : text.slice(0, cut))}</span>${m ? `<span class="kv-x"><i>${m[1]}</i>${kvWords(m[2])}</span>` : ''}`;
}
// Як часто це роблять: на комп'ютері — окрема графа, на телефоні — рядок під пунктом. Ціна нуль — роботи немає:
// пишемо лише «Відсутнє», де так у кошторисі. Немає чого писати — риска (на телефоні — нічого)
const KV_CAL = '<svg viewBox="2 1.5 20 20.5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3.5"/><path d="M3.5 10.3h17M8.3 2.8v4M15.7 2.8v4"/></svg>';
function kvOften(f, v) {
  const text = v ? f.often : f.none;
  return text ? `<td class="kv-p">${v ? KV_CAL : ''}<span>${escapeHTML(text).replace(/(^|\s)(\d+|[а-яіїєґ]{1,2}) /gi, '$1$2\u00a0')}</span></td>` : '<td class="kv-p kv-no">—</td>';
}
function kvDoc() {
  const { street, house } = kvHome, n = house.n;
  const nums = (v) => `<td>${kvNum(v)}</td><td>${kvNum(kvTax(v))}</td><td>${kvNum(kvFull(v))}</td>`;
  const total = (name, v, cls) => `<tr class="${cls}"><td></td><th scope="row" colspan="2">${name}</th>${nums(v)}</tr>`;
  let k = 0, group = '';
  const rows = kvData.form.map((f, i) => {
    if (f.kind === 'title') return `${i ? '</tbody><tbody>' : ''}<tr class="kv-t"><th colspan="6" scope="rowgroup">${escapeHTML(f.num)} ${kvName(f.name)}</th></tr>`;
    const name = `<td>${escapeHTML(f.num)}</td><th scope="row">${kvName(f.name)}${f.list.length ? `<ul>${f.list.map(x => `<li>${kvWords(x)}</li>`).join('')}</ul>` : ''}</th>`;
    // Риска на початку: рядок повторює назву розділу — на телефоні його немає. Рядки інших підзаголовків там із відступом
    if (f.kind === 'group') {
      const again = f.name[0] === '|';
      group = again ? '' : f.num;
      return `<tr class="kv-gr${again ? ' kv-again' : ''}">${name}<td></td><td></td><td></td><td></td></tr>`;
    }
    const v = n.rows[k++], sub = group && f.num.indexOf(group) === 0;
    return `<tr class="kv-i${sub ? ' kv-sub' : ''}${v ? '' : ' kv-0'}">${name}${kvOften(f, v)}${nums(v)}</tr>`;
  }).join('');
  return `<table><caption>${escapeHTML(`${street.name}, ${house.no}`)}<small>гривень за 1\u00a0м², разом з\u00a0податком</small></caption><thead><tr><th scope="col">№</th><th scope="col">Складова послуги</th><th scope="col">Періодичність виконання (надання) робіт (послуг)</th><th scope="col">Гривень за 1\u00a0м² загальної площі житлового або нежитлового приміщення</th><th scope="col">Податок</th><th scope="col">Разом з\u00a0податком</th></tr></thead>`
    + `<tbody>${rows}</tbody><tbody class="kv-sums">${total('Разом', n.sum, 'kv-r')}${total('Винагорода управителя', n.fee, 'kv-r')}${total('ВСЬОГО', n.all, 'kv-all')}${n.low ? total('ВСЬОГО для 1 поверху', n.low, 'kv-r') : ''}</tbody></table>`
    + `<button type="button" class="ku-cl kv-cl" onclick="kvToggle(false)">Згорнути${KU_CHEVRON}</button>`;
}

// ---- Дії ----
function kvDraw() { const box = document.getElementById('kv-b'); if (box) box.innerHTML = kvBody(); }
function kvPut(id, html) { const box = document.getElementById(id); if (box) box.innerHTML = html; }
// Картку видно цілою; не вміщається — з її початку
function kvBring() {
  const box = document.querySelector('.ku-ww.kv.ku-wo');
  if (box) kuBring(box, box.offsetHeight > innerHeight - 110 ? 'start' : 'nearest', true);
}
function kvSearch(text) { kvText = text; kvPick = null; kvPut('kv-l', kvList()); }
// Enter у пошуку: один такий будинок — обираємо його
function kvEnter(e) {
  if (e.key !== 'Enter') return;
  const q = kvQuery(kvText), found = [];
  if (q.house) kvStreets(q).forEach(st => kvHouses(st, q).forEach(h => found.push({ st, h })));
  const same = found.filter(f => f.h.find === q.house), one = same.length === 1 ? same[0] : found.length === 1 ? found[0] : null;
  if (one) kvChoose(kvData.streets.indexOf(one.st), one.st.houses.indexOf(one.h)); else e.target.blur();
}
function kvOpenStreet(i) { kvPick = kvData.streets[i] || null; kvText = ''; kvDraw(); kvBring(); }
function kvChoose(i, j) {
  const street = kvData.streets[i], house = street.houses[j];
  // Інша адреса — інша квартира: площу вводять заново. Обрали той самий будинок — площа лишається
  if (kvSizeOf !== house) kvSize = '';
  kvSizeOf = house;
  kvHome = { street, house };
  kvText = ''; kvPick = null; kvMore = false;
  kvSave(); kvDraw(); kvBring();
  // На комп'ютері курсор одразу в площі; на телефоні клавіатура сама не вискакує
  const m = document.getElementById('kv-m');
  if (m && !kvSize && matchMedia('(hover:hover) and (pointer:fine)').matches) m.focus({ preventScroll: true });
}
function kvChange() { kvHome = null; kvPick = null; kvText = ''; kvMore = false; kvDraw(); kvBring(); }
function kvResize(text) {
  kvSize = text.trim();
  const m = document.getElementById('kv-m');
  if (m) m.classList.toggle('kv-bad', !!kvSize && !kvArea(kvSize));
  kvPut('kv-sum', kvSum());
  kvSave();
}
function kvToggle(open) {
  kvMore = open;
  const doc = document.getElementById('kv-doc'), btn = document.getElementById('kv-more');
  if (!doc || !btn) return;
  doc.classList.toggle('on', open);
  btn.setAttribute('aria-expanded', open);
  if (open) kuBring(btn, 'start', true); else kuBring(btn, 'center');
}
function kvSave() { mySet(KV_KEY, { a: kvHome ? [kvHome.street.name, kvHome.house.no] : null, m: kvArea(kvSize) ? kvSize : '' }); }
function kvRestore() {
  const v = myGet(KV_KEY, null) || {}, a = Array.isArray(v.a) ? v.a : [], street = kvData.streets.find(st => st.name === a[0]), house = street && street.houses.find(h => h.no === a[1]);
  if (!house) return;
  kvHome = { street, house };
  kvSizeOf = house;
  if (kvArea(v.m)) kvSize = String(v.m);
}

// ---- Дані ----
function kvParse(raw) {
  const str = (v) => v == null ? '' : String(v).trim(), list = (v) => (Array.isArray(v) ? v : []).filter(Boolean);
  const source = str(raw && raw.source);
  const form = list(raw && raw.form).map(f => {
    const kind = ['title', 'group', 'row'].find(k => f[k]);
    return kind && { kind, name: str(f[kind]), num: str(f.num), list: list(f.list).map(str), often: str(f.often), none: str(f.none) };
  }).filter(Boolean);
  const rows = form.filter(f => f.kind === 'row').length;
  const streets = list(raw && raw.streets).map(st => {
    const name = str(st.name), old = str(st.old), short = name.replace(/^вул\.\s*/, ''), words = (t) => smFold(t).split(/[\s.]+/).filter(Boolean);
    const houses = Object.keys(st.houses || {}).map(no => {
      const v = list(st.houses[no].map(x => typeof x === 'number' && x >= 0 ? { v: Math.round(x * 1e4) } : null)).map(x => x.v);
      // Чисел менше, ніж рядків у бланку, — будинок не показуємо: зсунуті числа гірші, ніж жодних
      return (v.length === rows + 3 || v.length === rows + 4) && { no, find: smFold(no), n: { rows: v.slice(0, rows), sum: v[rows], fee: v[rows + 1], all: v[rows + 2], low: v[rows + 3] || 0 } };
    }).filter(Boolean).sort((a, b) => parseInt(a.no, 10) - parseInt(b.no, 10) || (a.no < b.no ? -1 : 1));
    return { name, old, short, find: words(`${short} ${old}`), also: words(str(st.also)), houses };
  }).filter(st => st.name && st.houses.length);
  return { form, tax: Number(raw && raw.tax) || 0, from: str(raw && raw.from), source: /^https:\/\//.test(source) ? source : '', streets };
}
// Файл лежить не текстом — тут повертаємо його до ладу
function kvOpen(buf) {
  const b = new Uint8Array(buf); let k = 20251225;
  for (let i = 0; i < b.length; i++) { k = (Math.imul(k, 1103515245) + 12345) & 0x7fffffff; b[i] ^= k >> 16; }
  return JSON.parse(new TextDecoder().decode(b));
}
async function kvLoad() {
  if (kvFail) { kvFail = false; kvDraw(); }
  try {
    const res = await fetch('./data/kv.bin?v=' + Date.now());
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = kvParse(kvOpen(await res.arrayBuffer()));
    if (!data.streets.length || !data.tax) throw new Error('у файлі немає жодного будинку');
    if (kvData) return;
    kvData = data;
    kvRestore();
    kvDraw();
    kvBring();
  } catch (e) { logSectionError('кошторис будинку', e); if (!kvData) { kvFail = true; kvDraw(); } }
}
// Картку розгорнули (kuWaysToggle у komunalni.js): дані вантажимо один раз
function kvShow() { kvMore = false; kvPick = null; kvText = ''; if (kvData) kvDraw(); else kvLoad(); }
