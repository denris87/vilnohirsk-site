// «Бонуси» за звернення в «Проблемах міста» (з 28.12.2026 — поки що лише в беті, ?tiles=1: цей файл і css/bonusy.css
// index.html вантажить тільки там, решта відвідувачів нічого нового не бачить).
// Бали — за опубліковане звернення, вирішену проблему й показане фото «після»; нараховує їх сервер «Адмінки ВО», щойно
// адміністратор змінить стан звернення (server/src/bonus.js). Бали міняють на подарунки — заявка йде адміністраторові в бот.
// Адміністратор сайту (cabIsAdmin) бачить ще й «Налаштування»: обміни, скільки балів за що, подарунки, умови.
// Екрани — усередині розділу: js/problems.js кличе звідси функції bn… і лише там, де бета (prBn).

const BN_API = PR_API.replace(/\/problems$/, '/bonus');
const BN_CAB_RGB = '255,174,40'; // плитка в кабінеті
// Кольори й значки подарунків — ті самі назви, що на сервері (COLORS, ICONS)
const BN_RGB = { green: ['61,255,154', 'Зелений'], pink: ['255,120,190', 'Рожевий'], amber: ['255,176,84', 'Бурштиновий'], violet: ['190,150,255', 'Бузковий'],
  blue: ['86,180,255', 'Блакитний'], gold: ['255,211,90', 'Золотий'], red: ['255,107,120', 'Червоний'], teal: ['45,225,220', 'Бірюзовий'] };
const BN_ICONS = { gift: 'Подарунок', percent: 'Знижка', coffee: 'Кава', cake: 'Торт', crown: 'Корона', ticket: 'Квиток', star: 'Зірка', heart: 'Серце',
  bag: 'Покупка', food: 'Їжа', car: 'Авто', scissors: 'Ножиці' };
const BN_I = {
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
  percent: '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m15 9-6 6"/><path d="M9 9h.01"/><path d="M15 15h.01"/>',
  coffee: '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M6 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/>',
  cake: '<path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8"/><path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1"/><path d="M2 21h20"/><path d="M7 8v3M12 8v3M17 8v3"/><path d="M7 4h.01M12 4h.01M17 4h.01"/>',
  crown: '<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/><path d="M5 21h14"/>',
  ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 17v2M13 11v2"/>',
  star: '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
  heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
  bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  food: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  car: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};
function bnIco(n, s, w) {
  return BN_I[n] ? `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${BN_I[n]}</svg>` : prIco(n, s, w);
}
// Монета з міткою мапи — знак бонусів (малюнок — у css/bonusy.css); у великої — ще й обідок
const bnCoin = (s) => `<i class="bn-coin${s > 26 ? ' l' : ''}" style="width:${s}px;height:${s}px"></i>`;
const bnWord = (n) => pluralUk(Math.abs(n), 'бал', 'бали', 'балів');
const bnRgb = (c) => (BN_RGB[c] || BN_RGB.green)[0];

const BN = {
  shop: null,               // { points, gifts, rules } — для всіх
  mine: null, uid: null,    // { total, log, orders } — рахунок того, хто ввійшов (uid — чий)
  at: 0, job: null, err: '',
  tab: 'gifts',             // gifts | log | set
  swap: null,               // шторка обміну: { id, text, mark, busy, err, done }
  news: null, newsAt: 0,    // шторка «+10 балів» і до якого нарахування її вже показали
  adm: null, admAt: 0, admJob: null, admErr: '', // «Налаштування»: { v, points, gifts, rules, orders }
  pts: null,                // «За що бали», поки не зберегли: { pub: '10', … }
  gift: null,               // чернетка подарунка (екран bngift)
  rule: null,               // умова, яку пишуть: { i, text }; i = -1 — нова
  del: '',                  // що питаємо, чи видалити: 'g:<id>' чи 'r:<номер>'
  old: false,               // виконані обміни розгорнуто
  busy: '',                 // що саме зберігається — кнопки чекають
  top: 0,                   // де були в «Налаштуваннях», коли відкрили подарунок
};
function bnOn() { return document.documentElement.classList.contains('beta-mode'); }
Object.assign(PR_TITLES, { bonus: 'Бонуси', bngift: 'Подарунок' });

// MARK: - Сервер

async function bnPost(path, body, ms) {
  const u = cabUser;
  const send = async (fresh) => {
    const res = await fetchWithTimeout(BN_API + path, { method: 'POST', headers: PR_JSON,
      body: JSON.stringify(Object.assign({ idToken: u ? await u.getIdToken(fresh) : '' }, body)) }, ms || 15000);
    return { ok: res.ok, code: res.status, j: await res.json().catch(() => ({})) };
  };
  const r = await send(false);
  return r.code === 401 && u ? send(true) : r; // ключ входу застарів — ще раз зі свіжим, як prPostAs
}
// Рахунок і подарунки з відповіді сервера (однакові в «моїх», в обміні й у помилці обміну)
function bnTake(j, uid) {
  if (!j || !Array.isArray(j.gifts) || !j.points) return false;
  BN.shop = { points: j.points, gifts: j.gifts, rules: j.rules || [] };
  if (j.mine) { BN.mine = j.mine; BN.uid = uid; }
  BN.at = Date.now(); BN.err = '';
  return true;
}
const bnMine = () => (cabUser && BN.uid === cabUser.uid ? BN.mine : null);

