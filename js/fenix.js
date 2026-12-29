// Розділ «ФЕНІКС» — ревізія 29.12.2026 («давай» на звіт): картка відкривається вікном із кнопкою «Маю інформацію»,
// «Кожне ім’я важливе» (кому написати, щоб розмістити анкету), «Куди звернутися рідним», «Повернулися додому», легкі копії знімків; зникла мережа — список лишається.
// Для всіх — з 29.12.2026. Стоїть перед app.js: той бачить (FX), що файл на місці, і віддає сюди малювання. Вигляд — css/fenix.css.
// Дані: data/phoenix.yaml. Нове ім'я з active: true — це сповіщення підписникам. Повернувся додому: active: false
// і returned: "30.12.2026" — лише за згодою рідних.

const FX_BOX = 'phoenix-list-content', FX_TG = 'https://t.me/Anastasia_Krasulia';
const fxWrite = text => escapeHTML(`${FX_TG}?text=${encodeURIComponent(text)}`); // Telegram відкриється з готовим листом
let fxItems = null, fxHome = [];     // анкети й ті, хто повернувся; null — ще не завантажились
let fxDown = false, fxFresh = 0;     // файл не відповів; скільки анкет додали з минулого заходу

// «13.03.25» → «13.03.2025»; слова («у полоні») лишаються словами
function fxDate(v) {
  const s = v instanceof Date ? v.toISOString() : ogClean(v), iso = /^(\d{4})-(\d\d)-(\d\d)/.exec(s), m = iso ? [0, iso[3], iso[2], iso[1]] : /^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4}|\d\d)$/.exec(s);
  return m ? `${m[1].padStart(2, '0')}.${m[2].padStart(2, '0')}.${m[3].length > 2 ? m[3] : (m[3] > '40' ? '19' : '20') + m[3]}` : s;
}
function fxTake(x) {
  const own = ogClean(x.name), name = (PHOENIX_NAMES[own] || own).replace(/\s+/g, ' '), she = /[іїв]вна$/i.test(name), captive = isPhoenixCaptive(x), gone = fxDate(x.date_missing);
  return { name, callsign: ogClean(x.callsign), dob: fxDate(x.dob), gone: /\d/.test(gone) ? gone : '', captive, status: x.status, date_missing: x.date_missing,
    born: she ? 'Народилася' : 'Народився', state: captive ? 'У полоні' : she ? 'Зникла безвісти' : 'Зник безвісти', since: captive ? 'У полоні з' : she ? 'Зникла' : 'Зник',
    photos: (Array.isArray(x.photos) ? x.photos : []).map(ogClean).filter(Boolean).map(u => getDriveImageUrl(u)), back: fxDate(x.returned), isNewItem: !!x.isNewItem };
}

