// Новий «Мій кабінет» — «Мій дім» (23.12.2026: «переделай полностью личный кабинет… главное чтобы приятно было пользоваться»;
// з п'яти варіантів вибрано четвертий). Того ж дня — для всіх.
// Угорі — вечірній будинок: вікна світяться, коли у вашій черзі є світло, і гаснуть, коли його немає; під ним — найближча
// електричка й смуга доби. Далі — плитки по дві в ряд і «Подати оголошення». Працює й без входу: замість «Профілю» — «Увійти».
// Файл стоїть перед app.js: той бачить (KB), що новий кабінет на місці, і малює його замість старого. Вхід, оголошення,
// техпідтримка й сповіщення — ті самі функції app.js, тут лише вигляд. Не завантажився файл — лишається старий кабінет.
// Вигляд — css/kabinet.css. Повернути старий: kbOn() → false.

function kbOn() { return typeof nxOn === 'function' && nxOn(); }

if (typeof OG_ICONS !== 'undefined') Object.assign(OG_ICONS, {
  bell: 'M12 3.6A5.4 5.4 0 0 0 6.6 9c0 4.7-2.1 6.3-2.1 6.300h15S17.400 13.700 17.400 9A5.400 5.400 0 0 0 12 3.600zM10.200 18.700a2 2 0 0 0 3.600 0',
  head: 'M4.500 14.600v-2.400a7.500 7.500 0 0 1 15 0v2.400M4.500 13.400h2.300a1 1 0 0 1 1 1v3.800a1 1 0 0 1-1 1h-.700a1.600 1.600 0 0 1-1.600-1.600zM19.500 13.400h-2.300a1 1 0 0 0-1 1v3.800a1 1 0 0 0 1 1h.700a1.600 1.600 0 0 0 1.600-1.600zM17.800 19.200a2.200 2.200 0 0 1-2.200 1.900H13',
  exit: 'M13.600 4H5.200v16h8.400M10 12h10.200M16.600 8.200 20.400 12l-3.800 3.800',
  pen: 'M4.600 19.400l.9-4L15.900 5a2.100 2.100 0 0 1 3 0l.1.1a2.100 2.100 0 0 1 0 3L8.600 18.500zM13.800 7.100l3.100 3.100'
});

// Екрани кабінету: заголовок у шапці й колір. «me» без входу — це «Вхід»
const KB_TITLES = { push: 'Сповіщення', ads: 'Мої оголошення', new: 'Подати оголошення', mytrains: 'Мої електрички', fav: 'Мої номери', me: 'Профіль', support: 'Підтримка' };
const KB_SEC = typeof NX_RGB !== 'undefined' ? NX_RGB : {}; // усі кольори — в js/rozdily.js: оголошення тут — того ж кольору, що й на сайті
const KB_RGB = { home: KB_SEC.cabinet, push: KB_SEC['cab-push'], ads: KB_SEC['estate-tab'], new: KB_SEC['estate-tab'], mytrains: KB_SEC.trains, fav: KB_SEC['cab-fav'], me: KB_SEC['cab-me'], support: KB_SEC.support };

let kbPick = false;     // відкрито вибір черги під будинком
let kbNumOpen = false;  // відкрито форму «Додати номер»
let kbHold = 0;         // щойно ввійшли: чекаємо кроку «Назад», екран не перемальовуємо
let kbTop = 0;          // де стояв головний екран кабінету, коли з нього пішли

const kbOpen = () => document.documentElement.classList.contains('cabinet-open');
// Перемальовуємо лише те, що змінилось; набране в полях лишається
function kbPut(el, html) {
  if (!el || el.dataset.v === html) return;
  const keep = {};
  el.querySelectorAll('input[id]').forEach(i => { if (i.value) keep[i.id] = i.value; });
  el.dataset.v = html; el.innerHTML = html;
  Object.keys(keep).forEach(id => { const i = document.getElementById(id); if (i && !i.value) i.value = keep[id]; });
}

// ---- «Усі черги» ----
// Людина не прив'язана до однієї черги: сповіщення приходять про зміни в будь-якій. На сервер іде порожня черга — таким
// Notify.gs і так надсилає про всі; тут лише запам'ятовуємо, що це свідомий вибір, а не «ще не обрано»
const KB_ALL_KEY = 'svitlo_all';
function kbAllQ() { try { return !getSvitloChoice() && localStorage.getItem(KB_ALL_KEY) === '1'; } catch (e) { return false; } }
function kbQueueSet(id) {
  if (!id) { try { localStorage.setItem(KB_ALL_KEY, '1'); } catch (e) {} }
  setSvitloChoice(id); renderSvitloAll();
}