async function bnLoad(force) {
  const u = cabUser, uid = u ? u.uid : '';
  if (BN.uid !== uid && BN.uid !== null) { BN.mine = null; BN.adm = null; BN.pts = null; BN.uid = null; force = true; } // інша людина
  if (BN.job && BN.job.uid === uid) return BN.job;
  if (!force && BN.shop && (!u || bnMine()) && Date.now() - BN.at < 60000) return;
  BN.err = '';
  const job = (async () => {
    try {
      let r = u ? await bnPost('/mine', {}) : null, note = '';
      if (!r || !r.ok) { // без входу — або вхід не прийнято: подарунки покажемо однаково
        if (r) note = r.j.error || 'Не вдалося завантажити ваші бали';
        const res = await fetchWithTimeout(BN_API, {}, 12000);
        const j = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(j.error || `HTTP ${res.status}`);
        r = { j: j };
      }
      if ((cabUser ? cabUser.uid : '') !== uid) return;
      if (!bnTake(r.j, uid)) throw new Error('HTTP 0');
      if (!u) BN.uid = '';
      BN.err = note;
    } catch (e) {
      BN.err = prErrText(e);
      logSectionError('бонуси', e);
    } finally { if (BN.job === job) BN.job = null; }
    bnNews();
    prRenderAll();
  })();
  BN.job = job; job.uid = uid;
  prRenderPage();
  return job;
}

// MARK: - Мапа, кабінет

// Рахунок — ліворуч від «Мапа | Супутник»
function bnTopHtml(base) {
  const m = bnMine(), n = m ? m.total : 0;
  return `<div class="bn-top"><button type="button" class="bn-pill" data-pr="bn-open" aria-label="Бонуси${n ? `: ${n} ${bnWord(n)}` : ''}">${bnCoin(24)}<span>${n ? `<b>${n}</b> <i>${bnWord(n)}</i>` : 'Бонуси'}</span></button>${base}</div>`;
}
// «+10» на «Повідомити про проблему»
function bnPlusHtml() {
  const n = BN.shop ? Number(BN.shop.points.pub) || 0 : 0;
  return n ? `<span class="bn-plus">${bnCoin(18)}+${n}</span>` : '';
}
// Плитка в кабінеті — поруч із «Мої звернення»; немає своїх звернень — на весь рядок
function bnCabTileHtml(wide) {
  const m = bnMine(), n = m ? m.total : 0;
  return `<button type="button" class="kb-tile${wide ? ' kb-wide' : ''}" data-act="view-bonus" style="--rgb:${BN_CAB_RGB}">${bnCoin(26)}<span><b>Бонуси</b><small>${n ? `${n} ${bnWord(n)}` : 'бали за звернення'}</small></span></button>`;
}
// Кабінет відкрили чи щойно ввійшли — свіжий рахунок на плитці
function bnCab() { bnLoad().then(renderCabinet); }
// З кабінету — одразу «Бонуси»; «Назад» — у кабінет (як prOpenMine)
function bnOpenCab() {
  cabGoSection('problems-tab', 'schedule');
  try { history.replaceState(Object.assign({}, history.state, { pr: 'bonus', d: 0, prl: PR_LOAD }), ''); } catch (e) {}
  bnFresh();
  prShow('bonus');
  bnLoad(true);
}
// Екран — з першої вкладки, без недописаного
function bnFresh() { BN.tab = 'gifts'; BN.swap = null; BN.pts = null; BN.rule = null; BN.del = ''; BN.old = false; }

// Розділ відкрили (prOpen): рахунок — щойно відомо, хто ввійшов
function bnOpen() {
  bnFresh(); BN.news = null;
  cabWhenKnown(() => { bnLoad(true); });
}
// Крок історії розділу (prApplyState): шторка обміну й форма подарунка — окремі кроки, «Назад» закриває саме їх
function bnState(st) {
  BN.news = null;
  if (st.pr !== 'bonus' || st.bs !== 'swap') BN.swap = null;
  else if (!BN.swap || BN.swap.id !== st.g) BN.swap = { id: st.g, text: '', mark: bnMark(), busy: false, err: '', done: null };
  if (st.pr !== 'bngift') BN.gift = null;
  else if (!BN.gift || BN.gift.id !== st.g) {
    const g = st.g && BN.adm ? BN.adm.gifts.find((x) => x.id === st.g) : null;
    BN.gift = g ? Object.assign({}, g, { price: String(g.price), limit: String(g.limit) })
      : { id: '', name: '', sub: '', icon: 'gift', color: 'green', price: '50', limit: '10', ask: '', how: '', on: true };
  }
  PR_TITLES.bngift = st.g ? 'Подарунок' : 'Новий подарунок';
}
// Ключ обміну: відповідь загубилася в дорозі, натиснули ще раз — сервер упізнає той самий обмін
function bnMark() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

// MARK: - Екран «Бонуси»

const BN_WHY = { pub: 'звернення опубліковано', done: 'проблему вирішено', after: 'фото <br>«після»' };

function bnPageHtml() {
  if (PR.view === 'bngift') return bnGiftFormHtml();
  const adm = cabIsAdmin(), tab = !cabUser || (BN.tab === 'set' && !adm) ? 'gifts' : BN.tab;
  const wait = adm && BN.adm ? BN.adm.orders.filter((o) => o.state === 'wait').length : 0;
  const chip = (v, t, n) => `<button type="button" role="tab" aria-selected="${tab === v}" class="pr-chip${tab === v ? ' on' : ''}" data-pr="bn-tab" data-v="${v}">${t}${n ? ` <span class="bn-n">${n}</span>` : ''}</button>`;
  const tabs = cabUser ? `<div class="pr-chips bn-tabs" role="tablist">${chip('gifts', 'Подарунки')}${chip('log', 'Історія')}${adm ? chip('set', 'Налаштування', wait) : ''}</div>` : '';
  let body;
  if (tab === 'set') body = bnSetHtml();
  else if (!BN.shop || (cabUser && !bnMine() && !BN.err)) body = bnWaitHtml(BN.err, 'bn-reload');
  else if (tab === 'log') body = bnLogHtml();
  else body = bnGiftsHtml();
  return `<div class="pr-page-in nodock bn-page">${tabs}${body}</div>`;
}
const bnWaitHtml = (err, act) => (err ? `<div class="pr-empty">${prEsc(err)}<br><button type="button" class="pr-btn" data-pr="${act}">Спробувати ще раз</button></div>` : '<div class="pr-empty">Завантаження…</div>');

