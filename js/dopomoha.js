// Розділ «Допомога ЗСУ» — ревізія 29.12.2026 («давай» на одинадцять пунктів): велика кнопка «Підтримати», обидві картки,
// «Поділитися збором», зібрані збори не зникають, звіти волонтерів приходять із Telegram самі. Поки що бета: файл
// вантажиться лише з ?tiles=1 (index.html, поруч із rozdily.js), решта бачить розділ, як було. Стоїть перед app.js:
// той бачить (ZS), що файл на місці, і віддає сюди малювання. Вигляд — css/dopomoha.css.
// Дані: data/zsu.yaml (збори — «Адмінка ВО» додає й оновлює їх із дописів каналу, server/src/zbory.js) і /public/zsu
// (звіти, той самий сервер). Новий запис з active: true — це сповіщення підписникам «Новий збір».

function zsOn() { return document.documentElement.classList.contains('beta-mode'); }

const ZS_API = 'https://dopysy-scheduler.dopysy-scheduler.workers.dev/public/zsu', ZS_PAGE = 'https://vilnohirsk.online/#volunteers';
const ZS_BOX = 'volunteers-list-content';
let zsItems = null;                  // збори з файлу; null — ще не завантажились
let zsDown = false, zsWait = false;  // файл не відповів; вікно про збір чекає на дані
let zsNews = [], zsAsked = 0;        // звіти волонтерів; коли питали сервер

// Гривні з файлу: 25400.50 і "25 400,50 грн" — це 25 400 (раніше виходило 2 540 050). Те саме правило — у zbory.js
function zsSum(v) {
  const m = /\d{1,3}(?:[ \u00a0\u202f.,]\d{3})+(?!\d)|\d+/.exec(String(v == null ? '' : v));
  return m ? +m[0].replace(/\D/g, '') : 0;
}
const zsMoney = n => n.toLocaleString('uk-UA') + '\u00a0₴';
const zsOpen = () => !!document.querySelector('#alert-volunteers.active');
const zsStore = (key, value) => { try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch (e) { return null; } return null; };
// «7 листопада»; торішнє — з роком
function zsDate(iso) {
  const p = iso.split('-');
  return +p[2] + ' ' + UA_MONTHS_GENITIVE[p[1] - 1] + (p[0] === getKyivDateISO().slice(0, 4) ? '' : ' ' + p[0]);
}

function zsTake(list) {
  return list.filter(x => x && ogClean(x.title)).map(x => {
    const goal = zsSum(x.goal), got = zsSum(x.collected), url = ogClean(x.jar_url);
    const day = /^\d{4}-\d{2}-\d{2}/.exec(x.closed instanceof Date ? x.closed.toISOString() : ogClean(x.closed));
    return { title: ogClean(x.title), text: ogClean(x.description), jar: /^https?:\/\//i.test(url) ? url : '', cards: [[ogClean(x.card_number), ''], [ogClean(x.card_privat), 'Картка ПриватБанку']].filter(c => c[0]),
      goal, got, pct: goal ? Math.min(Math.floor(got / goal * 100), 100) : 0, full: goal > 0 && got >= goal,
      live: x.active !== false, closed: day ? day[0] : '', fresh: !!x.isNewItem };
  });
}
// Збір — той самий, поки ті самі банка й ціль (банку волонтери беруть і для наступного збору)
const zsKey = x => (x.jar || (x.cards[0] || [x.title])[0]) + '|' + x.goal;
const zsFind = el => (zsItems || []).filter(x => zsKey(x) === el.dataset.zs)[0];