// ---- Світло у вашій черзі просто зараз ----
// st: on — є, off — немає, '' — не знаємо. big, l1, l2 — напис над будинком; bar — смуга доби; more — що далі;
// для «Усіх черг» замість bar — rows: смуга на кожну
function kbLight() {
  const h = getKyivNow().getHours();
  const hello = h < 5 ? 'Доброї ночі' : h < 11 ? 'Доброго ранку' : h < 17 ? 'Доброго дня' : h < 23 ? 'Доброго вечора' : 'Доброї ночі';
  const say = (l1, l2, x) => Object.assign({ st: '', q: '', big: hello, l1: l1, l2: l2 || '', bar: null, more: [] }, x);
  if (!svitloKnown) return say('Графік світла завантажується…');
  if (!svitloTileState) return say('Графік світла зараз не публікується');
  const id = getSvitloChoice(), q = id.split('|').pop();
  if (!id) return kbAllQ() ? kbLightAll(say) : say('Оберіть свою чергу світла');
  const em = svitloEmergencyNow();
  if (em) return kbEmergency(say, em, { q: q });
  const live = svitloTodayData() || svitloTileState, off = svitloDayOffset(live.updated), my = svitloMyQueue(live);
  const blind = kbExtra(svitloExtraBlind(id)); // графіка на сьогодні немає, а додаткове є
  if (off != null && off < 0) return say('Новий графік ще не вийшов', `останній — на ${svitloDdMm(live.updated)}`, { q: q, more: blind });
  // Додаткові відключення — окремо від графіка: напис над будинком їх рахує, смуга доби лишається за графіком
  const nd = svitloNextData(), nm = nd ? svitloMyQueue(nd) : null, ns = nm ? nm.slots : null, ex = svitloExtraOn(id, my ? my.slots : [], off, ns).filter(e => !e.over), exRows = blind.concat(kbExtra(ex, off, live));
  if (!my) return say(`Графіка черги ${q} ще немає`, '', { q: q, more: exRows });
  const cur = svitloQueueState(my.slots, off), full = ex.length ? svitloQueueState(svitloWithExtra(id, my.slots, off, ns), off) : cur;
  if (cur.kind === 'unknown') return say('Сьогодні є відключення', my.slots.join(', '), { q: q });
  if (off > 0) { // сьогоднішнього немає, є лише на завтра (чи пізніше)
    const day = off === 1 ? 'Завтра' : svitloDdMm(live.updated);
    return say(full.merged.length ? `${day} вимкнуть о ${svitloClock(full.first)}` : `${day} без відключень`, '', { q: q, bar: { off: cur.merged, now: null, day: day }, more: exRows.concat(kbRest(cur.merged, `${day} без світла`)) });
  }
  const nst = nm ? svitloQueueState(nm.slots, 1) : null, known = !!nst && nst.kind !== 'unknown';
  const all = kbTape(full, nm ? svitloQueueState(svitloWithExtra(id, ns, 1), 1) : null), plan = ex.length ? kbTape(cur, nst) : all;
  const now = svitloNowMin(), hit = all.find(r => now < r[1]), dark = !!hit && now >= hit[0];
  const at = m => (m > 1440 ? 'завтра о ' : 'о ') + svitloClock(m > 1440 ? m - 1440 : m);
  const later = plan.filter(r => r[0] > now), today = later.filter(r => r[0] < 1440), tmr = later.filter(r => r[0] >= 1440), over = all.some(r => r[0] < 1440 && r[1] > 1440);
  const more = exRows.concat(kbRest(today, ex.length ? 'За графіком без світла' : 'Далі без світла'));
  if (dark && !today.length && hit[1] < 1440 && !ex.some(e => e.a > now)) more.push(['Далі сьогодні без відключень', '']);
  if (known) { if (tmr.length) more.push(...kbRest(tmr, 'Завтра без світла')); else if (!over && !ex.some(e => e.a >= 1440)) more.push(['Завтра без відключень', '']); }
  const v = { st: dark ? 'off' : 'on', q: q, big: dark ? 'Світла немає' : 'Світло є', l1: '', l2: '', bar: { off: cur.merged, now: now, day: 'Сьогодні' }, more: more };
  if (dark) { v.l1 = 'увімкнуть ' + at(hit[1]); v.l2 = 'через ' + svitloDur(hit[1] - now); }
  else if (hit) { v.l1 = 'вимкнуть ' + at(hit[0]); v.l2 = 'через ' + svitloDur(hit[0] - now); }
  else v.l1 = cur.merged.length ? 'сьогодні більше не вимкнуть' : 'сьогодні без відключень';
  return v;
}
// Додаткові відключення — рядки під смугою доби: [напис, години, оранжевим]
function kbExtra(ex, off, live) {
  const day = off > 0 ? (off === 1 ? ' завтра' : ' ' + svitloDdMm(live.updated)) : '';
  return ex.map(e => { const w = e.word || day || (e.a >= 1440 ? ' завтра' : ''); return [e.longer ? 'Відключення подовжено' + w : `Додатково${w} без світла${e.open ? '' : ':'}`, svitloExtraTime(e, '–\u2060'), true]; });
}
// Екстрені відключення: графік не діє — смуги доби немає
function kbEmergency(say, em, x) {
  return say('екстрені відключення', `${em.who} · ${em.since}`, Object.assign({ em: true, big: 'Графік не діє' }, x));
}
// Сьогодні й завтра однією стрічкою: відключення через північ — одне
function kbTape(cur, nst) {
  const all = cur.merged.map(r => r.slice());
  if (nst && nst.kind !== 'unknown') nst.merged.forEach(r => {
    const last = all[all.length - 1];
    if (r[0] === 0 && last && last[1] === 1440) last[1] += r[1]; else all.push([1440 + r[0], 1440 + r[1]]);
  });
  return all;
}
// «Усі черги»: у скількох світло є просто зараз, а в кожній — смуга доби й до котрої так буде.
// lit — скільки вікон у будинку світиться: чверть, половина, три чверті (1–3) чи всі, як завжди (4)
function kbLightAll(say) {
  const live = svitloTodayData() || svitloTileState, off = svitloDayOffset(live.updated), ahead = off > 0;
  const em = svitloEmergencyNow('');
  if (em && (ahead || off < 0 || kbQueues().every(x => svitloEmergencyNow(x.id)))) return kbEmergency(say, em, { all: true });
  const more = [], note = (q, ex) => ex.forEach(r => { const same = more.find(m => m[0] === r[0] && m[1] === r[1]); if (same) same[3].push(q); else more.push(r.concat([[q]])); });
  const notes = () => more.map(m => [`${m[3].join(', ')} — ${m[0].charAt(0).toLowerCase()}${m[0].slice(1)}`, m[1], true]);
  kbQueues().forEach(x => note(x.q, kbExtra(svitloExtraBlind(x.id)))); // графіка на сьогодні немає, а додаткове є
  if (off != null && off < 0) return say('Новий графік ще не вийшов', `останній — на ${svitloDdMm(live.updated)}`, { all: true, more: notes() });
  const now = ahead ? null : svitloNowMin(), nd = ahead ? null : svitloNextData();
  const rows = kbQueues().map(x => {
    const my = svitloMyQueue(live, x.id), cur = my && svitloQueueState(my.slots, off), nm = nd && svitloMyQueue(nd, x.id), row = { q: x.q, st: '', off: null, now: now, till: '' };
    if (em && svitloEmergencyNow(x.id)) return Object.assign(row, { till: 'графік не діє' });
    const ns = nm ? nm.slots : null, ex = svitloExtraOn(x.id, my ? my.slots : [], off, ns).filter(e => !e.over);
    note(x.q, kbExtra(ex, off, live));
    if (!cur || cur.kind === 'unknown') return Object.assign(row, { till: cur ? my.slots.join(', ') : 'графіка ще немає' });
    row.off = cur.merged;
    const full = ex.length ? svitloQueueState(svitloWithExtra(x.id, my.slots, off, ns), off) : cur; // смуга — за графіком, а стан — уже з додатковим
    if (ahead) return Object.assign(row, { till: full.merged.length ? 'з ' + svitloClock(full.first) : 'світло є' });
    const hit = kbTape(full, nm && svitloQueueState(svitloWithExtra(x.id, ns, 1), 1)).find(r => now < r[1]), dark = !!hit && now >= hit[0], end = hit ? hit[dark ? 1 : 0] : Infinity;
    // Завтрашню годину пишемо, лише коли її не сплутати із сьогоднішньою
    return Object.assign(row, { st: dark ? 'off' : 'on', till: end - now < 1440 ? 'до ' + svitloClock(end > 1440 ? end - 1440 : end) : dark ? 'весь день' : 'світло є' });
  });
  const x = { all: true, rows: rows, more: notes(), day: !ahead ? 'Сьогодні' : off === 1 ? 'Завтра' : svitloDdMm(live.updated) };
  if (ahead) {
    const have = rows.filter(r => r.off), n = have.filter(r => r.off.length).length;
    return say(n ? `${x.day} відключення` : `${x.day} без відключень`, n ? (n === have.length ? 'в усіх чергах' : `в ${n} з ${have.length} черг`) : '', x);
  }
  if (em) return kbEmergency(say, em, x);
  const have = rows.filter(r => r.st), on = have.filter(r => r.st === 'on').length;
  if (!have.length) return say('Сьогодні є відключення', '', x);
  return Object.assign(say(on === have.length || !on ? 'в усіх чергах' : `в ${on} з ${have.length} черг`, '', x), { st: on ? 'on' : 'off', big: on ? 'Світло є' : 'Світла немає', lit: Math.max(1, Math.round(on / have.length * 4)) });
}
// «Далі без світла: 15:30–22:30, 23:00–02:00» — [напис, години]; години не розриваються між рядками
function kbRest(list, name) {
  return list.length ? [[name + ':', list.map(r => `${svitloClock(r[0] % 1440)}–\u2060${svitloClock(r[1] > 1440 ? r[1] - 1440 : r[1])}`).join(', ')]] : [];
}
// Черги міста — з усіх графіків, що є: увечері в новому може ще не бути черги ДТЕК
function kbQueues() {
  const out = [];
  [svitloTodayData(), currentSvitloData, svitloPrevData].forEach(d => (d ? d.providers : []).forEach(p => (Array.isArray(p.queues) ? p.queues : []).forEach(q => {
    if (q && q.queue != null && !out.some(x => x.id === svitloQueueId(p, q))) out.push({ id: svitloQueueId(p, q), q: String(q.queue), p: p });
  })));
  return out.sort((a, b) => parseFloat(a.q) - parseFloat(b.q));
}
// all — чи підсвічувати «Усі»: у «Сповіщеннях» — коли черги не обрано (тоді вони й приходять про всі)
function kbQueueBtns(all) {
  const id = getSvitloChoice(), qs = kbQueues();
  return qs.length ? `<div class="kb-qs" style="--n:${Math.min(qs.length + 1, 5)}" role="group" aria-label="Ваша черга світла">${qs.map(x => `<button type="button" class="kb-qb${x.id === id ? ' on' : ''}" data-act="kb-q-set" data-id="${escapeHTML(x.id)}" aria-pressed="${x.id === id}"><b>${escapeHTML(x.q)}</b><small>${escapeHTML(String(x.p.name))}</small></button>`).join('')}<button type="button" class="kb-qb${all ? ' on' : ''}" data-act="kb-q-set" data-id="" aria-pressed="${!!all}"><b>Усі</b><small>черги</small></button></div>` : '';
}
// Про яку чергу приходять сповіщення на цей пристрій — під вибором черги
function kbPushLine() {
  const on = cabPushSubscribed() && getCurrentCategories().includes('svitlo'), q = getSvitloChoice().split('|').pop();
  return `<div class="kb-pn${on ? ' on' : ''}">${ogIcon(on ? 'bell' : 'belloff')}<span>Сповіщення — ${!on ? 'вимкнено' : q ? `про чергу ${escapeHTML(q)}` : 'про всі черги'}</span><button type="button" class="kb-link" data-act="view-push">${on ? 'Змінити' : 'Увімкнути'}</button></div>`;
}

