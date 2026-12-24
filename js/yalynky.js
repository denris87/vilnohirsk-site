// Конкурс ялинок (24.12.2026): фото мешканців, серденька, 1 січня о 21:00 — підсумок. Сервер — RailPost/server/src/yalynky.js:
// нове фото спершу йде власникові в бот на схвалення. Голосувати можна без входу (з одного телефону — раз за ялинку), додати
// свою — лише з «Мого кабінету». Приз і партнер — data/yalynky.yaml. Поки бета (?tiles=1).
// Екран — js/vikno.js, вхід, ключ телефону й тексти помилок — спільні з «Проблемами міста» (js/problems.js), вигляд — css/yalynky.css.

const YL_API = PR_API.replace(/problems$/, 'yalynky'), YL_RGB = '61,255,154', YL_NAME_MAX = 40;
const YL = { items: null, open: true, until: 0, prize: null, mine: null, mineUid: '', acc: new Set(), dev: null, busy: new Set(), sort: 'top', drop: false, find: 0 };
let ylForm = null; // відкрите вікно «Ваша ялинка»: { el, photo, small, job, sending }

// ---- Дані ----
async function ylPost(path, body, timeoutMs) {
  const u = cabUser, send = async fresh => {
    // idToken — першим у тілі: так його шукає сервер, не розбираючи мегабайтів фото
    const res = await fetchWithTimeout(YL_API + path, { method: 'POST', headers: PR_JSON, body: JSON.stringify(Object.assign({ idToken: u ? await u.getIdToken(fresh) : '' }, body)) }, timeoutMs || 15000);
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error(j.error || `HTTP ${res.status}`); e.status = res.status; e.login = !!j.login; throw e; }
    return j;
  };
  try { return await send(false); } catch (e) { if (!u || e.status !== 401) throw e; }
  return send(true);
}
async function ylLoad() {
  const get = async () => { const r = await fetchWithTimeout(YL_API, {}, 12000); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
  const prize = YL.prize ? null : fetch('./data/yalynky.yaml?v=' + Date.now()).then(r => r.ok ? r.text() : '').then(t => { YL.prize = jsyaml.load(t) || {}; }).catch(() => {});
  const [d] = await Promise.all([get(), prize]);
  YL.items = Array.isArray(d.items) ? d.items : []; YL.open = d.open !== false; YL.until = Number(d.until) || 0;
}
// Своя ялинка й голоси акаунта — тому, хто ввійшов
async function ylLoadMine() {
  const u = cabUser;
  if (!u) { YL.mine = null; YL.mineUid = ''; YL.acc = new Set(); return; }
  try {
    const d = await ylPost('/mine', { dev: prDevKey() });
    if (cabUser !== u) return;
    YL.mine = d.item || null; YL.mineUid = u.uid; YL.acc = new Set(d.voted || []);
  } catch (e) { logSectionError('конкурс ялинок: моя', e); }
}
function ylDev() {
  if (!YL.dev) { let a = []; try { a = JSON.parse(localStorage.getItem('yl_voted') || '[]'); } catch (e) {} YL.dev = new Set((Array.isArray(a) ? a : []).map(Number)); }
  return YL.dev;
}
function ylDevSave() { try { localStorage.setItem('yl_voted', JSON.stringify([...ylDev()])); } catch (e) {} }
const ylVoted = id => (cabUser && YL.acc.has(id)) || ylDev().has(id);

// ---- Екран ----
function ylOpen(ev, id) {
  if (ev) ev.stopPropagation();
  YL.find = Number(id) || 0; YL.sort = 'top'; YL.drop = false;
  const box = vkOpen('yalynky', 'Конкурс ялинок', YL_RGB, '<p class="vk-wait">Завантаження…</p>');
  box.addEventListener('click', ylClick);
  ylStart();
}
function ylStart() {
  ylLoad().then(ylDraw).catch(ylFail);
  cabWhenKnown(() => { if (cabUser) ylLoadMine().then(ylDraw); });
}
// Сервера ще не оновили — він живий, але про конкурс не знає: це не «немає інтернету»
async function ylFail(e) {
  const alive = await fetchWithTimeout(PR_API, {}, 8000).then(r => r.ok).catch(() => false), box = vkIn('yalynky');
  if (!alive) logSectionError('конкурс ялинок', e);
  if (box) box.innerHTML = `<p class="vk-wait">${alive ? 'Конкурс відкриється, щойно оновиться сервер' : 'Не завантажилось. Перевірте інтернет і спробуйте ще раз'}</p><button type="button" class="nb-add" data-yl="again">Спробувати ще раз</button>`;
}
// Дерево з гірляндою: світиться рівно, без миготіння
const YL_TREE = `<svg class="yl-tree" viewBox="0 0 120 132" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"><path d="M60 22 40 49h9L31 75h11L20 106h80L78 75h11L71 49h9z"/><path d="M54 106v13h12v-13"/></g><g fill="none" stroke="#ffd45c" stroke-width="2" stroke-linecap="round"><path d="M47 52c7 6 20 6 28-1M39 78c12 8 32 8 44-2"/></g><path d="m60 5 3.6 7.6 8.3 1.1-6.1 5.8 1.5 8.3L60 23.8l-7.3 4 1.5-8.3-6.1-5.8 8.3-1.1z" fill="#ffd45c"/><g><circle cx="60" cy="42" r="4" fill="#ff5c8a"/><circle cx="50" cy="66" r="4" fill="#38bdf8"/><circle cx="71" cy="65" r="4" fill="#ffb547"/><circle cx="40" cy="95" r="4.4" fill="#ffb547"/><circle cx="60" cy="93" r="4.4" fill="#ff5c8a"/><circle cx="80" cy="95" r="4.4" fill="#38bdf8"/></g></svg>`;
function ylLeft() {
  const now = Date.now(), left = Math.round((Date.parse(cabKyivDay(YL.until)) - Date.parse(cabKyivDay(now))) / 864e5);
  return !YL.open ? 'Голосування завершено' : left < 1 ? 'Сьогодні останній день' : left === 1 ? 'Завтра останній день' : `Лишилось ${left} ${vkWord(left, 'день', 'дні', 'днів')}`;
}
function ylUntil() { const p = new Intl.DateTimeFormat('uk-UA', { timeZone: 'Europe/Kyiv', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(YL.until)).reduce((o, x) => { o[x.type] = x.value; return o; }, {}); return `${p.day} ${p.month} о ${p.hour}:${p.minute}`; }
// Місце — за голосами; порівну — вище той, хто раніше (так само рахує сервер)
function ylTop() { return YL.items.slice().sort((a, b) => b.votes - a.votes || a.at - b.at || a.id - b.id); }
function ylHeart(x) {
  const on = ylVoted(x.id), own = YL.mine && YL.mine.id === x.id;
  if (!YL.open) return `<span class="yl-v off">${ogIcon('heart')}${vkNum(x.votes)}</span>`;
  return `<button type="button" class="yl-v${on ? ' on' : ''}" data-yl-v="${x.id}" aria-pressed="${on}" aria-label="${on ? 'Забрати голос' : 'Проголосувати'}: ${escapeHTML(x.name)}${own ? ' (ваша ялинка)' : ''}">${ogIcon('heart')}<b>${vkNum(x.votes)}</b></button>`;
}
function ylCard(x, place) {
  return `<article class="nb yl-c${x.id === YL.find ? ' find' : ''}" id="yl-${x.id}"><button type="button" class="yl-ph" data-yl-ph="${x.id}" aria-label="Фото: ${escapeHTML(x.name)}"><img src="${escapeHTML(x.small || x.photo)}" alt="" loading="lazy" decoding="async">${place && x.votes ? `<i class="yl-p p${place}">${place}</i>` : ''}</button><div class="yl-r"><strong>${escapeHTML(x.name)}</strong>${ylHeart(x)}</div></article>`;
}
function ylMineHtml() {
  const m = cabUser && YL.mineUid === cabUser.uid ? YL.mine : null;
  if (!m) return YL.open ? `<button type="button" class="nb-add yl-add" data-yl="add">${ogIcon('photo')}Додати свою ялинку</button>` : '';
  const at = ylTop().findIndex(x => x.id === m.id), live = at >= 0 ? YL.items.find(x => x.id === m.id) : null, n = live ? live.votes : m.votes;
  const say = m.status === 'review' ? 'На перевірці' : m.status === 'rej' ? 'Фото не прийнято' : `${n} ${vkWord(n, 'голос', 'голоси', 'голосів')}${n ? ` · ${at + 1} місце` : ''}`;
  const act = m.status === 'rej' ? (YL.open ? `<button type="button" class="nb-btn" data-yl="add">${ogIcon('photo')}Інше фото</button>` : '')
    : `${m.status === 'ok' ? `<button type="button" class="nb-btn" data-yl="share">${ogIcon('share')}Покликати друзів</button>` : ''}${YL.open ? `<button type="button" class="yl-del" data-yl="del">${YL.drop ? 'Так, прибрати з конкурсу' : 'Прибрати'}</button>` : ''}`;
  return `<section class="nb yl-my"><img src="${escapeHTML(m.small || m.photo)}" alt=""><div><small>Ваша ялинка</small><strong>${escapeHTML(m.name)}</strong><span>${say}</span></div><div class="yl-act">${act}</div></section>`;
}
function ylDraw() {
  const box = vkIn('yalynky');
  if (!box || !YL.items) return;
  const top = ylTop(), place = new Map(top.slice(0, 3).map((x, i) => [x.id, i + 1])), first = !YL.open && top[0] && top[0].votes ? top[0] : null;
  const list = (YL.sort === 'new' ? top.slice().sort((a, b) => b.at - a.at) : top).filter(x => x !== first), pz = YL.prize || {};
  box.innerHTML = `<header class="yl-top">${YL_TREE}<h2>Конкурс на найкращу новорічну ялинку</h2><p>${YL.open ? `Переможця дізнаємося ${ylUntil()}` : 'Дякуємо всім, хто брав участь'}</p><b>${ylLeft()}</b></header>
    ${pz.pryz ? `<section class="nb yl-pz" style="--rgb:255,212,92">${ogIcon('gift')}<span><small>Приз${pz.vid ? ` від ${escapeHTML(pz.vid)}` : ''}</small><strong>${escapeHTML(pz.pryz)}</strong></span></section>` : ''}
    ${first ? `<section class="nb yl-win" style="--rgb:255,212,92"><button type="button" class="yl-ph" data-yl-ph="${first.id}" aria-label="Фото: ${escapeHTML(first.name)}"><img src="${escapeHTML(first.photo)}" alt=""></button><div>${ogIcon('trophy')}<span><small>Перше місце</small><strong>${escapeHTML(first.name)}</strong></span>${ylHeart(first)}</div></section>` : ''}
    ${ylMineHtml()}
    ${list.length > 3 && YL.open ? `<div class="yl-sort" role="group" aria-label="Порядок">${[['top', 'Найбільше голосів'], ['new', 'Нові']].map(([k, t]) => `<button type="button" class="${YL.sort === k ? 'on' : ''}" aria-pressed="${YL.sort === k}" data-yl-s="${k}">${t}</button>`).join('')}</div>` : ''}
    ${top.length ? `<div class="yl-g">${list.map(x => ylCard(x, place.get(x.id))).join('')}</div>` : `<p class="vk-wait">${YL.open ? 'Ваша ялинка може бути першою' : 'Цього року без фото'}</p>`}`;
  const hit = YL.find && document.getElementById('yl-' + YL.find);
  if (hit) { YL.find = 0; hit.scrollIntoView({ block: 'center' }); }
}
// Число й серденько — на місці, без перемальовування: картки не стрибають, поки людина голосує
function ylHeartDraw(x) {
  document.querySelectorAll(`[data-yl-v="${x.id}"]`).forEach(b => { const on = ylVoted(x.id); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.querySelector('b').textContent = vkNum(x.votes); });
}
async function ylVote(id) {
  const x = YL.items.find(i => i.id === id);
  if (!x || YL.busy.has(id)) return;
  const dev = ylDev(), was = { on: ylVoted(id), acc: YL.acc.has(id), dev: dev.has(id), votes: x.votes }, on = !was.on;
  const acc = !!cabUser && !prNeedsVerify();
  YL.busy.add(id);
  if (on) (acc ? YL.acc : dev).add(id); else { YL.acc.delete(id); dev.delete(id); }
  x.votes = Math.max(0, x.votes + (on ? 1 : -1)); ylHeartDraw(x);
  try {
    const j = await ylPost('/vote', { id: id, on: on, dev: prDevKey() });
    x.votes = Number(j.votes) || 0; ylDevSave();
  } catch (e) {
    x.votes = was.votes;
    [[YL.acc, was.acc], [dev, was.dev]].forEach(([set, had]) => { if (had) set.add(id); else set.delete(id); });
    showToast(prErrText(e), 'error');
    if (e.status === 409 || e.status === 404) ylStart(); // конкурс скінчився чи фото вже зняли
  }
  YL.busy.delete(id); ylHeartDraw(x);
}
function ylClick(e) {
  const v = e.target.closest('[data-yl-v]'), ph = e.target.closest('[data-yl-ph]'), s = e.target.closest('[data-yl-s]'), a = e.target.closest('[data-yl]');
  if (v) ylVote(+v.dataset.ylV);
  else if (ph) { const ids = [...vkIn('yalynky').querySelectorAll('[data-yl-ph]')].map(b => +b.dataset.ylPh), all = ids.map(i => YL.items.find(x => x.id === i)); openImageModal(all.map(x => ({ url: x.photo })), ids.indexOf(+ph.dataset.ylPh), e); }
  else if (s) { YL.sort = s.dataset.ylS; ylDraw(); }
  else if (a) ({ add: ylAdd, again: ylStart, share: ylShare, del: ylDel })[a.dataset.yl]();
}
async function ylShare() {
  const url = `${location.origin}/#yalynka-${YL.mine.id}`, title = 'Проголосуйте за нашу ялинку';
  if (navigator.share) { try { await navigator.share({ title: title, url: url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); showToast('Посилання скопійовано', 'success'); } catch (e) { showToast(url, 'info'); }
}
async function ylDel() {
  if (!YL.drop) { YL.drop = true; ylDraw(); return; } // перше натискання лише питає
  const m = YL.mine; YL.drop = false;
  try { await ylPost('/remove', { id: m.id }); YL.mine = null; YL.items = YL.items.filter(x => x.id !== m.id); showToast('Ялинку прибрано з конкурсу', 'success'); }
  catch (e) { showToast(prErrText(e), 'error'); }
  ylDraw();
}

// ---- Додати свою ----
function ylAdd() {
  cabWhenKnown(() => {
    if (!vkIn('yalynky')) return;
    if (!cabUser) { ylLogin(); return; }
    if (cabBanned) { showToast('Ваш акаунт заблоковано: додати фото не можна', 'error'); return; }
    if (prNeedsVerify()) { showToast(PR_VERIFY, 'info'); return; }
    ylFormOpen();
  });
}
// Без входу — у «Мій кабінет»; екран конкурсу чекає під ним: «Назад» або вхід повертають сюди (js/kabinet.js, kbAuthDone)
function ylLogin() {
  const root = document.documentElement, step = root.classList.contains('section-open') ? 'pushState' : 'replaceState';
  vkAway(true);
  cabAfter = 'yalynky';
  openCabinet();
  try { history[step]({ tileSection: 'cabinet', back: 'vk' }, ''); } catch (e) {}
  if (KB) cabShowView('me', true);
}
function ylLoginNote() { return `<div class="cab-note cab-after"><b>${ogIcon('tree')} Конкурс ялинок</b><span>Додати свою ялинку можна лише з входом. Увійдіть — і форма відкриється сама.</span></div>`; }
function ylAfterLogin() { ylLoadMine().then(() => { ylDraw(); if (YL.mine && YL.mine.status !== 'rej') showToast('Ваша ялинка вже в конкурсі', 'info'); else ylAdd(); }); }

function ylFormOpen() {
  ylFormShut();
  const el = document.createElement('div');
  el.id = 'yl-modal'; el.className = 'custom-modal-overlay active nb-form nb-win'; el.style.setProperty('--rgb', YL_RGB);
  el.innerHTML = `<div class="custom-modal-box" role="dialog" aria-label="Ваша ялинка"><button type="button" class="close-modal-btn" data-yl-x aria-label="Закрити">&times;</button><h3 class="form-title">${ogIcon('tree')}<span>Ваша ялинка</span></h3><form novalidate>
    <label class="yl-file"><input type="file" accept="image/*"><span class="yl-shot"></span></label>
    <div class="form-group"><label class="form-label" for="yl-name">Підпис під фото</label><input class="form-input" id="yl-name" type="text" maxlength="${YL_NAME_MAX}" placeholder="Родина Петренків" autocomplete="off" enterkeyhint="send"></div>
    <button type="submit" class="form-submit-btn">Надіслати</button><p class="form-note yl-fn">Фото й підпис побачать усі, щойно ми їх перевіримо</p></form></div>`;
  ylForm = { el: el, photo: '', small: '', job: null, sending: false };
  el.addEventListener('click', e => { e.stopPropagation(); if (e.target === el || e.target.closest('[data-yl-x]')) ylFormShut(); });
  el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); ylFormShut(); } });
  el.querySelector('input[type=file]').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) ylPick(f); });
  el.querySelector('form').addEventListener('submit', e => { e.preventDefault(); ylSend(); });
  document.body.appendChild(el); document.body.style.overflow = 'hidden';
  ylShot();
}
function ylFormShut() {
  if (!ylForm || ylForm.sending) return;
  ylForm.el.remove(); ylForm = null;
  if (!document.querySelector('.custom-modal-overlay.active') && !document.querySelector('.image-modal.active')) document.body.style.overflow = '';
}
function ylShot() {
  const s = ylForm.el.querySelector('.yl-shot');
  s.classList.toggle('has', !!ylForm.photo);
  s.innerHTML = ylForm.job ? '<b>Готуємо фото…</b>' : ylForm.photo ? `<img src="${ylForm.photo}" alt="Ваше фото"><b>${ogIcon('photo')}Інше фото</b>` : `${ogIcon('photo')}<b>Обрати фото</b>`;
}
function ylPick(file) {
  const form = ylForm, job = form.job = Promise.all([shrinkPhoto(file, 1600, 1500000), shrinkPhoto(file, 520, 150000)]); // велике й для картки; JPEG без даних про телефон і місце зйомки
  ylShot();
  job.then(two => { if (form.job === job) { form.photo = two[0]; form.small = two[1]; } }, () => showToast('Не вдалося прочитати фото — оберіть інше (JPG чи PNG)', 'error'))
    .then(() => { if (form.job === job) { form.job = null; if (ylForm === form) ylShot(); } });
}
async function ylSend() {
  const form = ylForm;
  if (!form || form.sending) return;
  if (form.job) await form.job.catch(() => {});
  const input = form.el.querySelector('#yl-name'), name = input.value.trim(), btn = form.el.querySelector('.form-submit-btn');
  if (!form.photo) { showToast('Додайте фото ялинки', 'error'); return; }
  if (name.length < 2) { showToast('Підпишіть фото: ім\'я або родина', 'error'); input.focus(); return; }
  form.sending = true; btn.disabled = true; btn.textContent = 'Надсилаємо…';
  try {
    const j = await ylPost('/new', { name: name, small: form.small, photo: form.photo }, 60000);
    YL.mine = j.item; YL.mineUid = cabUser ? cabUser.uid : '';
    form.sending = false; ylFormShut(); ylDraw();
    showToast('Дякуємо! Фото з\'явиться, щойно ми його перевіримо', 'success');
  } catch (e) {
    form.sending = false; btn.disabled = false; btn.textContent = 'Надіслати';
    if (e.status === 409) { ylFormShut(); ylLoadMine().then(ylDraw); }
    showToast(prErrText(e), 'error');
  }
}
if (/^#yalynk(y|a-\d+)$/.test(location.hash)) { const id = location.hash.split('-')[1]; try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {} ylOpen(null, id); }