// ===== Картки =====
function fxCardHtml(x, i) {
  const id = 'man' + i, n = x.photos.length;
  ogItems.set(id, { kind: 'man', item: x });
  const pic = n ? `${ogIcon('user')}<img class="og-bg" alt="" src="${escapeHTML(x.photos[0])}" loading="lazy" decoding="async"><img alt="" src="${escapeHTML(x.photos[0])}" loading="lazy" decoding="async">${n > 1 ? `<span class="og-count">${ogIcon('photo')}${n}</span>` : ''}` : `${ogIcon('user')}<small>Фото відсутнє</small>`;
  const row = (label, value) => (value ? `<dt>${label}:</dt><dd>${escapeHTML(value)}</dd>` : '');
  return `<article class="nb nb-man fx-man"><div class="nb-face">${pic}</div><div class="nb-man-b"><span class="og-src">${x.state}</span><h3>${escapeHTML(x.name)}${x.isNewItem ? NEW_BADGE_HTML : ''}</h3>${x.callsign ? `<span class="nb-sign">Позивний: «${escapeHTML(x.callsign)}»</span>` : ''}<dl>${row(x.born, x.dob)}${row(x.since, x.gone)}</dl><span class="fx-go">Докладніше${ogIcon('next')}</span></div>
    <button type="button" class="fx-open" onclick="ogOpen('${id}',this)" aria-haspopup="dialog" aria-label="Відкрити анкету: ${escapeHTML(x.name)}"></button></article>`;
}
function fxGroupHtml(title, sub, list) {
  return list.length ? `<div class="nb-head"><b>${title} · ${list.length}</b>${sub ? `<span>${sub}</span>` : ''}</div><div class="nb-people">${list.map(x => fxCardHtml(x, fxItems.indexOf(x))).join('')}</div>` : '';
}
function fxHomeHtml(list) {
  return list.length ? `<div class="nb fx-home"><h3>${ogIcon('home')}<span>Повернулися додому</span></h3><div class="fx-hl">${list.map(x => `<div><b>${escapeHTML(x.name)}</b><small>${escapeHTML(x.back)}</small></div>`).join('')}</div></div>` : '';
}
function fxDraw() {
  const cont = document.getElementById(FX_BOX), box = document.getElementById('phoenix-search-box');
  if (!cont) return;
  fxTop();
  if (box) box.style.display = fxItems && fxItems.length ? 'flex' : 'none';
  if (!fxItems) { if (fxDown) showSectionFailure(FX_BOX, 'loadPhoenixData', 'phoenix'); return; }
  const folded = foldForSearch(phoenixQuery), pick = has => [fxItems.filter(x => has(x, folded)), fxHome.filter(x => has(x, folded))];
  let [found, home] = folded ? pick(phoenixStartsWith) : [fxItems, fxHome], wide = false;
  if (folded && !found.length && !home.length) { [found, home] = pick(phoenixMatches); wide = found.length > 0; }
  const html = folded && !found.length && !home.length
    ? `<div class="phoenix-nores"><div class="phoenix-nores-ico">${ogIcon('search')}</div><div class="phoenix-nores-title">Нікого не знайдено</div><div class="phoenix-nores-sub">За запитом «${escapeHTML(phoenixQuery.trim())}» збігів немає. Спробуйте ввести лише початок прізвища.</div><button type="button" class="phoenix-nores-btn" onclick="clearPhoenixSearch()">Показати всіх</button></div>`
    : (folded && found.length ? `<div class="phoenix-found">Знайдено: <b>${found.length}</b> з ${fxItems.length}${wide ? ' <span class="phoenix-found-note">(за прізвищем збігів немає — шукали в імені)</span>' : ''}</div>` : '')
      + fxHomeHtml(home) + fxGroupHtml('У полоні', 'їх знайшли, чекаємо на повернення додому', found.filter(x => x.captive)) + fxGroupHtml('Зниклі безвісти', '', found.filter(x => !x.captive))
      + (fxItems.length ? '' : nxEmpty('search', 'Актуальної інформації немає'));
  if (dataChanged('render_phoenix', html)) cont.innerHTML = html;
}

// ===== Вікно анкети =====
if (typeof OG_VIEWS !== 'undefined' && typeof NX_RGB !== 'undefined') {
  OG_COLORS.man = NX_RGB['alert-phoenix'];
  OG_VIEWS.man = x => ({
    color: 'man', photos: x.photos, cls: 'og-wf fx-w', title: x.name, price: '', text: '', foot: '', top: `<span class="og-src">${ogIcon('user')}${x.state}</span>`,
    under: x.callsign ? `<span class="nb-sign">Позивний: «${escapeHTML(x.callsign)}»</span>` : '', facts: ogFactsHtml([[x.born, x.dob, 'week'], [x.since, x.gone, 'time']]),
    calls: `<a class="og-call" href="${fxWrite(`Вітаю! Маю інформацію про людину з розділу «ФЕНІКС»: ${x.name}.\n\n`)}" target="_blank" rel="noopener">${ogIcon('send')}<span>Маю інформацію</span></a>`
  });
}