// ---- Найближча електричка: своя (із зірочкою), а не позначено жодної — просто найближча ----
function kbTrain() {
  const u = trainsTileUpcoming();
  if (!u) return null; // розклад ще вантажиться
  const pins = myTrains(), all = trainsTileRows() || [], next = Array.isArray(trainsTileTomorrow) ? trainsTileRows(trainsTileTomorrow) : all;
  const own = r => pins.includes(r.num), mine = all.concat(next).some(own), fit = r => !mine || own(r);
  const r = u.next.find(fit), t = next.find(x => !x.off && fit(x));
  // Своя ще мала бути сьогодні, але її скасували — кажемо про це, а не мовчки показуємо наступну
  const lost = mine ? all.find(x => x.off && own(x) && x.t >= u.nowMin && (!r || x.t < r.t)) : null;
  return r ? { r: r, left: r.t + r.delay - u.nowMin, mine: mine, lost: lost } : t ? { r: t, tomorrow: true, mine: mine, lost: lost } : { lost: lost };
}
const kbLost = (t, day) => (t && t.lost ? `<em>${day || ''}${t.lost.time} ${TR_OFF[t.lost.off]}</em>` : '');
function kbTrainWhen(t) {
  if (!t) return 'розклад';
  if (!t.r) return 'сьогодні немає';
  if (t.tomorrow) return `завтра о ${t.r.time}`;
  if (t.r.delay) return `<em>запізнюється на ${svitloDur(t.r.delay)}</em>`;
  return t.left <= 0 ? 'відправляється зараз' : `через ${svitloDur(t.left)}`;
}