function bnGiftsHtml() {
  const s = BN.shop, m = bnMine(), n = m ? m.total : 0;
  let hero;
  if (!cabUser) hero = `<div class="bn-hero in">${bnCoin(66)}<div><b>Увійдіть, щоб збирати бали</b><button type="button" class="pr-cta" data-pr="bn-login">Увійти</button></div></div>`;
  else if (!m) hero = bnWaitHtml(BN.err, 'bn-reload');
  else {
    const free = s.gifts.filter((g) => g.left !== 0), next = free.find((g) => g.price > n);
    const bar = (p, t) => `<div class="bn-bar"><i style="width:${p}%"></i></div><div class="bn-next">${t}</div>`;
    hero = `<div class="bn-hero">${bnCoin(66)}<div><div class="bn-num">${n}<small>${bnWord(n)}</small></div>${next
      ? bar(Math.round(n / next.price * 100), `Ще ${next.price - n} ${bnWord(next.price - n)} — і ${prEsc(next.name)}`)
      : free.length ? bar(100, 'Вистачає на будь-який подарунок') : ''}</div></div>`;
  }
  const why = Object.keys(BN_WHY).filter((k) => Number(s.points[k]) > 0);
  return hero
    + (why.length ? `<h3 class="bn-h">За що бали</h3><div class="bn-earn n${why.length}">${why.map((k) => `<div><b>+${Number(s.points[k])}</b>${BN_WHY[k]}</div>`).join('')}</div>` : '')
    + `<h3 class="bn-h">Подарунки</h3>`
    + (s.gifts.length ? `<div class="bn-grid">${s.gifts.map((g) => bnGiftHtml(g, n, !!m)).join('')}</div>` : '<div class="pr-empty">Подарунки незабаром з’являться.</div>')
    + (s.rules.length ? `<h3 class="bn-h">Умови</h3><ul class="bn-rules">${s.rules.map((r) => `<li>${prEsc(r)}</li>`).join('')}</ul>` : '');
}
const bnFace = (g) => `${bnIco(g.icon in BN_ICONS ? g.icon : 'gift', 36, 1.8)}<b>${prEsc(g.name)}</b><small>${prEsc(g.sub)}</small>`;
// Подарунок: торкнулися будь-де на картці — шторка з ціною
function bnGiftHtml(g, n, known) {
  const go = g.left === 0 ? '<span class="bn-go no">Розібрали</span>'
    : known && g.price > n ? `<span class="bn-go no">${bnCoin(18)}${g.price}<em>· ще ${g.price - n}</em></span>`
      : `<span class="bn-go">${bnCoin(18)}${g.price}<em>· Обміняти</em></span>`;
  return `<button type="button" class="bn-g${g.left === 0 ? ' off' : ''}" data-pr="bn-gift" data-id="${prEsc(g.id)}" style="--g:${bnRgb(g.color)}">${bnFace(g)}${go}</button>`;
}

const BN_ST = { wait: ['Очікує', '#ffd96a'], done: ['Готово', '#6ef2b4'], back: ['Бали повернуто', '#dbe4ef'] };
const bnSt = (s) => { const x = BN_ST[s] || BN_ST.wait; return `<span class="pr-pill" style="--pc:${x[1]}">${x[0]}</span>`; };
// Рядок історії: за що дали чи зняли
function bnWhy(e) {
  const no = `№${Number(e.id) || ''}`;
  if (e.why === 'pub') return `Звернення ${no} опубліковано`;
  if (e.why === 'done') return `Проблему ${no} вирішено`;
  if (e.why === 'after') return `Фото «після» до звернення ${no}`;
  if (e.why === 'back') return `Повернуто: ${prEsc(e.name)}`;
  if (e.why === 'gift') return prEsc(e.name);
  return e.s === 'done' ? `Проблему ${no} ще не вирішено` : e.s === 'after' ? `Фото «після» до звернення ${no} прибрано` : `Звернення ${no} ${e.s === 'del' ? 'видалено' : 'відхилено'}`;
}
function bnLogHtml() {
  const m = bnMine();
  if (!m) return bnWaitHtml(BN.err, 'bn-reload');
  if (!m.log.length) return '<div class="pr-empty">Тут з’являтимуться ваші бали та обміни.</div>';
  return `<div class="bn-log">${m.log.map((e) => {
    const o = e.why === 'gift' ? m.orders.find((x) => x.id === e.id) : null;
    const ico = e.why === 'gift' ? bnIco(o && o.icon in BN_ICONS ? o.icon : 'gift', 24, 1.9) : bnIco({ pub: 'pin', done: 'check', after: 'camera', back: 'undo' }[e.why] || 'x', 22, 2.2);
    const c = e.why === 'gift' && o ? bnRgb(o.color) : e.n > 0 ? '255,211,90' : '148,163,184';
    return `<div class="bn-li" style="--g:${c}"><span class="ic">${ico}</span><span class="tx"><b>${bnWhy(e)}</b><small>${prEsc(prDate(e.at))}</small>${o ? bnSt(o.state) : ''}</span><span class="n${e.n > 0 ? '' : ' m'}">${e.n > 0 ? '+' : '−'}${Math.abs(e.n)}</span></div>`;
  }).join('')}</div>`;
}

// MARK: - Шторки: обмін і «+10 балів»