// ===== Картки =====
function zsBarHtml(x) {
  if (!x.goal) return x.got ? `<div class="zs-sum"><span>Зібрано <b>${zsMoney(x.got)}</b></span></div>` : '';
  return `<div class="nb-bar" role="img" aria-label="Зібрано ${x.pct}%"><i style="width:${x.pct}%"></i></div>
    <div class="zs-sum"><span>Зібрано <b>${zsMoney(x.got)}</b> із ${zsMoney(x.goal)}</span><i>${x.pct}&nbsp;%</i></div>`;
}
function zsPayHtml(x) { return x.jar ? `<a class="zs-pay" href="${escapeHTML(x.jar)}" target="_blank" rel="noopener" data-zs="${escapeHTML(zsKey(x))}" onclick="zsPaid(this)">${ogIcon('heart')}Підтримати</a>` : ''; }
// Натиснули рядок — номер скопійовано
function zsReqHtml(card) {
  const plain = card[0].replace(/[^A-Za-z0-9]/g, ''), shown = /^\d{16}$/.test(plain) ? plain.replace(/\d{4}(?=\d)/g, '$& ') : card[0];
  const name = card[1] || (/^UA/i.test(plain) ? 'Рахунок IBAN' : /^(487410|444111|537541)/.test(plain) ? 'Картка monobank' : 'Номер картки');
  return `<button type="button" class="zs-req" data-card="${escapeHTML(plain)}" onclick="zsCopy(this)" aria-label="${name} ${escapeHTML(shown)} — скопіювати">${ogIcon('card')}<span><small>${name}</small><b>${escapeHTML(shown)}</b></span>${ogIcon('copy')}</button>`;
}
function zsCardHtml(x) {
  return `<article class="nb zs-card${x.full || x.jar ? '' : ' zs-nopay'}"><div class="zs-a"><h3>${ogIcon('heart')}<span>${escapeHTML(x.title)}${x.fresh ? NEW_BADGE_HTML : ''}</span></h3>
      <div class="zs-text">${x.text ? nl2br(x.text) : 'Підтримайте наших захисників!'}</div></div>
    <div class="zs-m">${zsBarHtml(x)}</div>
    ${x.full ? `<div class="zs-full">${ogIcon('check')}Ціль зібрано, дякуємо!</div>` : `${zsPayHtml(x)}<div class="zs-row">${x.cards.map(zsReqHtml).join('')}
      <button type="button" class="nb-btn zs-share" data-zs="${escapeHTML(zsKey(x))}" onclick="zsShare(this)">${ogIcon('share')}Поділитися збором</button></div>`}</article>`;
}
function zsThanksHtml(list) {
  return list.length ? `<div class="nb zs-past"><h3>${ogIcon('check')}<span>Зібрали, дякуємо!</span></h3><div class="zs-pl">${list.map(x =>
    `<div><b>${escapeHTML(x.title)}</b><span>${x.goal || x.got ? zsMoney(x.goal || x.got) : ''}</span><small>${zsDate(x.closed)}</small></div>`).join('')}</div></div>` : '';
}
function zsDraw() {
  const box = document.getElementById(ZS_BOX);
  if (!box) return;
  const live = (zsItems || []).filter(x => x.live), past = (zsItems || []).filter(x => !x.live && x.closed).sort((a, b) => (a.closed < b.closed ? 1 : -1)).slice(0, 6);
  const top = !zsItems ? (zsDown ? nxZsuFail() : '<div class="empty-msg">Завантаження зборів...</div>')
    : live.length ? `<div class="zs-live">${live.map(zsCardHtml).join('')}</div>` : '<div class="nb zs-none">Активних зборів зараз немає</div>';
  const html = top + zsThanksHtml(past) + zsNewsHtml() + (zsItems ? `<div class="nb zs-ask">${NX_ZSU_ASK}</div>` : '');
  if (dataChanged('render_zsu', html)) box.innerHTML = html;
  if (zsOpen()) zsMark(live, Date.now()); // збір бачать у самому розділі — вікно найближчими днями зайве
}