// ---- Будинок ----
// П'ять поверхів по шість вікон. Світло у вікнах і ліхтар — окремим шаром: він плавно гасне й засвічується;
// коли світла немає, у двох вікнах горять свічки
const KB_WIN = (() => {
  const out = { all: '', lit: '', cand: '' };
  let k = 0;
  for (let f = 0; f < 5; f++) for (let c = 0; c < 6; c++) {
    if (f === 4 && (c === 2 || c === 3)) continue; // двері
    k++;
    const box = `x="${144 + c * 27}" y="${74 + f * 31}" width="17" height="19" rx="2.5"`;
    out.all += `<rect ${box}/>`;
    if ((k * 7) % 11 > 2) out.lit += `<rect ${box} style="--i:${(k * 11) % 28}"/>`;
    if (k === 9 || k === 20) out.cand += `<rect ${box}/>`;
  }
  return out;
})();
const kbLayer = (cls, inner) => `<svg class="${cls}" viewBox="0 0 320 232" preserveAspectRatio="xMaxYMax meet" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const KB_SCENE = kbLayer('kb-bld', `<path class="kb-wall" d="M132 60h176v172H132z"/><path d="M126 60h188M154 60V48h22v12M268 60V38M261 44h14"/><g class="kb-win">${KB_WIN.all}</g><path d="M207 232v-30h26v30M220 202v30"/>`
    + '<path class="kb-pole" d="M90 232v-88c0-9 14-9 14 0"/><circle class="kb-bulb" cx="104" cy="147" r="4"/><path class="kb-tree" d="M44 232v-24M44 212c-15 0-19-10-15-18-3-10 7-17 15-15 8-2 18 5 15 15 4 8 0 18-15 18z"/>')
  + kbLayer('kb-lit', '<defs><linearGradient id="kb-cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd96a" stop-opacity=".5"/><stop offset="1" stop-color="#ffd96a" stop-opacity="0"/></linearGradient></defs>'
    + `<path d="M104 148l-19 84h38z" fill="url(#kb-cone)" stroke="none"/><path d="M90 232v-88c0-9 14-9 14 0" stroke="#ffd96a" stroke-width="2.4"/><circle cx="104" cy="147" r="4.500" fill="#ffe9a8" stroke="none"/>${KB_WIN.lit}`)
  + kbLayer('kb-cand', KB_WIN.cand)
  + '<svg class="kb-moon" viewBox="0 0 30 30" aria-hidden="true"><path d="M24.500 19.700A11 11 0 1 1 12.700 4.400a8.800 8.800 0 0 0 11.800 15.300z" fill="#ffeeb8"/></svg>'
  + '<div class="kb-rail"><svg class="kb-train" viewBox="0 0 100 24" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M2 21.500v-15c0-3 2-5 5-5h74c9 0 15 9 18 20zM38 1.500v20M74 1.500v11h20" fill="#12305e"/><g fill="#ffd96a" stroke="none"><rect x="9" y="7" width="9" height="6" rx="1"/><rect x="23" y="7" width="9" height="6" rx="1"/><rect x="44" y="7" width="9" height="6" rx="1"/><rect x="59" y="7" width="9" height="6" rx="1"/></g></svg><span id="kb-tl"></span></div>';

const KB_SHELL = `<div id="kb-home" class="kb-home"><div class="kb-house"><div class="kb-scene" id="kb-scene"><button type="button" class="kb-all" id="kb-all" data-act="kb-light"></button>${KB_SCENE}<div class="kb-tx" id="kb-tx"></div></div><div class="kb-panel" id="kb-panel"></div></div>`
  + '<div class="kb-side"><div id="kb-note" class="kb-part"></div><div class="kb-grid" id="kb-grid"></div><div id="kb-add" class="kb-part"></div></div></div><div id="cab-sub" class="kb-sub" hidden></div>';

function kbRenderHome() {
  const v = kbLight(), t = kbTrain(), scene = document.getElementById('kb-scene'), all = document.getElementById('kb-all'), qs = kbQueues(), none = !getSvitloChoice() && !kbAllQ();
  if (none || !qs.length) kbPick = false;
  scene.classList.toggle('kb-on', v.st === 'on'); scene.classList.toggle('kb-off', v.st === 'off');
  scene.classList.toggle('kb-em', !!v.em);
  scene.classList.toggle('kb-hi', !v.st && !v.em); // не знаємо, чи є світло, — вітаємось: напис довший, тож дрібніший
  scene.classList.toggle('kb-low', qs.length > 0 && (kbPick || none || !!v.rows));
  if (v.lit > 0 && v.lit < 4) scene.dataset.lit = v.lit; else delete scene.dataset.lit;
  const name = v.all ? 'усі черги' : v.q ? 'черга ' + escapeHTML(v.q) : '';
  const chip = !name ? '' : qs.length ? `<button type="button" class="kb-chip" data-act="kb-q" aria-expanded="${kbPick}">${name}${ogIcon('pen')}<span class="kb-sr"> — змінити</span></button>` : `<small>${name}</small>`;
  kbPut(document.getElementById('kb-tx'), `${chip}<b>${v.big}</b><p>${escapeHTML(v.l1)}</p>${v.l2 ? `<small>${escapeHTML(v.l2)}</small>` : ''}`);
  const label = [v.big, v.l1, v.l2].filter(Boolean).join(', ') + '. Відкрити графік';
  if (all.getAttribute('aria-label') !== label) all.setAttribute('aria-label', label);
  kbPut(document.getElementById('kb-tl'), t && t.r ? `${t.tomorrow ? 'завтра ' : ''}${t.r.time} → ${escapeHTML(t.r.to)}` : '');
  kbPut(document.getElementById('kb-panel'), kbPanelHtml(v, qs));
  kbPut(document.getElementById('kb-note'), cabUser && cabBanned ? CAB_BANNED_NOTE : '');
  kbPut(document.getElementById('kb-grid'), kbTilesHtml(t));
  kbPut(document.getElementById('kb-add'), cabUser && cabBanned ? '' : `<button type="button" class="kb-add" data-act="view-new">${ogIcon('plus')}Подати оголошення</button>`);
}
// Під будинком — смуга доби (зелене — світло є, червоне — немає, біла риска — зараз) або вибір черги
const KB_AX = '<span class="kb-ax" aria-hidden="true"><span>0</span><span style="left:25%">6</span><span style="left:50%">12</span><span style="left:75%">18</span><span>24</span></span>';
function kbBarHtml(off, now, name) {
  const pc = m => (m / 14.4).toFixed(2) + '%';
  const text = off.length ? 'Без світла: ' + off.map(r => svitloClock(r[0]) + '–' + svitloClock(r[1])).join(', ') : 'Без відключень';
  return `<span class="kb-bar" role="img" aria-label="${name}. ${text}">${off.map(r => `<i${r[1] >= 1440 ? ' class="kb-e"' : ''} style="left:${pc(r[0])};width:${pc(r[1] - r[0])}"></i>`).join('')}${now == null ? '' : `<u style="left:${pc(now)}"></u>`}</span>`;
}
function kbPanelHtml(v, qs) {
  const none = !getSvitloChoice() && !kbAllQ();
  if (qs.length && (none || kbPick)) {
    const find = [...new Map(qs.map(x => [String(x.p.name), x.p])).values()].map(p => { const url = svitloDocUrl(p); return url ? `<a ${svitloDocAttrs(url)}>${escapeHTML(String(p.name))}</a>` : ''; }).filter(Boolean).join(' · ');
    return `<div class="kb-pick"><div class="kb-pick-h"><b>Ваша черга</b>${none ? '' : '<button type="button" class="kb-link" data-act="kb-q">Закрити</button>'}</div>${kbQueueBtns(kbAllQ())}${kbPushLine()}${find ? `<p>Знайти свою чергу: ${find}</p>` : ''}</div>`;
  }
  if (v.rows) return `<button type="button" class="kb-day kb-rows" data-act="kb-light">${v.rows.map(r => `<span class="kb-row${r.st ? ' kb-r-' + r.st : ''}"><b>${escapeHTML(r.q)}</b>${r.off ? kbBarHtml(r.off, r.now, `Черга ${escapeHTML(r.q)}, ${v.day.toLowerCase()}`) : ''}<small>${escapeHTML(r.till)}</small></span>`).join('')}${KB_AX}${kbMore(v.more)}</button>`;
  if (!v.bar) return v.more.length ? `<button type="button" class="kb-day" data-act="kb-light">${kbMore(v.more)}</button>` : '';
  return `<button type="button" class="kb-day" data-act="kb-light">${kbBarHtml(v.bar.off, v.bar.now, v.bar.day)}${KB_AX}`
    + kbMore(v.more) + '</button>';
}
function kbMore(more) {
  return more.length ? `<span class="kb-more"><span>${more.map(m => `<span${m[2] ? ' class="kb-ex"' : ''}>${m[0]}${m[1] ? ` <b>${m[1]}</b>` : ''}</span>`).join('')}</span>${ogIcon('next')}</span>` : '';
}

// ---- Плитки ----
const kbVerify = u => !!u && (u.providerData || []).some(p => p && p.providerId === 'password') && !u.emailVerified;
function kbTilesHtml(t) {
  const tile = (act, ico, name, sub, rgb, more, cls) => `<button type="button" class="kb-tile${cls ? ' ' + cls : ''}" data-act="${act}" style="--rgb:${rgb}">${ogIcon(ico)}<span><b>${name}</b><small>${sub}</small></span>${more || ''}</button>`;
  const known = cabState === 'error' || cabKnown || !cabAuthUsed(), u = cabUser, un = u ? cabSup.unread : 0, sup = cabSup.items.length, fav = myFavs().length;
  const on = cabPushSubscribed(), n = on ? getCurrentCategories().length : 0, bad = ('Notification' in window) && Notification.permission === 'denied';
  // «Мої звернення» («Проблеми міста») — лише тим, хто вже щось повідомив: іншим порожня плитка ні до чого
  const pr = u && typeof prCabTileHtml === 'function' && prCabTileHtml() && typeof PR !== 'undefined' && PR.mineUid === u.uid && PR.mine ? PR.mine.length : 0;
  const bn = !!u && kbBonus(); // «Бонуси» за звернення — поруч, по пів рядка
  return tile('view-mytrains', 'train', 'Електричка', kbLost(t) || kbTrainWhen(t), KB_RGB.mytrains)
    + tile('view-ads', 'horn', 'Оголошення', u ? kbAdsText() : known ? 'лише з входом' : '…', KB_RGB.ads)
    + tile('view-push', 'bell', 'Сповіщення', on ? `${n} ${pluralUk(n, 'тема', 'теми', 'тем')}` : bad ? 'заборонено' : 'вимкнено', KB_RGB.push)
    + tile('view-support', 'head', 'Підтримка', un ? `${un === 1 ? '' : un + ' '}${pluralUk(un, 'нова відповідь', 'нові відповіді', 'нових відповідей')}` : sup ? `${sup} ${pluralUk(sup, 'звернення', 'звернення', 'звернень')}` : 'питання чи ідея', KB_RGB.support, un ? `<i class="kb-badge">${un > 9 ? '9+' : un}</i>` : '')
    + tile('view-fav', 'phone', 'Мої номери', fav ? `${fav} ${pluralUk(fav, 'номер', 'номери', 'номерів')}` : 'екстрені та свої', KB_RGB.fav)
    + (u ? tile('view-me', 'user', 'Профіль', kbVerify(u) ? '<em>підтвердьте e‑mail</em>' : escapeHTML(cabName(u)), KB_RGB.me)
      : known ? tile('view-me', 'user', 'Увійти', cabState === 'error' ? 'немає зв’язку' : 'Google чи e‑mail', KB_RGB.me, '', 'kb-in') : tile('view-me', 'user', 'Профіль', '…', KB_RGB.me))
    + (pr ? tile('view-problems', 'pin', 'Мої звернення', `${pr} ${pluralUk(pr, 'звернення', 'звернення', 'звернень')} про проблеми міста`, KB_SEC['problems-tab'], '', bn ? '' : 'kb-wide') : '')
    + (bn ? bnCabTileHtml(!pr) : '');
}
// «Бонуси» (js/bonusy.js) — поки що лише в беті: у решти того файла нема
const kbBonus = () => typeof bnOn === 'function' && bnOn();
function kbAdsText() {
  if (cabAds.state !== 'ready' && cabAds.adsState !== 'ready') return cabAds.state === 'error' ? 'не завантажились' : '…';
  const ads = cabAds.adsState === 'ready' ? cabAds.ads : [], wait = ads.filter(a => a.state === 'moderation' || a.state === 'pending').length;
  const n = ads.filter(a => a.state === 'published').length + (cabAds.state === 'ready' ? cabAds.rides.filter(cabRideActive).length : 0);
  return wait ? `${wait} на модерації` : n ? `${n} ${pluralUk(n, 'активне', 'активні', 'активних')}` : 'поки немає';
}

// ---- Показ екрана ----
function kbRender() {
  const body = document.getElementById('cabinet-body');
  if (!body || kbHold > Date.now()) return;
  if (!document.getElementById('kb-home')) body.innerHTML = KB_SHELL;
  const home = document.getElementById('kb-home'), sub = document.getElementById('cab-sub'), title = document.getElementById('section-bar-title'), v = KB_TITLES[cabView] ? cabView : 'home';
  home.hidden = v !== 'home'; sub.hidden = v === 'home';
  if (title && kbOpen()) { // кабінет перемальовується й закритим — тоді вгорі заголовок відкритого розділу
    title.textContent = v === 'me' && !cabUser ? 'Вхід' : KB_TITLES[v] || 'Мій кабінет';
    document.documentElement.style.setProperty('--sec', KB_RGB[v]);
    document.documentElement.setAttribute('data-kb', v); // на комп'ютері шапка стоїть рівно над умістом: він на різних екранах різної ширини
  }
  if (v !== 'home') kbPick = false; // пішли з екрана — відкриті на ньому вибір черги й форма номера вже не потрібні
  if (v !== 'fav') kbNumOpen = false;
  if (sub.dataset.view !== v) { sub.dataset.view = v; sub.className = 'kb-sub kb-v-' + v; sub.innerHTML = v === 'home' ? '' : KB_PARTS[v].map(x => `<div id="kb-${v}-${x}" class="kb-part kb-p-${x}"></div>`).join(''); }
  if (v === 'home') kbRenderHome(); else KB_DRAW[v](x => document.getElementById(`kb-${v}-${x}`));
  cabSupWatch(v === 'support');
}
const KB_PARTS = { push: ['top', 'q', 'list', 'end', 'bar'], ads: ['top', 'list'], new: ['list'], mytrains: ['next', 'list', 'end'], fav: ['sos', 'list', 'add'], me: ['top', 'form', 'end'], support: ['top', 'list'] };
const KB_DRAW = { push: kbDrawPush, ads: kbDrawAds, new: kbDrawNew, mytrains: kbDrawTrains, fav: kbDrawFav, me: kbDrawMe, support: kbDrawSupport };
const kbH = (ico, text, more) => `<h2 class="kb-h">${ogIcon(ico)}<span>${text}</span>${more ? `<small>${more}</small>` : ''}</h2>`;
const kbWait = () => '<div class="kb-card kb-mid"><p>Завантаження…</p></div>';

// ---- Вхід ----
// Той самий блок — на екрані «Вхід», у «Моїх оголошеннях» і в «Підтримці»: увійшли — і одразу бачите своє
function kbLoginHtml(title, text) {
  if (cabState === 'error') return '<div class="kb-card kb-mid"><b>Не вдалося завантажити вхід</b><p>Перевірте інтернет і спробуйте ще раз.</p><button type="button" class="cab-btn" data-act="retry">Спробувати ще раз</button></div>';
  if (cabState !== 'ready' || !cabKnown) return kbWait();
  const up = cabMode === 'up', k = CAB_AD_KINDS[cabAfter], app = cabInApp();
  const why = cabAfter === 'problems' && typeof prLoginNoteHtml === 'function' ? prLoginNoteHtml().replace('📍', ogIcon('pin'))
    : cabAfter === 'kvartplata' && typeof kvLoginNoteHtml === 'function' ? kvLoginNoteHtml()
    : k ? `<div class="cab-note cab-after"><b>${ogIcon(k.i)} ${k.name}</b><span>Подати оголошення можна лише з входом. Увійдіть — і форма відкриється сама.</span></div>` : '';
  return `<div class="kb-card kb-login"><h2>${title}</h2>${why || `<p>${text}</p>`}
    ${app ? `<div class="cab-note"><b>Сайт відкрито всередині ${app}</b><span>Вхід через Google тут не працює. Увійдіть через e‑mail або відкрийте vilnohirsk.online у Chrome чи Safari.</span></div>` : ''}
    ${app ? '' : `<button type="button" class="cab-google" data-act="google">${CAB_G_LOGO}<span>Увійти через Google</span></button>`}
    ${!cabEmailOpen && !up && !app ? '<button type="button" class="cab-btn cab-btn-ghost cab-wide" data-act="email-open">Увійти через e-mail</button>' : `${app ? '' : '<div class="cab-or"><span>або через e-mail</span></div>'}
    <div class="cab-tabs" role="tablist"><button type="button" role="tab" aria-selected="${!up}" class="${up ? '' : 'on'}" data-act="mode-in">Вхід</button><button type="button" role="tab" aria-selected="${up}" class="${up ? 'on' : ''}" data-act="mode-up">Реєстрація</button></div>
    <form class="cab-form" id="cab-form" novalidate>
      ${up ? '<label class="cab-field"><span>Ваше ім\'я</span><input type="text" id="cab-name" autocomplete="name" maxlength="40" required placeholder="Як до вас звертатися"></label>' : ''}
      <label class="cab-field"><span>E-mail</span><input type="email" id="cab-email" autocomplete="email" inputmode="email" required placeholder="name@gmail.com"></label>
      <label class="cab-field"><span>Пароль</span><input type="password" id="cab-pass" autocomplete="${up ? 'new-password' : 'current-password'}" minlength="6" required placeholder="${up ? 'Щонайменше 6 символів' : 'Ваш пароль'}"></label>
      <button type="submit" class="cab-submit">${up ? 'Зареєструватися' : 'Увійти'}</button>
      ${up ? '' : '<button type="button" class="cab-link" data-act="forgot">Забули пароль?</button>'}
    </form>`}
    <div class="cab-msg" id="cab-msg" role="status" aria-live="polite"></div>
    <p class="cab-fine">Входячи, ви погоджуєтеся з <a href="/privacy.html" target="_blank" rel="noopener">політикою конфіденційності</a>.</p></div>`;
}
// Щойно ввійшли чи вийшли (викликає app.js). first — браузер лише згадав людину, сама вона нічого не натискала
function kbAuthDone(u, first) {
  if (!kbOpen()) return;
  if (u) { try { if (typeof prCabTileHtml === 'function' && prCabTileHtml()) prLoadMine().then(renderCabinet); if (kbBonus()) bnCab(); } catch (e) {} }
  if (cabView !== 'me' || (first && !(u && cabAfter))) return;
  const after = u ? cabAfter : '', k = CAB_AD_KINDS[after], draft = u && supportDraft;
  cabAfter = '';
  kbBackThen(() => {
    if (after === 'problems') { if (cabUser && typeof prAfterLogin === 'function') prAfterLogin(); }
    else if (after === 'kvartplata') { if (typeof kvSignedIn === 'function') kvSignedIn(); }
    else if (k && k.form) { if (cabUser) openModalForm(k.form[0], k.form[1]); }
    else if (draft && cabUser) supportOpen(); // писали в техпідтримку й пішли входити — повертаємо недописане
  });
}
// З екрана входу — туди, звідки прийшли (розділ, «Подати оголошення» чи головний екран кабінету), і лише потім далі.
// Чекаємо, поки браузер справді повернеться: на повільному телефоні форма інакше відкрилась би поверх входу
function kbBackThen(go) {
  const st = history.state || {};
  let done = false;
  const next = () => { if (done) return; done = true; window.removeEventListener('popstate', next); kbHold = 0; if (kbOpen()) kbRender(); setTimeout(go, 60); };
  // st.form — поверх відкрита форма (fm… в app.js): її крок не чіпаємо
  if (st.form || st.tileSection !== 'cabinet' || !(st.sub === 'me' || st.back)) { cabShowView('home', true); next(); return; }
  kbHold = Date.now() + 2000;
  window.addEventListener('popstate', next);
  setTimeout(next, 2000);
  try { history.back(); } catch (e) { next(); }
}

// ---- Профіль ----
function kbDrawMe(at) {
  const u = cabUser;
  if (!u) {
    kbPut(at('top'), kbLoginHtml('Увійдіть у кабінет', 'Щоб подавати оголошення, бачити, чи пройшли вони модерацію, і читати відповіді підтримки.'));
    kbPut(at('end'), '');
  } else {
    kbPut(at('top'), `<div class="kb-card kb-who">${cabAvatar(u, 60)}<div><b>${escapeHTML(cabName(u))}</b><span>${escapeHTML(u.email || '')}</span></div></div>`
      + (kbVerify(u) ? `<div class="cab-note"><b>Підтвердьте e-mail</b><span>Ми надіслали лист на ${escapeHTML(u.email || '')}. Відкрийте посилання з листа, потім натисніть «Я підтвердив».</span><div class="cab-row"><button type="button" class="cab-btn cab-btn-sm" data-act="reload">Я підтвердив</button><button type="button" class="cab-btn cab-btn-sm cab-btn-ghost" data-act="resend">Надіслати ще раз</button></div></div>` : '')
      + (cabBanned ? CAB_BANNED_NOTE : '') + '<div class="cab-msg" id="cab-msg" role="status" aria-live="polite"></div>');
    kbPut(at('end'), cabConfirmDelete
      ? '<div class="cab-confirm"><b>Видалити акаунт?</b><span>Акаунт і вхід буде видалено назавжди.</span><div class="cab-row"><button type="button" class="cab-btn cab-btn-sm cab-btn-danger" data-act="delete-yes">Так, видалити</button><button type="button" class="cab-btn cab-btn-sm cab-btn-ghost" data-act="delete-no">Скасувати</button></div></div>'
      : `<button type="button" class="cab-btn cab-btn-ghost cab-wide" data-act="signout">${ogIcon('exit')}Вийти</button><button type="button" class="cab-link cab-link-danger" data-act="delete">Видалити акаунт</button>`);
  }
  const f = at('form');
  f.hidden = !u && (!!cabAfter || !!supportDraft || cabEmailOpen || cabMode === 'up' || (cabState === 'ready' && !!cabInApp())); // людина саме входить — нічого зайвого
  f.parentNode.classList.toggle('kb-one', f.hidden);
  if (f.firstChild) return; // форму малюємо один раз: інакше стиралося б і набране, і «Збережено»
  const p = myProfile();
  f.innerHTML = `<div class="kb-card">${kbH('pen', 'Для оголошень і поїздок')}<p>Ім'я та телефон самі підставлятимуться у форми.</p>
    <form class="cab-form kb-form2" id="cab-me-form" novalidate>
      <label class="cab-field"><span>Ім'я</span><input type="text" id="cab-me-name" autocomplete="given-name" maxlength="30" placeholder="${escapeHTML(u ? cabName(u).split(' ')[0] : 'Як підписувати оголошення')}" value="${escapeHTML(p.name)}"></label>
      <label class="cab-field"><span>Телефон</span><input type="tel" id="cab-me-phone" autocomplete="tel" inputmode="tel" maxlength="13" placeholder="+380971234567" value="${escapeHTML(p.phone || '+380')}"></label>
      <button type="submit" class="cab-submit">Зберегти</button>
      <button type="button" class="cab-link cab-link-danger" data-act="me-clear"${p.name || p.phone ? '' : ' hidden'}>Стерти</button>
      <div class="cab-msg" id="cab-me-msg" role="status" aria-live="polite"></div>
    </form><p class="cab-fine">Зберігається лише на цьому пристрої.</p></div>`;
}

// ---- «Подати оголошення» ----
const KB_NEW = [
  ['flea', 'box', 'Барахолка', 'продати чи віддати', KB_SEC['flea-market-tab']], ['estate', 'home', 'Нерухомість', 'продаж і оренда', KB_SEC['estate-tab']],
  ['lost', 'search', 'Знахідки', 'знайшли чи загубили', KB_SEC['lost-found-tab']], ['job', 'firm', 'Вакансія', 'шукаєте працівника', KB_SEC['jobs-tab']],
  ['driver', 'car', 'Я водій', 'маю місця в авто', KB_SEC.blablacar], ['passenger', 'user', 'Я пасажир', 'шукаю поїздку', KB_SEC.blablacar]
];
function kbDrawNew(at) {
  if (cabUser && cabBanned) { kbPut(at('list'), CAB_BANNED_NOTE); return; }
  const lock = !cabUser && (cabKnown || !cabAuthUsed());
  kbPut(at('list'), `<div class="kb-grid kb-news">${KB_NEW.map(x => { const ride = x[0] === 'driver' || x[0] === 'passenger';
    return `<button type="button" class="kb-tile" data-act="${ride ? 'ride-new-' + x[0] : 'ad-new'}" data-kind="${x[0]}" style="--rgb:${x[4]}">${ogIcon(x[1])}<span><b>${x[2]}</b><small>${lock && CAB_LOGIN_ONLY[x[0]] ? 'потрібен вхід' : x[3]}</small></span></button>`; }).join('')}</div>`
    + `<p class="cab-fine">Оголошення перевіряє адміністратор. ${cabUser ? 'Статус — у «Моїх оголошеннях».' : 'З входом ви бачитимете статус і зможете видалити своє.'}</p>`);
}
// Щойно подали з кабінету — показуємо «Мої оголошення»: там видно статус
function kbAdsChanged() {
  if (!kbOpen() || cabView !== 'new') return;
  try { history.replaceState({ tileSection: 'cabinet', sub: 'ads' }, ''); } catch (e) {}
  cabShowView('ads', true);
}

// ---- «Мої оголошення»: поїздки й оголошення одним списком ----
function kbDrawAds(at) {
  if (!cabUser) { kbPut(at('top'), kbLoginHtml('Мої оголошення', 'Увійдіть, щоб бачити свої оголошення: чи пройшли модерацію, і видаляти непотрібні.')); kbPut(at('list'), ''); return; }
  kbPut(at('top'), cabBanned ? CAB_BANNED_NOTE : `<button type="button" class="kb-add" data-act="view-new">${ogIcon('plus')}Подати оголошення</button>`);
  const s = [cabAds.state, cabAds.adsState], busy = s.some(x => x === 'loading' || x === 'idle');
  const fail = s.map((x, i) => x === 'error' ? (i ? 'Оголошення' : 'Поїздки') + ' не завантажились. Перевірте інтернет.' : x === 'auth' ? 'Не вдалося підтвердити вхід. Вийдіть з кабінету та увійдіть знову.' : '').filter(Boolean);
  const list = (cabAds.state === 'ready' ? cabAds.rides.map(kbRide) : []).concat(cabAds.adsState === 'ready' ? cabAds.ads.map(kbSheetAd) : []);
  const now = list.filter(x => x.on), old = list.filter(x => !x.on);
  kbPut(at('list'), fail.map(x => `<div class="kb-card kb-mid"><p>${x}</p><button type="button" class="cab-btn cab-btn-sm" data-act="ads-reload">Спробувати ще раз</button></div>`).join('')
    + (list.length ? (now.length ? kbH('horn', 'Активні', now.length) + `<div class="kb-ads">${now.map(kbAdHtml).join('')}</div>` : '') + (old.length ? kbH('time', 'Минулі', old.length) + `<div class="kb-ads">${old.map(kbAdHtml).join('')}</div>` : '')
      : busy ? kbWait() : fail.length ? '' : `<div class="kb-card kb-mid kb-none">${ogIcon('horn')}<b>Тут будуть ваші оголошення</b><p>Подайте перше кнопкою вгорі — і побачите, чи пройшло воно модерацію. Подані без входу сюди не потрапляють.</p></div>`));
}
function kbRide(x) {
  const on = cabRideActive(x), drv = x.type !== 'passenger', t = v => String(v == null ? '' : v);
  return { on: on, id: t(x._id), act: 'ride', ico: drv ? 'car' : 'user', rgb: KB_SEC.blablacar, kind: drv ? 'Поїздка · водій' : 'Поїздка · пасажир', st: on ? ['on', 'Опубліковано'] : ['off', 'Минула'],
    title: (BB_NEW ? [bbCity(x.from), bbCity(x.to)] : [t(x.from), t(x.to)]).join(' → '), meta: [rideDateText(x.date), t(x.time), x.seats ? `${t(x.seats)} ${drv ? 'місц.' : 'потр. місц.'}` : '', drv ? (x.price > 0 ? `${t(x.price)} грн` : 'ціна договірна') : ''], note: t(x.comment),
    ask: ['Видалити поїздку?', 'Її більше не буде видно в «Попутниках».'] };
}
function kbSheetAd(a) {
  const k = CAB_AD_KINDS[a.kind] || { name: 'Оголошення', i: 'box' }, st = CAB_AD_ST[a.state] || CAB_AD_ST.other, d = a.date ? new Date(a.date) : null;
  return { on: cabSheetAdActive(a), id: String(a.id || ''), act: 'ad', gone: a.state === 'removed', ico: k.i, rgb: KB_SEC[{ flea: 'flea-market-tab', estate: 'estate-tab', lost: 'lost-found-tab', job: 'jobs-tab', promo: 'alert-promos' }[a.kind]] || '0,255,156',
    kind: k.name + (a.kind === 'lost' && a.sub ? ' · ' + String(a.sub).toLowerCase() : ''), st: [st[0].replace('cab-ad-st-', ''), st[1] || String(a.statusText || '').slice(0, 24) || 'Невідомо'], title: String(a.title || '').trim() || 'Без назви', photo: a.photo,
    meta: [d && !isNaN(d) ? 'подано ' + d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', timeZone: 'Europe/Kyiv' }) : '', cabAdPrice(a), a.kind === 'job' || a.kind === 'promo' ? String(a.sub || '') : ''], note: st[2],
    ask: ['Видалити оголошення?', a.state === 'published' ? `Його більше не буде видно в розділі «${k.name}».` : 'Воно зникне з цього списку.'] };
}
function kbAdHtml(x) {
  const id = escapeHTML(x.id), btn = (act, text, cls) => `<button type="button" class="cab-btn cab-btn-sm ${cls}" data-act="${x.act}-${act}" data-id="${id}">${text}</button>`;
  return `<article class="kb-card kb-ad${x.on ? '' : ' kb-old'}" style="--rgb:${x.rgb}"><div class="kb-ad-in"><div class="kb-ad-pic">${ogIcon(x.ico)}${x.photo ? `<img src="${escapeHTML(getDriveImageUrl(x.photo))}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</div>
    <div class="kb-ad-tx"><span class="kb-st kb-st-${x.st[0]}">${escapeHTML(x.st[1])}</span><h3>${escapeHTML(x.title)}</h3><p>${[x.kind].concat(x.meta).filter(Boolean).map(m => escapeHTML(m.length < 26 ? m.replace(/ /g, '\u00A0') : m)).join(' · ')}</p>${x.note ? `<p class="kb-ad-note">${escapeHTML(x.note)}</p>` : ''}</div></div>
    ${cabAds.confirm === x.id ? `<div class="cab-confirm"><b>${x.ask[0]}</b><span>${escapeHTML(x.ask[1])}</span><div class="cab-row">${btn('del-yes', 'Так, видалити', 'cab-btn-danger')}${btn('del-no', 'Скасувати', 'cab-btn-ghost')}</div></div>`
      : `<div class="kb-ad-end">${x.gone ? btn('del-yes', 'Прибрати зі списку', 'cab-btn-ghost') : btn('del', ogIcon('bin') + 'Видалити', 'cab-btn-ghost')}</div>`}</article>`;
}