function bnSheet() {
  const root = document.getElementById('pr-root');
  if (!root || !PR.mounted) return;
  let box = document.getElementById('bn-box');
  if (!box) {
    box = document.createElement('div'); box.id = 'bn-box'; root.appendChild(box);
    // Наші поля — раніше за загальний обробник розділу: чернетка звернення тут ні до чого
    root.addEventListener('input', bnInput, true);
    root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && String(e.target.id).indexOf('bn-') === 0) { e.preventDefault(); e.target.blur(); } });
  }
  if (BN.news && (PR.view !== 'map' || PR.card)) BN.news = null;
  const html = BN.news ? bnNewsHtml(BN.news) : BN.swap && PR.view === 'bonus' ? bnSwapHtml(BN.swap) : '';
  if (box.dataset.v === html) return;
  const sc = box.querySelector('.bn-sheet-in'), top = sc ? sc.scrollTop : 0, was = !!sc;
  box.dataset.v = html; box.innerHTML = html;
  const now = box.querySelector('.bn-sheet');
  if (now && was) { now.style.animation = 'none'; now.querySelector('.bn-sheet-in').scrollTop = top; } // та сама шторка — без виїзду
}
const bnSheetHtml = (rgb, label, body) => `<div class="bn-shade" data-pr="bn-close"></div><div class="bn-sheet" role="dialog" aria-modal="true" aria-label="${prEsc(label)}" style="--g:${rgb}"><div class="bn-sheet-in"><div class="pr-grab"></div>${body}</div><button type="button" class="pr-x" data-pr="bn-close" aria-label="Закрити">${prIco('x', 16, 2.6)}</button></div>`;
const bnPrice = (n) => `<b>${bnCoin(18)}${n} ${bnWord(n)}</b>`;

function bnSwapHtml(w) {
  if (w.done) {
    const d = w.done;
    return bnSheetHtml('61,255,154', 'Заявку прийнято', `<span class="bn-ic">${prIco('check', 58, 2.2)}</span><h3>Заявку прийнято</h3><p>${prEsc(d.name)} — ${d.price} ${bnWord(d.price)}</p>${d.how ? `<p class="how">${prEsc(d.how)}</p>` : ''}
      <div class="bn-rows"><div>Залишилось${bnPrice(bnMine() ? bnMine().total : 0)}</div></div><p class="fine">Стан заявки — у вкладці «Історія».</p><button type="button" class="pr-cta" data-pr="bn-close">Добре</button>`);
  }
  const g = BN.shop ? BN.shop.gifts.find((x) => x.id === w.id) : null, m = bnMine(), n = m ? m.total : 0;
  if (!g) return bnSheetHtml('148,163,184', 'Подарунок', `<div class="pr-empty">${prEsc(w.err || 'Цього подарунка вже немає')}</div>`);
  const out = g.left === 0, lack = g.price - n;
  const cta = out ? '<button type="button" class="pr-cta" disabled>Цього місяця вже розібрали</button>'
    : !cabUser ? '<button type="button" class="pr-cta" data-pr="bn-login">Увійти</button>'
      : lack > 0 ? `<button type="button" class="pr-cta" disabled>Не вистачає ${lack} ${bnWord(lack)}</button>`
        : `<button type="button" class="pr-cta" data-pr="bn-swap"${w.busy ? ' disabled' : ''}>${w.busy ? 'Надсилаємо…' : 'Обміняти'}</button>`;
  const can = cabUser && !out && lack <= 0;
  return bnSheetHtml(bnRgb(g.color), g.name, `<span class="bn-ic">${bnIco(g.icon in BN_ICONS ? g.icon : 'gift', 62, 1.6)}</span><h3>${prEsc(g.name)}</h3>${g.sub ? `<p>${prEsc(g.sub)}</p>` : ''}${g.how ? `<p class="how">${prEsc(g.how)}</p>` : ''}
    ${g.ask && can ? `<div class="bn-ask"><label class="pr-flabel" for="bn-ask">${prEsc(g.ask)}</label><textarea class="pr-ta" id="bn-ask" maxlength="500" rows="3"${w.busy ? ' readonly' : ''}>${prEsc(w.text)}</textarea></div>` : ''}
    <div class="bn-rows"><div>Ціна${bnPrice(g.price)}</div>${m ? (lack > 0 ? `<div>У вас${bnPrice(n)}</div>` : `<div>Залишиться${bnPrice(n - g.price)}</div>`) : ''}</div>${w.err ? `<p class="bad" role="alert">${prEsc(w.err)}</p>` : ''}${cta}`);
}

async function bnSwapSend() {
  const w = BN.swap, u = cabUser, g = w && BN.shop ? BN.shop.gifts.find((x) => x.id === w.id) : null;
  if (!w || !u || !g || w.busy || w.done || prBlocked()) return;
  if (prNeedsVerify()) { showToast(PR_VERIFY, 'info'); return; }
  if (g.ask && w.text.trim().length < 2) {
    w.err = `Заповніть: ${g.ask}`; bnSheet();
    const t = document.getElementById('bn-ask'); if (t) t.focus();
    return;
  }
  w.busy = true; w.err = ''; bnSheet();
  try {
    const r = await bnPost('/swap', { gift: g.id, price: g.price, text: w.text, mark: w.mark }, 20000);
    if (cabUser !== u) return;
    bnTake(r.j, u.uid);
    if (r.ok) { w.done = { name: g.name, price: g.price, how: g.how }; BN.admAt = 0; } else w.err = r.j.error || 'Не вдалося обміняти — спробуйте ще раз';
  } catch (e) { w.err = prErrText(e); } finally { w.busy = false; }
  if (BN.swap !== w) showToast(w.done ? 'Заявку прийнято' : w.err, w.done ? 'success' : 'error'); // шторку вже закрили кнопкою «Назад»
  prRenderAll();
}