// ===== Завантаження: три спроби, як і в решти розділів =====
async function zsLoad(opts) {
  if (!yamlReady('zsu', () => zsLoad(opts), () => { zsDown = true; zsDraw(); })) return;
  if (opts && opts.forceRefresh && memoryDataCache.zsu) memoryDataCache.zsu.time = 0;
  if (zsOpen()) zsAsk();
  try {
    const data = jsyaml.load(await fetchCachedText('./data/zsu.yaml', 'zsu')) || {}, list = Array.isArray(data.volunteers) ? data.volunteers : [];
    const active = list.filter(x => x && x.active !== false && ogClean(x.title));
    markNewItems(active, 'volunteers'); checkNotification('volunteers', active);
    zsItems = zsTake(list); zsDown = false;
    updateZsuTabIndicator(zsLive()); // лише ті, де ще збирають
  } catch (e) { logSectionError('збори ЗСУ', e); zsDown = true; if (!zsItems) invalidateRender('render_zsu'); }
  zsDraw(); zsTile();
  if (zsWait && zsItems) { zsWait = false; zsWindow(); }
}
// Плитка головної: на що збирають — рядком, скільки вже є — значком у куті (його просить app.js); зборів кілька — їх число
const zsLive = () => (zsItems || []).filter(x => x.live && !x.full);
function zsTile() {
  const box = document.querySelector('#tile-home .th-tile[data-tab="alert-volunteers"] .th-d'), list = zsLive();
  if (!box || !zsItems) return;
  const html = list.length ? `<span class="zs-tl">${escapeHTML(list[0].title)}${list.length > 1 ? ` та ще ${list.length - 1}` : ''}</span>` : 'Звіти волонтерів';
  if (box.dataset.now !== html) { box.dataset.now = html; box.innerHTML = html; }
  box.closest('.th-tile').classList.toggle('zs-low', !!list.length && box.offsetHeight > 18); // назва збору у два рядки — текст трохи нижче, щоб значок у куті його не торкався
  syncTileHome();
}
function zsPill() {
  const list = zsLive();
  if (list.length > 1) return tileBadge(String(list.length), `Активних зборів: ${list.length}`);
  return list.length && list[0].goal ? tileBadge(`${list[0].pct}&nbsp;%`, `Зібрано ${list[0].pct}%`) : '';
}

// ===== Дії =====
function zsCopy(btn) {
  const small = btn.querySelector('small'), was = small.dataset.was || (small.dataset.was = small.textContent);
  const done = () => { btn.classList.add('zs-ok'); small.textContent = 'Скопійовано'; clearTimeout(btn.zsTimer); btn.zsTimer = setTimeout(() => { btn.classList.remove('zs-ok'); small.textContent = was; }, 2500); };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(btn.dataset.card).then(done).catch(() => fallbackCopyText(btn.dataset.card, done));
  else fallbackCopyText(btn.dataset.card, done);
}
// Телефон — свій список: Viber, Telegram, Messenger…; де його немає (комп'ютер) — копіюємо текст
async function zsShare(btn) {
  const x = zsFind(btn);
  if (!x) return;
  const how = x.goal ? (x.got ? ` — зібрано ${zsMoney(x.got)} із ${zsMoney(x.goal)}` : `, ціль — ${zsMoney(x.goal)}`) : '';
  const text = `Збір «${x.title}»${how}.\n${x.jar ? `Підтримати: ${x.jar}\n` : ''}Докладніше: ${ZS_PAGE}`;
  if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  const done = () => showToast('Текст про збір скопійовано — надішліть його друзям', 'success');
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopyText(text, done));
  else fallbackCopyText(text, done);
}

// ===== Вікно про збір на головній =====
// Новий збір — одразу, далі раз на три дні; хто натиснув «Підтримати» — того більше не турбуємо
const ZS_PAUSE = 3 * 864e5;
function zsMarks() { try { return JSON.parse(zsStore('zs_seen') || '{}') || {}; } catch (e) { return {}; } }
function zsMark(items, value) {
  const all = zsMarks(), was = JSON.stringify(all);
  items.forEach(x => { if (all[zsKey(x)] !== 'done') all[zsKey(x)] = value; });
  if (JSON.stringify(all) !== was) zsStore('zs_seen', JSON.stringify(all));
}
function zsPaid(el) {
  const x = zsFind(el);
  if (x) zsMark([x], 'done');
  if (el.closest('#daily-zsu-modal')) setTimeout(() => closeModalForm(null, 'daily-zsu-modal'), 300);
}
// Кличе app.js за півтори секунди після відкриття сайту
function zsWindow() {
  if (!zsItems) { zsWait = true; return; }
  // Людина вже щось відкрила — не закриваємо собою: покажемося, коли повернеться на головну
  if ((pushCame && pushWait) || document.documentElement.classList.contains('section-open') || document.querySelector('.custom-modal-overlay.active')) { setTimeout(zsWindow, 1500); return; }
  const seen = zsMarks(), now = Date.now();
  const list = zsItems.filter(x => { const t = seen[zsKey(x)]; return x.live && !x.full && x.jar && t !== 'done' && !(t > now - ZS_PAUSE); });
  if (!list.length) return;
  document.getElementById('daily-zsu-content').innerHTML = `<h3 class="form-title">${ogIcon('heart')}<span>${list.length > 1 ? 'Активні збори' : 'Активний збір'}</span></h3><div class="nb-scroll">${list.map(x =>
    `<article class="nb"><h3>${escapeHTML(x.title)}</h3>${x.text ? `<div class="zs-text">${nl2br(x.text)}</div>` : ''}${zsBarHtml(x)}${zsPayHtml(x)}</article>`).join('')}</div>
    <button type="button" class="nb-btn" onclick="closeModalForm(null, 'daily-zsu-modal')">Повернутися до сайту</button>`;
  document.getElementById('daily-zsu-modal').classList.add('active'); document.body.style.overflow = 'hidden';
  zsMark(list, now);
}