// ---- «Мої електрички» ----
function kbDrawTrains(at) {
  const t = kbTrain(), u = trainsTileUpcoming(), rows = trainsTileRows(), pins = myTrains();
  kbPut(at('end'), `<button type="button" class="cab-btn cab-btn-ghost cab-wide" data-act="kb-trains">${ogIcon('train')}Увесь розклад із зупинками</button>`);
  if (!u || !rows) { kbPut(at('next'), kbWait()); kbPut(at('list'), ''); return; }
  const r = t.r;
  kbPut(at('next'), r ? `<div class="kb-card kb-next"><div><small>${t.tomorrow ? 'Завтра перша' : 'Найближча'}${t.mine ? ' ваша' : ''}</small><b>${r.time}</b></div><div><b>${escapeHTML(trainsToText(r.to))}</b><small>${kbTrainWhen(t)}${!t.tomorrow && r.delay ? ` · прибуде о ${svitloClock((r.at != null ? r.at : r.t + r.delay) % 1440)}` : ''}${t.lost ? `<br>${kbLost(t, 'сьогодні ')}` : ''}</small></div></div>` : '');
  // Сьогоднішні вже пішли — одразу завтрашні
  const later = !u.next.length && Array.isArray(trainsTileTomorrow) ? trainsTileRows(trainsTileTomorrow) : null, list = later && later.length ? later : rows, tmr = list !== rows;
  kbPut(at('list'), kbH('train', tmr ? 'Завтра з Вільногірська' : 'Сьогодні з Вільногірська') + (list.length ? `<p class="kb-say">Позначте зірочкою ті, якими їздите, — під будинком буде найближча з них.</p><div class="kb-grid">${list.map(x => {
    const on = pins.includes(x.num), left = x.t + x.delay - u.nowMin, past = !tmr && left < 0;
    const st = x.off ? ` · <em>${TR_OFF[x.off]}</em>` : tmr ? '' : x.delay ? ` · <em>+${svitloDur(x.delay)}</em>` : past ? ' · пішла' : left < 60 ? ` · ${left <= 0 ? 'зараз' : `через ${left} хв`}` : '';
    return `<button type="button" class="kb-tile kb-tr${on ? ' on' : ''}${past ? ' past' : ''}" data-act="tr-pin" data-num="${escapeHTML(x.num)}" aria-pressed="${on}" aria-label="${escapeHTML(`${x.time}, ${trainsToText(x.to)}, № ${x.num}`)}${on ? ' — ваша' : ''}" style="--rgb:${KB_RGB.mytrains}"><span><b>${x.time}</b><span>${escapeHTML(x.to)}</span><small>№ ${escapeHTML(x.num)}${st}</small></span>${ogIcon('star')}</button>`; }).join('')}</div>`
    : '<div class="kb-card kb-mid"><p>Сьогодні рейсів у розкладі немає.</p></div>'));
}