// «+10 балів» — раз, коли відкрили мапу після нарахування. На новому телефоні — за останні два тижні. Уже на екрані
// «Бонуси» — там усе й так видно: лише запам'ятовуємо, що бачили
function bnNews() {
  const m = bnMine(), c = document.documentElement.classList, map = PR.view === 'map' && !PR.card && !PR.sending;
  if (!m || BN.news || !(map || PR.view === 'bonus') || !c.contains('pr-open') || c.contains('cabinet-open')) return;
  let seen = null;
  try { seen = JSON.parse(localStorage.getItem('bn_seen') || 'null'); } catch (e) {}
  const from = Math.max(seen && seen.u === BN.uid ? Number(seen.t) || 0 : Date.now() - 14 * 864e5, BN.newsAt);
  const fresh = m.log.filter((e) => e.at > from);
  if (!fresh.length) return;
  BN.newsAt = Math.max.apply(null, fresh.map((e) => e.at));
  try { localStorage.setItem('bn_seen', JSON.stringify({ u: BN.uid, t: BN.newsAt })); } catch (e) {}
  // Нарахували й одразу зняли (опублікували помилково) — вітати нема з чим
  const off = new Set(fresh.filter((e) => e.why === 'off').map((e) => e.id));
  const rows = fresh.filter((e) => e.n > 0 && e.why in BN_WHY && !off.has(e.id));
  if (rows.length && map) BN.news = rows;
}
// Небагато — кожне окремо, більше — за видами: рядки мають складатися в загальну суму
const BN_MANY = { pub: (n) => `${n} ${pluralUk(n, 'звернення', 'звернення', 'звернень')} опубліковано`, done: (n) => `${n} ${pluralUk(n, 'проблему', 'проблеми', 'проблем')} вирішено`, after: (n) => `${n} фото «після»` };
function bnNewsHtml(rows) {
  const add = (a) => a.reduce((k, e) => k + e.n, 0), sum = add(rows), by = (k) => rows.filter((e) => e.why === k);
  const list = rows.length < 5 ? rows.map((e) => [bnWhy(e), e.n]) : Object.keys(BN_MANY).filter((k) => by(k).length).map((k) => [BN_MANY[k](by(k).length), add(by(k))]);
  return bnSheetHtml('255,200,80', 'Нові бали', `${bnCoin(92)}<div class="bn-big">+${sum} ${bnWord(sum)}</div>`
    + (rows.length === 1 ? `<p class="one">${bnWhy(rows[0])}</p>` : `<div class="bn-rows">${list.map((x) => `<div>${x[0]}<b>+${x[1]}</b></div>`).join('')}</div>`)
    + `<p>Дякуємо, що дбаєте про місто!</p><button type="button" class="pr-cta" data-pr="bn-news">${bnIco('gift', 21, 2.3)}Мої бонуси</button>`);
}

// MARK: - «Налаштування» (лише адміністратор; сервер перевіряє вхід сам)

async function bnAdmLoad(force) {
  if (!cabIsAdmin()) return;
  if (BN.admJob) return BN.admJob;
  if (!force && BN.adm && Date.now() - BN.admAt < 30000) return;
  BN.admErr = '';
  BN.admJob = (async () => {
    const u = cabUser;
    try {
      const r = await bnPost('/admin', { op: 'get' }, 30000);
      if (cabUser !== u) return;
      if (!r.ok) throw new Error(r.j.error || `HTTP ${r.code}`);
      bnAdmTake(r.j);
    } catch (e) {
      BN.admErr = prErrText(e);
      logSectionError('бонуси: налаштування', e);
    } finally { BN.admJob = null; }
    prRenderPage();
  })();
  prRenderPage();
  return BN.admJob;
}
// Свіжі налаштування — і те, що бачать мешканці, одразу за ними
function bnAdmTake(j) {
  if (!j || !Array.isArray(j.orders)) return;
  BN.adm = { v: j.v, points: j.points, gifts: j.gifts, rules: j.rules, orders: j.orders }; BN.admAt = Date.now();
  if (BN.shop) BN.shop = { points: j.points, rules: j.rules, gifts: j.gifts.filter((g) => g.on).map((g) => Object.assign({}, g, { left: g.limit ? Math.max(0, g.limit - g.used) : null })) };
}
async function bnAdmSend(what, body, okText) {
  if (BN.busy) return false;
  BN.busy = what; prRenderPage();
  let ok = false;
  try {
    const r = await bnPost('/admin', body, 30000);
    bnAdmTake(r.j);
    ok = r.ok;
    if (ok) showToast(okText, 'success'); else showToast('⚠️ ' + (r.j.error || 'Не вдалося зберегти — спробуйте ще раз'), 'error');
  } catch (e) { showToast('⚠️ ' + prErrText(e), 'error'); } finally { BN.busy = ''; }
  return ok;
}
// Зберігаємо все разом, змінивши одну частину: бали, подарунки чи умови. v — яку версію бачили: з іншого телефону могли змінити раніше
const bnSave = (what, part, okText) => bnAdmSend(what, { op: 'save', v: BN.adm.v, cfg: Object.assign({ points: BN.adm.points, gifts: BN.adm.gifts, rules: BN.adm.rules }, part) }, okText);

const bnStep = (id, v, step, label) => `<span class="bn-step"><button type="button" data-pr="bn-step" data-for="${id}" data-d="-${step}" aria-label="${label}: менше">−</button><input class="bn-ni" id="${id}" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="5" autocomplete="off" enterkeyhint="done" aria-label="${label}" value="${prEsc(v)}"><button type="button" data-pr="bn-step" data-for="${id}" data-d="${step}" aria-label="${label}: більше">+</button></span>`;
const BN_PT = { pub: 'Звернення опубліковано', done: 'Проблему вирішено', after: 'Фото «після»' };
const bnPtsNow = () => BN.pts || Object.keys(BN_PT).reduce((o, k) => { o[k] = String(BN.adm.points[k]); return o; }, {});
const bnPtsDirty = () => !!BN.pts && Object.keys(BN_PT).some((k) => Number(BN.pts[k] || 0) !== BN.adm.points[k]);