// ===== Верх розділу: як додати анкету і куди звернутися рідним =====
// Без кнопки (29.12.2026: «чтобы добавить надо написать человеку, который проверит, все запишет»): анкету додає людина,
// якій пишуть у Telegram; посилання відкриває розмову з готовим листом (FX_ASK)
// Телефони — з офіційних пам'яток (Омбудсман, Міноборони, МВС; звірено 29.12.2026)
const FX_SOS = [
  ['102', '102', 'Поліція', 'заява про зникнення, зразок ДНК'],
  ['1698', '16 98', 'Уповноважений з питань зниклих безвісти', 'реєстр, витяг, допомога родині'],
  ['1648', '16 48', 'Національне інформаційне бюро', 'чи підтверджено полон'],
  ['0800300529', '0 800 300 529', 'Координаційний штаб', 'полонені та обміни'],
  ['0983211121', '098 321 11 21', 'Об’єднаний центр при СБУ', 'пошук полонених і зниклих'],
  ['0800300155', '0 800 300 155', 'Червоний Хрест', 'міжнародний розшук']
];
const FX_ASK = 'Вітаю! Прошу додати анкету в розділ «ФЕНІКС».\n\nПрізвище, ім’я, по батькові: \nДата народження: \nКоли зник: \nПозивний (за бажанням): \nКим я доводжуся: \n\nФото надішлю наступним повідомленням — без військової форми, номера частини та місця.';
function fxTop() {
  const top = document.querySelector('#alert-phoenix>div:first-child');
  if (!top || top.dataset.fx) return;
  top.dataset.fx = '1'; top.className = 'fx-top'; top.removeAttribute('style');
  top.innerHTML = `<p class="nb-note">Зниклі безвісти герої нашого міста.<br>Анкети — за згодою рідних.</p>
    <div class="nb fx-how"><i class="fx-hi" aria-hidden="true">${ogIcon('user')}</i><h3>Кожне ім’я важливе</h3><p>Щоб розмістити анкету, напишіть нам.</p>
      <a href="${fxWrite(FX_ASK)}" target="_blank" rel="noopener">${ogIcon('send')}<span>@${FX_TG.split('/').pop()}</span></a></div>
    <details class="nb nb-rules fx-sos"><summary>${ogIcon('phone')}<span>Куди звернутися рідним</span>${ogIcon('down')}</summary>
      <div class="fx-tels">${FX_SOS.map(t => `<a href="tel:${t[0]}"><span><b>${t[2]}</b><small>${t[3]}</small></span><i>${t[1]}</i></a>`).join('')}</div>
      <p class="fx-warn">${ogIcon('alert')}<span><b>Обережно, шахраї.</b> Гроші за «місце у списку на обмін» чи «новини з полону» просять лише вони. Допомога держави безкоштовна.</span></p></details>`;
}
// Розділ щоразу відкривається спочатку: повний список, підказка згорнута, нові анкети вважаємо побаченими
function fxReset() {
  const input = document.getElementById('phoenix-search'), x = document.getElementById('phoenix-search-clear'), sos = document.querySelector('.fx-sos');
  clearTimeout(phoenixSearchTimer);
  if (input) input.value = '';
  if (x) x.style.display = 'none';
  if (sos) sos.open = false;
  if (phoenixQuery) { phoenixQuery = ''; fxDraw(); }
  if (fxFresh) { fxFresh = 0; syncTileHome(); }
}

// ===== Плитка головної: скільки людей — рядком, у куті — лише нові анкети =====
const fxPill = () => (fxFresh ? tileBadge('+' + fxFresh, `Нових анкет: ${fxFresh}`) : '');
function fxTile() {
  const box = document.querySelector('#tile-home .th-tile[data-tab="alert-phoenix"] .th-d');
  if (!box || !fxItems) return;
  const held = fxItems.filter(x => x.captive).length, lost = fxItems.length - held;
  const html = [lost ? `<span>${lost} ${pluralUk(lost, 'зниклий', 'зниклі', 'зниклих')}</span>` : '', held ? `<span>${held} у полоні</span>` : ''].filter(Boolean).join('<i> · </i>') || 'Розшук людей';
  if (box.dataset.now !== html) { box.dataset.now = html; box.innerHTML = html; box.classList.add('fx-tl'); }
  syncTileHome();
}

// ===== Завантаження: три спроби; показаний список при збої лишається =====
async function fxLoad() {
  if (!yamlReady('phoenix', fxLoad, () => { fxDown = true; fxDraw(); })) return;
  try {
    const data = jsyaml.load(await fetchCachedText('./data/phoenix.yaml', 'phoenix')) || {}, list = (Array.isArray(data.phoenix) ? data.phoenix : []).filter(x => x && ogClean(x.name));
    const live = list.filter(x => x.active !== false);
    // Уточнили дату чи статус — це та сама людина, не нова анкета
    const names = [...(readSeenSet('phoenix') || [])].map(k => k.split('|')[0]);
    markNewItems(live, 'phoenix').forEach(x => { if (x.isNewItem && names.indexOf(String(x.name).trim().slice(0, 80)) >= 0) x.isNewItem = false; });
    checkNotification('phoenix', live);
    fxHome = list.filter(x => ogClean(x.returned)).map(fxTake).sort((a, b) => fxOrder(b.back).localeCompare(fxOrder(a.back)));
    fxItems = allPhoenixItems = live.filter(x => !ogClean(x.returned)).map(fxTake).sort(comparePhoenixByName); // за абеткою
    fxFresh = fxItems.filter(x => x.isNewItem).length; fxDown = false;
    updateTabCount('phoenix-tab-count', fxItems.length);
  } catch (e) { logSectionError('ФЕНІКС', e); fxDown = true; if (!fxItems) invalidateRender('render_phoenix'); }
  fxDraw(); fxTile();
}
const fxOrder = d => d.split('.').reverse().join('-');