// ---- «Мої номери»: екстрені, свої та з довідника ----
// Довгий запис («+38 (068) 630-90-11») на пів екрана не вміщається — показуємо звичним «068 630 90 11»
function kbPhone(p) {
  const s = String(p).trim(), d = s.replace(/\D/g, '');
  return s.length > 13 && /^380\d{9}$/.test(d) ? `${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8, 10)} ${d.slice(10)}` : s;
}
function kbDrawFav(at) {
  kbPut(at('sos'), kbH('siren', 'Екстрені') + `<div class="kb-sos">${MAINT_SOS.map(x => `<a href="tel:${x[0]}"><b>${x[0]}</b><span>${x[1]}</span></a>`).join('')}</div>`);
  const list = myFavs().map(f => Object.assign({}, myFavResolve(f)));
  kbPut(at('list'), kbH('phone', 'Свої', list.length || '') + (list.length ? `<div class="kb-nums">${list.map(f => `<div class="kb-card kb-num"><div class="kb-num-t"><b>${escapeHTML(f.t)}</b><button type="button" class="kb-x" data-act="fav-del" data-k="${escapeHTML(f.k)}" aria-label="${escapeHTML('Прибрати: ' + f.t)}">${ogIcon('close')}</button></div>${f.p.map(p => { const c = String(p).replace(/[^0-9+]/g, ''); const n = kbPhone(p); return c ? `<a class="kb-call${n.length > 13 ? ' kb-long' : ''}" href="tel:${escapeHTML(c)}">${ogIcon('phone')}<span>${escapeHTML(n)}</span></a>` : ''; }).join('')}</div>`).join('')}</div>`
    : '<p class="kb-say">Збережіть тут потрібне — сантехніка, таксі, реєстратуру — і дзвоніть одним дотиком.</p>'));
  const box = at('add'), guide = !!document.getElementById('city-guide-list-content') && !MAINTENANCE_TABS['city-guide-tab'];
  kbPut(box, kbNumOpen ? `<div class="kb-card">${kbH('plus', 'Новий номер')}<form class="cab-form kb-form2" id="kb-num-form" novalidate>
      <label class="cab-field"><span>Хто це</span><input type="text" id="kb-num-t" maxlength="40" autocomplete="off" placeholder="Сантехнік"></label>
      <label class="cab-field"><span>Телефон</span><input type="tel" id="kb-num-p" maxlength="20" inputmode="tel" autocomplete="off" placeholder="097 123 45 67"></label>
      <button type="submit" class="cab-submit">Зберегти</button><button type="button" class="cab-link" data-act="kb-num">Скасувати</button><div class="cab-msg" id="kb-num-msg" role="status" aria-live="polite"></div></form></div>`
    : `<button type="button" class="kb-add" data-act="kb-num">${ogIcon('plus')}Додати номер</button>${guide ? '<button type="button" class="cab-btn cab-btn-ghost cab-wide" data-act="fav-guide">Додати з довідника</button>' : ''}<p class="cab-fine">Зберігається лише на цьому пристрої.</p>`);
}
function kbNumSave() {
  const t = document.getElementById('kb-num-t'), p = document.getElementById('kb-num-p'), msg = document.getElementById('kb-num-msg');
  const name = t.value.trim().replace(/\s+/g, ' '), phone = p.value.trim().replace(/\s+/g, ' '), n = phone.replace(/\D/g, '').length, list = myFavs();
  const bad = !name ? [t, 'Напишіть, чий це номер.'] : n < 2 || n > 15 || /[^\d\s+()\-–,.]/.test(phone) ? [p, 'Перевірте номер: лише цифри, напр. 097 123 45 67.'] : list.length >= MY_FAV_MAX ? [t, `Уже ${MY_FAV_MAX} номерів — приберіть зайві.`] : null;
  if (bad) { msg.textContent = bad[1]; msg.className = 'cab-msg cab-msg-err'; bad[0].focus(); return; }
  list.unshift({ k: 'own|' + Date.now(), t: name, p: [phone], c: '' });
  mySet(MY_FAV_KEY, list);
  kbNumOpen = false;
  showToast('✅ Номер збережено', 'success');
  kbRender();
}