function bnSetHtml() {
  const a = BN.adm;
  if (!a) return bnWaitHtml(BN.admErr, 'bn-areload');
  const wait = a.orders.filter((o) => o.state === 'wait'), old = a.orders.filter((o) => o.state !== 'wait'), p = bnPtsNow(), dis = BN.busy ? ' disabled' : '';
  const ask = (key, t) => `<span class="bn-sure"><b>${t}</b><span><button type="button" class="pr-btn bad" data-pr="bn-delyes" data-k="${prEsc(key)}"${dis}>Видалити</button><button type="button" class="pr-btn" data-pr="bn-delno"${dis}>Ні</button></span></span>`;
  const trash = (key, t) => `<button type="button" class="bn-tr" data-pr="bn-del" data-k="${prEsc(key)}" aria-label="${prEsc(t)}"${dis}>${prIco('trash', 18, 2.1)}</button>`;
  const rule = (i) => `<div class="bn-rf"><textarea class="pr-ta" id="bn-rule" maxlength="200" rows="3" aria-label="Умова" placeholder="Напр.: Один подарунок на місяць">${prEsc(BN.rule.text)}</textarea><span><button type="button" class="pr-btn go" data-pr="bn-rsave"${dis}>${BN.busy === 'rule' ? 'Зберігаємо…' : 'Зберегти'}</button><button type="button" class="pr-btn" data-pr="bn-rno"${dis}>Скасувати</button></span></div>`;
  return `<h3 class="bn-h">Обміни</h3>
    ${wait.length ? wait.map(bnOrderHtml).join('') : '<div class="bn-none">Нових обмінів немає.</div>'}
    ${old.length ? `<button type="button" class="bn-more" data-pr="bn-old" aria-expanded="${BN.old}">${BN.old ? 'Сховати виконані' : `Показати виконані · ${old.length}`}</button>${BN.old ? old.map(bnOrderHtml).join('') : ''}` : ''}
    <h3 class="bn-h">Скільки балів</h3>
    <div class="bn-box">${Object.keys(BN_PT).map((k) => `<div class="bn-pt"><span>${BN_PT[k]}</span>${bnStep('bn-p-' + k, p[k], 5, BN_PT[k])}</div>`).join('')}
      <button type="button" class="pr-cta" id="bn-psave" data-pr="bn-psave"${bnPtsDirty() && !BN.busy ? '' : ' disabled'}>${BN.busy === 'pts' ? 'Зберігаємо…' : 'Зберегти'}</button></div>
    <h3 class="bn-h">Подарунки</h3>
    <div class="bn-grid${a.gifts.length ? '' : ' none'}">${a.gifts.map((g) => `<div class="bn-g ad${g.on ? '' : ' off'}" style="--g:${bnRgb(g.color)}">${BN.del === 'g:' + g.id ? ask('g:' + g.id, `Видалити «${prEsc(g.name)}»?`)
      : `${bnFace(g)}<span class="bn-gm"><b>${g.price} ${bnWord(g.price)}</b>${g.on ? (g.limit ? `цього місяця ${g.used} з ${g.limit}` : `цього місяця ${g.used}`) : '<em>приховано</em>'}</span><span class="bn-gb"><button type="button" class="pr-btn" data-pr="bn-edit" data-id="${prEsc(g.id)}"${dis}>Змінити</button>${trash('g:' + g.id, `Видалити «${g.name}»`)}</span>`}</div>`).join('')}</div>
    <button type="button" class="bn-ra" data-pr="bn-edit" data-id=""${dis}>${bnIco('plus', 20, 2.4)}Додати подарунок</button>
    <h3 class="bn-h">Умови</h3>
    <div class="bn-rl">${a.rules.map((r, i) => `<div class="bn-ri">${BN.rule && BN.rule.i === i ? rule(i) : BN.del === 'r:' + i ? ask('r:' + i, 'Видалити цю умову?')
      : `<span>${prEsc(r)}</span><button type="button" class="pr-btn" data-pr="bn-rule" data-i="${i}"${dis}>Змінити</button>${trash('r:' + i, 'Видалити умову')}`}</div>`).join('')}
      ${BN.rule && BN.rule.i === -1 ? `<div class="bn-ri">${rule(-1)}</div>` : `<button type="button" class="bn-ra" data-pr="bn-rule" data-i="-1"${dis}>${bnIco('plus', 20, 2.4)}Додати умову</button>`}</div>`;
}
function bnOrderHtml(o) {
  const g = o.gift || {}, dis = BN.busy ? ' disabled' : '';
  return `<div class="bn-or" style="--g:${bnRgb(g.color)}"><div class="h">${bnIco(g.icon in BN_ICONS ? g.icon : 'gift', 28, 1.9)}<b>${prEsc(g.name)}</b><span>${o.price} ${bnWord(o.price)}</span></div>
    ${o.text ? `<div class="q"><small>${prEsc(o.ask)}</small>${prEsc(o.text)}</div>` : ''}
    <div class="w">${prEsc([o.name, o.email].filter(Boolean).join(', '))}<br>${prEsc(prDate(o.at))}</div>
    ${o.state === 'wait' ? `<div class="b"><button type="button" class="pr-btn go" data-pr="bn-ok" data-id="${o.id}"${dis}>${BN.busy === 'ok' + o.id ? 'Зберігаємо…' : 'Готово'}</button><button type="button" class="pr-btn" data-pr="bn-no" data-id="${o.id}"${dis}>${BN.busy === 'no' + o.id ? 'Повертаємо…' : 'Повернути бали'}</button></div>` : bnSt(o.state)}</div>`;
}