// ===== Звіти волонтерів — останні дописи каналу =====
function zsAgo(at) {
  const p = {};
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(at)).forEach(x => { p[x.type] = x.value; });
  const iso = p.year + '-' + p.month + '-' + p.day;
  return iso === getKyivDateISO() ? 'Сьогодні' : zsDate(iso);
}
function zsTextHtml(text) { // з розмітки допису — лише жирне й посилання
  return String(text).trim().split(/\n\s*\n/).map(p => `<p>${escapeHTML(p.trim()).replace(/&lt;(\/?)b&gt;/g, '<$1b>')
    .replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)»]/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`).replace(/\n/g, '<br>')}</p>`).join('');
}
if (typeof OG_VIEWS !== 'undefined') {
  OG_COLORS.report = NX_RGB['alert-volunteers'];
  OG_VIEWS.report = item => ({
    color: 'report', photos: item.photos, cls: 'og-wf', title: item.title, under: '', price: '', text: zsTextHtml(item.text), facts: '', calls: '',
    top: `<span class="og-src">${ogIcon('heart')}${escapeHTML(zsAgo(item.at))}</span>`,
    foot: `<a class="zs-tg" href="https://t.me/volnogorsk/${item.id}" target="_blank" rel="noopener">${ogIcon('send')}${item.video ? 'Дивитися відео в Telegram' : 'Відкрити в Telegram'}</a>`
  });
}
function zsNewsHtml() {
  return zsNews.length ? `<h3 class="zs-h">Звіти волонтерів</h3><div class="og-g og-gf zs-n">${zsNews.map(x => {
    const item = { id: x.id, at: x.at, title: x.title.replace(/^[^\p{L}\p{N}«"„(#]+/u, '') || x.title, text: x.text, photos: x.photos, video: x.video }, id = 'report' + x.id;
    ogItems.set(id, { kind: 'report', item });
    return ogPicCard(id, { kind: 'report', icon: 'heart', photos: item.photos, src: zsAgo(x.at), by: x.video ? 'відео' : '', name: item.title, more: '', go: 'Читати', cls: 'og-cs' });
  }).join('')}</div>` : '';
}
function zsNewsTake(d) {
  if (!d || !Array.isArray(d.reports)) return false;
  zsNews = d.reports.filter(x => x && x.id > 0 && x.at > 0 && x.title && typeof x.text === 'string')
    .map(x => ({ id: +x.id, at: +x.at, title: String(x.title), text: x.text, video: !!x.video, photos: (Array.isArray(x.photos) ? x.photos : []).filter(u => /^https:\/\//.test(u)) }));
  return true;
}
// Лише коли розділ відкрили: на головній сервер не турбуємо. Не відповів — лишається те, що було; зборам це не заважає
function zsAsk() {
  if (!zsAsked) { try { zsNewsTake(JSON.parse(zsStore('zs_reports') || 'null')); } catch (e) {} }
  if (Date.now() - zsAsked < 5 * 60e3) return;
  zsAsked = Date.now();
  fetchWithTimeout(ZS_API, {}, 15000).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(d => {
    if (!d || !d.at || !zsNewsTake(d)) throw new Error('порожньо');
    zsStore('zs_reports', JSON.stringify(d)); zsDraw();
  }).catch(e => { zsAsked = Date.now() - 4 * 60e3; logSectionError('звіти волонтерів', e); });
}