// ---- «Підтримка» ----
function kbDrawSupport(at) {
  kbPut(at('top'), `<button type="button" class="kb-add" data-act="sup-new">${ogIcon('chat')}Нове звернення</button>`);
  if (!cabUser) { kbPut(at('list'), kbLoginHtml('Відповіді — тут', 'Увійдіть, щоб читати відповіді на свої звернення та писати нам далі.')); return; }
  cabSupDraw(at('list'), h => h.replace(/^<button[^>]*sup-new[\s\S]*?<\/button>/, '')); // кнопка вже вгорі
}

// ---- «Сповіщення» ----
function kbDrawPush(at) {
  if (!cabPushDraft) cabPushDraft = cabPushSaved();
  const sub = cabPushSubscribed(), perm = ('Notification' in window) ? Notification.permission : 'unsupported', ios = isIOS() && !isPWA(), n = sub ? getCurrentCategories().length : 0, k = cabPushDraft.length;
  const note = ios ? '<div class="cab-note"><b>На iPhone — з головного екрана</b><span>Додайте сайт на головний екран і відкрийте його з іконки — тоді сповіщення працюватимуть. Так вимагає Apple.</span><div class="cab-row"><button type="button" class="cab-btn cab-btn-sm" data-act="push-ios">Як додати</button></div></div>'
    : !isPushSupported() ? '<div class="cab-note"><b>Цей браузер не підтримує сповіщення</b><span>Відкрийте сайт у Chrome на Android або встановіть його як застосунок.</span></div>'
    : perm === 'denied' ? `<div class="cab-note"><b>Сповіщення заборонено для сайту</b><span>Дозвольте їх у налаштуваннях браузера: значок ${ogIcon('lock')} біля адреси → «Сповіщення» → «Дозволити». Потім поверніться сюди.</span></div>` : '';
  kbPut(at('top'), `<div class="kb-card kb-pstat${sub ? ' on' : ''}">${ogIcon(sub ? 'bell' : 'belloff')}<div><b>${sub ? 'Увімкнено' : perm === 'denied' ? 'Заборонено' : 'Вимкнено'}</b><span>${sub ? `${n} ${pluralUk(n, 'тема', 'теми', 'тем')} на цьому пристрої` : 'Оберіть теми та увімкніть кнопкою внизу'}</span></div></div>${note}`);
  // Про світло — про свою чергу чи про всі: вибір тут-таки
  kbPut(at('q'), cabPushDraft.includes('svitlo') && kbQueues().length ? `<div class="kb-card kb-pq"><b>${ogIcon('bulb')}Світло — ${getSvitloChoice() ? `лише про чергу ${escapeHTML(getSvitloChoice().split('|').pop())}` : 'про всі черги'}</b>${kbQueueBtns(!getSvitloChoice())}</div>` : '');
  const list = at('list');
  if (!list.firstChild) {
    const g = {};
    PUSH_CATEGORIES.forEach(c => { (g[c.group] = g[c.group] || []).push(c); });
    list.innerHTML = Object.keys(g).map(name => `<h2 class="kb-h"><span>${escapeHTML(name)}</span></h2><div class="kb-topics">${g[name].map(c => `<button type="button" role="switch" class="kb-topic" data-act="kb-topic" data-cat="${escapeHTML(c.id)}" title="${escapeHTML(c.desc)}">${ogIcon(NX_PUSH[c.id] || 'bell')}<span>${escapeHTML(c.name)}</span><i>${ogIcon('check')}</i></button>`).join('')}</div>`).join('');
  }
  list.querySelectorAll('[data-cat]').forEach(b => { const on = cabPushDraft.includes(b.dataset.cat); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
  kbPut(at('end'), `<div class="cab-prow"><button type="button" class="cab-btn cab-btn-sm cab-btn-ghost" data-act="push-all">Обрати все</button><button type="button" class="cab-btn cab-btn-sm cab-btn-ghost" data-act="push-none">Зняти все</button></div>`
    + (!sub ? '' : cabPushConfirmOff ? '<div class="cab-confirm"><b>Вимкнути всі сповіщення?</b><span>Увімкнути знову можна будь-коли.</span><div class="cab-row"><button type="button" class="cab-btn cab-btn-sm cab-btn-danger" data-act="push-off-yes">Так, вимкнути</button><button type="button" class="cab-btn cab-btn-sm cab-btn-ghost" data-act="push-off-no">Скасувати</button></div></div>'
      : '<button type="button" class="cab-link cab-link-danger" data-act="push-off">Вимкнути всі сповіщення</button>'));
  kbPut(at('bar'), !sub ? (ios ? '<button type="button" class="kb-add" data-act="push-ios">Увімкнути сповіщення</button>'
    : `<button type="button" class="kb-add" data-act="push-on"${isPushSupported() && perm !== 'denied' && k ? '' : ' disabled'}>Увімкнути · ${k} ${pluralUk(k, 'тема', 'теми', 'тем')}</button>`)
    : cabPushDirty() ? '<button type="button" class="kb-add" data-act="push-save">Зберегти зміни</button>' : '');
}

// ---- Дії. true — оброблено тут, решту робить app.js (cabAction) ----
function kbAction(act, btn) {
  if (act === 'kb-light') tileAction('svitlo');
  else if (act === 'kb-q') { kbPick = !kbPick; kbRender(); }
  else if (act === 'kb-q-set') { kbPick = false; kbQueueSet(btn.dataset.id); kbRender(); }
  else if (act === 'kb-topic') { const id = btn.dataset.cat, d = cabPushDraft || []; cabPushDraft = d.includes(id) ? d.filter(x => x !== id) : d.concat(id); cabPushConfirmOff = false; kbRender(); }
  else if (act === 'kb-num') { kbNumOpen = !kbNumOpen; kbRender(); const i = document.getElementById('kb-num-t'); if (i) i.focus(); }
  else if (act === 'kb-trains') cabGoSection('trains', 'schedule');
  else if (act === 'view-bonus') bnOpenCab();
  else if (/^view-/.test(act) && KB_TITLES[act.slice(5)]) cabShowView(act.slice(5));
  else return false;
  return true;
}
function kbSubmit(form) {
  if (form.id !== 'kb-num-form') return false;
  kbNumSave();
  return true;
}
// Кабінет щойно відкрили: вікна засвічуються, під'їжджає електричка — один раз, а не щоразу, як повертаються з плитки
function kbShown() {
  kbPick = false; kbNumOpen = false; kbTop = 0; kbHold = 0;
  kbRender();
  const s = document.getElementById('kb-scene');
  if (s && cabView === 'home') { s.classList.remove('kb-go'); void s.offsetWidth; s.classList.add('kb-go'); setTimeout(() => s.classList.remove('kb-go'), 2200); }
  try { if (cabUser && typeof prCabTileHtml === 'function' && prCabTileHtml()) prLoadMine().then(renderCabinet); if (cabUser && kbBonus()) bnCab(); } catch (e) {}
}