// Форма подарунка: новий чи наявний. Угорі — картка, якою її побачать мешканці
function bnGiftFormHtml() {
  const g = BN.gift;
  if (!g || !BN.adm) return `<div class="pr-page-in nodock">${bnWaitHtml(BN.admErr, 'bn-areload')}</div>`;
  const opt = '<em>необов’язково</em>';
  return `<div class="pr-page-in bn-form">
    <div class="bn-pv" id="bn-pv">${bnPreviewHtml(g)}</div>
    <div><label class="pr-flabel" for="bn-f-name">Назва</label><input class="pr-input" id="bn-f-name" type="text" maxlength="40" autocomplete="off" enterkeyhint="done" placeholder="Напр.: Квиток у кіно" value="${prEsc(g.name)}"></div>
    <div><label class="pr-flabel" for="bn-f-sub">Підпис ${opt}</label><input class="pr-input" id="bn-f-sub" type="text" maxlength="40" autocomplete="off" enterkeyhint="done" placeholder="Напр.: на двох" value="${prEsc(g.sub)}"></div>
    <div class="bn-two"><div><div class="pr-flabel">Ціна в балах</div>${bnStep('bn-f-price', g.price, 5, 'Ціна')}</div>
      <div><div class="pr-flabel">Штук на місяць</div>${bnStep('bn-f-limit', g.limit, 1, 'Штук на місяць')}<div class="bn-tip">0 — без обмежень</div></div></div>
    <div><div class="pr-flabel">Значок</div><div class="bn-ics">${Object.keys(BN_ICONS).map((k) => `<button type="button" class="${g.icon === k ? 'on' : ''}" data-pr="bn-fi" data-v="${k}" aria-label="${BN_ICONS[k]}" aria-pressed="${g.icon === k}" style="--g:${bnRgb(g.color)}">${bnIco(k, 26, 1.9)}</button>`).join('')}</div></div>
    <div><div class="pr-flabel">Колір</div><div class="bn-cls">${Object.keys(BN_RGB).map((k) => `<button type="button" class="${g.color === k ? 'on' : ''}" data-pr="bn-fc" data-v="${k}" aria-label="${BN_RGB[k][1]}" aria-pressed="${g.color === k}" style="--g:${BN_RGB[k][0]}"></button>`).join('')}</div></div>
    <div><label class="pr-flabel" for="bn-f-ask">Що запитати в мешканця ${opt}</label><input class="pr-input" id="bn-f-ask" type="text" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="Напр.: Текст привітання" value="${prEsc(g.ask)}"></div>
    <div><label class="pr-flabel" for="bn-f-how">Як отримати ${opt}</label><textarea class="pr-ta" id="bn-f-how" maxlength="200" rows="3" placeholder="Напр.: Напишемо вам на пошту протягом двох днів">${prEsc(g.how)}</textarea></div>
    <button type="button" class="bn-sw${g.on ? ' on' : ''}" role="switch" aria-checked="${!!g.on}" data-pr="bn-on"><span>Показувати мешканцям</span><i></i></button>
    </div><div class="pr-dock"><div class="pr-dock-in"><button type="button" class="pr-cta" data-pr="bn-gsave"${BN.busy ? ' disabled' : ''}>${BN.busy === 'gift' ? 'Зберігаємо…' : 'Зберегти'}</button></div></div>`;
}
const bnPreviewHtml = (g) => `<div class="bn-g${g.on ? '' : ' off'}" style="--g:${bnRgb(g.color)}">${bnFace({ icon: g.icon, name: g.name || 'Назва', sub: g.sub })}<span class="bn-go">${bnCoin(18)}${Number(g.price) || 0}<em>· Обміняти</em></span></div>`;

async function bnGiftSave() {
  const g = BN.gift, bad = (id, t) => { showToast(t, 'error'); const e = document.getElementById(id); if (e) e.focus(); };
  if (!g || !BN.adm || BN.busy) return;
  if (!g.name.trim()) { bad('bn-f-name', 'Напишіть назву подарунка'); return; }
  if (!(Number(g.price) > 0)) { bad('bn-f-price', 'Ціна — щонайменше 1 бал'); return; }
  const one = Object.assign({}, g, { price: Number(g.price), limit: Number(g.limit) || 0 }), list = BN.adm.gifts;
  const ok = await bnSave('gift', { gifts: list.some((x) => x.id === g.id) ? list.map((x) => (x.id === g.id ? one : x)) : list.concat(one) }, g.id ? 'Подарунок збережено' : 'Подарунок додано');
  if (ok && PR.view === 'bngift') history.back(); else prRenderPage();
}

// MARK: - Поля й дії

// Поле змінили — чернетка вже нова, а на екрані все таким і є: запам'ятовуємо, що намальовано, інакше перше ж оновлення
// перемалювало б сторінку й забрало курсор із клавіатурою
function bnTyped() {
  const pv = document.getElementById('bn-pv'), ps = document.getElementById('bn-psave'), page = document.getElementById('pr-page'), box = document.getElementById('bn-box');
  if (pv && BN.gift) pv.innerHTML = bnPreviewHtml(BN.gift);
  if (ps) ps.disabled = !bnPtsDirty() || !!BN.busy;
  if (page && (PR.view === 'bonus' || PR.view === 'bngift')) page.dataset.v = bnPageHtml();
  if (box && BN.swap && PR.view === 'bonus') box.dataset.v = bnSwapHtml(BN.swap);
}
function bnNumSet(id, v) {
  const k = id.slice(5);
  if (id.indexOf('bn-p-') === 0 && BN.adm) { BN.pts = bnPtsNow(); BN.pts[k] = v; } else if (BN.gift && (k === 'price' || k === 'limit')) BN.gift[k] = v;
}
function bnInput(e) {
  const t = e.target, id = String(t.id || '');
  if (id.indexOf('bn-') !== 0) return;
  e.stopPropagation();
  if (t.classList.contains('bn-ni')) { const v = t.value.replace(/\D/g, '').slice(0, 5); if (v !== t.value) t.value = v; bnNumSet(id, v); }
  else if (id === 'bn-ask' && BN.swap) BN.swap.text = t.value;
  else if (id === 'bn-rule' && BN.rule) BN.rule.text = t.value;
  else if (id.indexOf('bn-f-') === 0 && BN.gift) BN.gift[id.slice(5)] = t.value;
  bnTyped();
}

function bnAction(act, b) {
  const v = b ? b.dataset.v : '', id = b ? b.dataset.id : '';
  if (act === 'bn-open') { PR.done = 0; bnFresh(); prGo('bonus'); bnLoad(); if (cabIsAdmin()) bnAdmLoad(); return; }
  if (act === 'bn-news') { BN.news = null; bnAction('bn-open'); return; }
  if (act === 'bn-tab') {
    BN.tab = v; BN.del = ''; BN.rule = null; prRenderPage();
    const page = document.getElementById('pr-page'); if (page) page.scrollTop = 0;
    if (v === 'set') bnAdmLoad(); else bnLoad();
    return;
  }
  if (act === 'bn-gift') { prGo('bonus', { bs: 'swap', g: id }); return; }
  if (act === 'bn-close') { if (BN.news) { BN.news = null; bnSheet(); } else if (!(BN.swap && BN.swap.busy)) history.back(); return; }
  if (act === 'bn-swap') { bnSwapSend(); return; }
  if (act === 'bn-login') { prLoginFirst({ kind: 'bonus' }); return; }
  if (act === 'bn-reload') { bnLoad(true); return; }
  if (act === 'bn-areload') { bnAdmLoad(true); return; }
  if (!cabIsAdmin() || BN.busy) return; // далі — «Налаштування»
  if (act === 'bn-ok' || act === 'bn-no') {
    const done = act === 'bn-ok';
    bnAdmSend((done ? 'ok' : 'no') + id, { op: 'order', id: Number(id), state: done ? 'done' : 'back' }, done ? 'Готово' : 'Бали повернуто').then(() => { prRenderPage(); bnLoad(true); });
    return;
  }
  if (act === 'bn-old') { BN.old = !BN.old; prRenderPage(); return; }
  if (act === 'bn-step') {
    const e = document.getElementById(b.dataset.for);
    if (!e) return;
    e.value = String(Math.max(0, Math.min(b.dataset.for === 'bn-f-price' ? 10000 : 1000, (Number(e.value) || 0) + Number(b.dataset.d))));
    bnNumSet(e.id, e.value); bnTyped();
    return;
  }
  if (act === 'bn-psave') {
    const p = bnPtsNow();
    bnSave('pts', { points: { pub: Number(p.pub) || 0, done: Number(p.done) || 0, after: Number(p.after) || 0 } }, 'Збережено').then((ok) => { if (ok) BN.pts = null; prRenderAll(); });
    return;
  }
  if (act === 'bn-edit') { const page = document.getElementById('pr-page'); BN.top = page ? page.scrollTop : 0; prGo('bngift', { g: id }); return; }
  if (act === 'bn-del') { BN.del = b.dataset.k; BN.rule = null; prRenderPage(); return; }
  if (act === 'bn-delno') { BN.del = ''; prRenderPage(); return; }
  if (act === 'bn-delyes') {
    const k = b.dataset.k, gift = k.slice(0, 2) === 'g:', key = k.slice(2);
    bnSave('del', gift ? { gifts: BN.adm.gifts.filter((g) => g.id !== key) } : { rules: BN.adm.rules.filter((r, i) => i !== Number(key)) }, gift ? 'Подарунок видалено' : 'Умову видалено')
      .then(() => { BN.del = ''; prRenderAll(); });
    return;
  }
  if (act === 'bn-rule') {
    const i = Number(b.dataset.i);
    BN.rule = { i: i, text: i < 0 ? '' : BN.adm.rules[i] || '' }; BN.del = ''; prRenderPage();
    const t = document.getElementById('bn-rule'); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
    return;
  }
  if (act === 'bn-rno') { BN.rule = null; prRenderPage(); return; }
  if (act === 'bn-rsave') {
    const r = BN.rule, t = r ? r.text.replace(/\s+/g, ' ').trim() : '';
    if (!t) { showToast('Напишіть умову', 'error'); return; }
    bnSave('rule', { rules: r.i < 0 ? BN.adm.rules.concat(t) : BN.adm.rules.map((x, i) => (i === r.i ? t : x)) }, r.i < 0 ? 'Умову додано' : 'Умову збережено').then((ok) => { if (ok) BN.rule = null; prRenderAll(); });
    return;
  }
  if (!BN.gift) return;
  if (act === 'bn-fi') { BN.gift.icon = v; prRenderPage(); return; }
  if (act === 'bn-fc') { BN.gift.color = v; prRenderPage(); return; }
  if (act === 'bn-on') { BN.gift.on = !BN.gift.on; prRenderPage(); return; }
  if (act === 'bn-gsave') bnGiftSave();
}

// Файл дійшов, коли розділ чи кабінет уже відкрито, — домалювати
(function bnStart() {
  const c = document.documentElement.classList;
  if (!bnOn()) return;
  if (c.contains('pr-open') && PR.mounted) { bnOpen(); prRenderAll(); } else if (c.contains('cabinet-open') && cabUser) bnCab();
})();
