// «Комунальні послуги» (22.12.2026): плитки світла, газу, води й квартплати — сайт постачальника та показання
// лічильника (коли й куди передавати) — і скільки що коштує. Назви, сайти, тарифи, строки — data/komunalni.yaml,
// вантажимо, лише коли розділ відкрили.
// Нове (29.12.2026) — поки що в беті (?tiles=1): свій файл даних komunalni-beta.yaml, способи передачі світла й газу,
// аварійні телефони, дні показань на плитці головної, три спроби завантаження. Решта бачить усе, як було
const KU_NEW = document.documentElement.classList.contains('beta-mode');

// Неонові малюнки: колір послуги й контур, який світиться. Єдиний розділ, де картки не кольору розділу, а кожна свого:
// 27.12.2026 їх робили одноколірними — «верни предыдушую расветку. она прикольнее была»
const KU_ICONS = {
  light: ['255,213,74', 'M13.2 2.2 4.4 13.4h6.7l-1 8.4 8.9-11.4h-6.8z'],
  gas: ['255,140,66', 'M12.3 2.3c.4 3.1 1.9 4.8 3.4 6.5 1.6 1.8 2.9 3.6 2.9 6.2a6.6 6.6 0 0 1-13.2 0c0-2.3 1-4 2.3-5.4.2 1.5.9 2.5 2 3 .3-4 .7-7.3 2.6-10.3zM12.1 21.4a2.9 2.9 0 0 1-2.8-3c0-1.7 1.3-2.5 2.2-4 1.6 1 3.3 2.2 3.3 4.2a2.7 2.7 0 0 1-2.7 2.8z'],
  water: ['64,190,255', 'M12 2.4c3 3.9 6.7 7.7 6.7 12.2a6.7 6.7 0 0 1-13.4 0C5.3 10.1 9 6.3 12 2.4zM8.6 14.8a3.5 3.5 0 0 0 3.3 3.5'],
  home: ['196,150,255', 'M3.2 11 12 3.2l8.8 7.8M5.4 9.2v11.4h13.2V9.2M9.7 20.6v-6.2h4.6v6.2'],
  trash: ['132,224,96', 'M4.2 6.7h15.6M9.3 6.5V4h5.4v2.5M6.2 6.9l.9 13.4h9.8l.9-13.4M10.2 10.6v6M13.8 10.6v6'],
  sun: ['255,190,61', 'M12 7.8a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4zM12 2.3v2.3M12 19.4v2.3M2.3 12h2.3M19.4 12h2.3M5.1 5.1l1.7 1.7M17.2 17.2l1.7 1.7M18.9 5.1l-1.7 1.7M6.8 17.2l-1.7 1.7'],
  moon: ['150,172,255', 'M20.6 14.3A8.8 8.8 0 1 1 9.7 3.4a7 7 0 0 0 10.9 10.9z'],
  // «Куди й як передати»
  phone: ['96,232,140', 'M7.2 3.3h2.7l1.5 4.2-2.2 1.7a12 12 0 0 0 5.6 5.6l1.7-2.2 4.2 1.5v2.7a2.6 2.6 0 0 1-2.8 2.6C10.5 18.9 5.1 13.5 4.6 6.1a2.6 2.6 0 0 1 2.6-2.8z'],
  chat: ['64,190,255', 'M12 3.9c4.9 0 8.7 3.1 8.7 7.2s-3.8 7.2-8.7 7.2c-1.1 0-2.1-.2-3.1-.5l-4.2 2.3 1.1-3.9c-1.6-1.3-2.5-3.1-2.5-5.1 0-4.1 3.8-7.2 8.7-7.2zM8.3 11.1h.01M12 11.1h.01M15.7 11.1h.01'],
  box: ['255,190,61', 'M4 10.2h16v9.6H4zM4 10.2l2.5-5.8h11l2.5 5.8M8.7 7.3h6.6'],
  telegram: ['84,196,255', 'M20.9 4 3.1 11l5.5 2.1 9.6 6.7zM20.9 4 8.6 13.1l1 5.9 2.9-3.2'],
  cabinet: ['88,226,214', 'M12 4a3.9 3.9 0 1 0 0 7.8A3.9 3.9 0 0 0 12 4zM4.6 20.2c.4-3.5 3.5-5.6 7.4-5.6s7 2.1 7.4 5.6'],
  app: ['255,150,84', 'M8.7 2.7h6.6a2.3 2.3 0 0 1 2.3 2.3v14a2.3 2.3 0 0 1-2.3 2.3H8.7A2.3 2.3 0 0 1 6.4 19V5a2.3 2.3 0 0 1 2.3-2.3zM10.7 18h2.6'],
  // Доставка газу — труба з вентилем; аварійні телефони — сирена
  pipe: ['255,178,120', 'M2.6 11.4h18.8M2.6 17.4h18.8M6.2 9.2v10.4M17.8 9.2v10.4M12 11.4V6.2M8.2 4.6h7.6'],
  sos: ['255,96,96', 'M7 18v-6a5 5 0 0 1 10 0v6M5 21a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-1a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2zM12 12v6M12 2v1.6M4.6 4.9l1.2 1.2M19.4 4.9l-1.2 1.2M1.8 12h1.6M20.6 12h1.6'],
  other: ['46,229,157', 'M12 3.2a8.8 8.8 0 1 0 0 17.6 8.8 8.8 0 0 0 0-17.6zM12 8v4.4l3 1.8']
};
let kuData = null;   // { services, tariffs, sos, note } з файлу
let kuDrawn = 0;     // за який день намальовано розділ
let kuCostOpen = false; // чи розгорнуто тарифи («Скільки коштує»)
let kuWaysOpen = -1; // у якої плитки розгорнуто «Куди й як передати» (номер; -1 — у жодної)

// ---- Дні. День — номером (скільки діб від 1970-го): різниця рахується без годин і переведення стрілок ----
function kuNo(y, m, d) { return Date.UTC(y, m, d) / 864e5; }
function kuParts(no) { const d = new Date(no * 864e5); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate() }; }
function kuToday() { const n = getKyivNow(); return kuNo(n.getFullYear(), n.getMonth(), n.getDate()); }
// Число місяця; 31-го там, де лише 28 чи 30 днів, — останній день
function kuInMonth(y, m, d) { return Math.min(kuNo(y, m, d), kuNo(y, m + 1, 1) - 1); }
// Строк передачі, що закінчується в місяці (y, m): перший і останній день
function kuTerm(t, y, m) {
  return { from: t.lastDays ? kuNo(y, m, 1) - t.lastDays : kuInMonth(y, t.from > t.to ? m - 1 : m, t.from), to: kuInMonth(y, m, t.to) };
}
// Строк, що триває в день today, а як ні — найближчий наступний. read — коли знімати показання (0 — не вказано)
function kuNext(meter, today) {
  const { y, m } = kuParts(today);
  let t = kuTerm(meter, y, m);
  if (t.to < today) t = kuTerm(meter, y, m + 1);
  const p = kuParts(t.to), open = t.from <= today;
  return { from: t.from, to: t.to, open, days: open ? t.to - today + 1 : t.from - today, read: meter.readLastDay ? kuNo(p.y, p.m, 1) - 1 : 0 };
}
// Число й місяць не рвуться між рядками (\u00a0)
function kuDate(no) { const p = kuParts(no); return `${p.d}\u00a0${UA_MONTHS_GENITIVE[p.m]}`; }
function kuWhen(t) { return kuParts(t.from).m === kuParts(t.to).m ? `${kuParts(t.from).d}–${kuDate(t.to)}` : `${kuDate(t.from)}\u00a0– ${kuDate(t.to)}`; }

// ---- Розмітка ----
const KU_CHEVRON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9.5 6 6 6-6"/></svg>';
function kuNeon(icon) {
  const d = KU_ICONS[icon][1];
  return `<svg class="ku-neon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/><path class="ku-core" d="${d}"/></svg>`;
}
const KU_OUT = '<svg viewBox="6.5 6.5 11 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 16 16 8M9.5 8H16v6.5"/></svg>';
// Будинок для плитки без показань (квартплата), 7 поверхів: вікна по черзі засвічуються й гаснуть (kuWin у komunalni.css)
const KU_HOUSE = '<svg class="ku-house" viewBox="0 0 140 132.5" preserveAspectRatio="xMidYMax" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 130.5h134M17 130.5V17h106v113.5M12 17h116M31 17V9h9v8M106 17V4M101 8h10"/><path d="M63 130.5v-16h14v16"/></g>'
  + [0, 1, 2, 3, 4, 5, 6].map(y => [0, 1, 2, 3, 4, 5].map(x => y === 6 && (x === 2 || x === 3) ? '' : `<rect x="${24.5 + x * 16}" y="${23 + y * 15.5}" width="11" height="9.5" rx="1.6" style="--w:${(x * 5 + y * 7) % 11}"/>`).join('')).join('') + '</svg>';
// Плитка послуги: угорі — кабінет на сайті постачальника (натискається весь верх), під рискою — показання.
// Немає показань — будинок, і на сайт веде вся плитка; у квартплати під рискою — кошторис (kvartplata.js)
function kuTile(s, i, today) {
  const site = s.site && ` href="${escapeHTML(s.site)}" target="_blank" rel="noopener"`, tag = site ? 'a' : 'div', term = s.meter && kuNext(s.meter, today), kv = kuHasKv(s);
  return `<div class="ku-t${term && term.open ? ' on' : ''}${i === kuWaysOpen ? ' ku-wo' : ''}" style="--rgb:${KU_ICONS[s.icon][0]}">`
    + `<${tag} class="ku-ta"${site}><span class="ku-th">${kuNeon(s.icon)}<b>${escapeHTML(s.name)}</b></span> <small>${escapeHTML(s.company)}</small>`
    + (site && ` <span class="ku-cab"><b>Особистий кабінет</b> <small>на сайті${KU_OUT}</small></span>`) + (term || kv ? '' : KU_HOUSE) + `</${tag}>`
    + (term ? kuMeter(s.meter, term, i, today) : kv ? kvTile(i) : '') + '</div>';
}
// Показання в плитці: коли передавати і кнопка. Барабани лічильника — скільки днів чекати чи лишилось — з'являються
// за KU_SOON днів до початку й стоять до кінця строку; остання цифра червона — ще рано, зелена — можна
const KU_SOON = 3;
function kuMeter(m, t, i, today) {
  const word = pluralUk(t.days, 'день', 'дні', 'днів');
  const what = !t.open ? 'до початку' : t.days === 1 ? 'останній' : 'лишилось';
  const wheels = String(t.days).padStart(2, '0').split('').map(d => `<i style="--d:${d}"></i>`).join('');
  const read = t.read && !t.open ? `<small${t.read === today ? ' class="ku-now"' : ''}>зніміть ${t.read === today ? 'сьогодні' : kuDate(t.read)}</small>` : '';
  const go = kuHasWays(m) ? `<button type="button" class="ku-go" aria-expanded="${i === kuWaysOpen}" aria-controls="ku-ww${i}" onclick="kuWaysToggle(${i})"><b>Передати</b> <small>куди і як</small>${KU_CHEVRON}</button>`
    : m.link ? `<a class="ku-go" href="${escapeHTML(m.link)}" target="_blank" rel="noopener"><b>Передати</b> <small>${escapeHTML(m.how)}</small></a>` : '';
  const count = t.open || t.days <= KU_SOON ? `<div class="ku-w" role="img" aria-label="${!t.open ? `${t.days} ${word} ${what}` : t.days === 1 ? 'останній день' : `${what} ${t.days} ${word}`}"><span>${wheels}</span><p><b>${word}</b><small>${what}</small></p></div>` : '';
  return `<div class="ku-tm"><p class="ku-tl">показання</p>${count}<div class="ku-td"><b>${t.open ? `до\u00a0${kuDate(t.to)} включно` : kuWhen(t)}</b>${m.company ? `<small>${escapeHTML(m.company)}</small>` : ''}${read}</div>${go}</div>`;
}
// «Куди й як передати»: телефони, онлайн і скриньки — окремою карткою під плитками, хвостик показує на свою плитку
function kuHasWays(m) { return !!(m && m.phones.length + m.online.length + m.boxes.length); }
function kuHasKv(s) { return typeof kvOn === 'function' && kvOn(s); }
function kuWays(s, i) {
  const m = s.meter;
  if (kuHasKv(s)) return kvCard(s, i);
  if (!kuHasWays(m)) return '';
  const group = (icon, title, html) => html ? `<div class="ku-wg" style="--rgb:${KU_ICONS[icon][0]}"><p>${kuNeon(icon)}${title}</p>${html}</div>` : '';
  const online = m.online.map(o => `<a class="ku-wa" style="--rgb:${KU_ICONS[o.icon][0]}" href="${escapeHTML(o.link)}" target="_blank" rel="noopener">${kuNeon(o.icon)}<span><b>${escapeHTML(o.name)}</b><small>${escapeHTML(o.note)}</small></span></a>`).join('');
  const phone = (p) => p.note ? `<a class="ku-wa ku-wn ku-wp" href="${kuTel(p.number)}"><span><b>${escapeHTML(p.number)}</b><small>${escapeHTML(p.note)}</small></span></a>` : phoneLinkHtml(p.number, 'ku-wa ku-wn');
  return `<div class="ku-ww${i === kuWaysOpen ? ' ku-wo' : ''}${KU_NEW && !m.boxes.length ? ' ku-w2' : ''}" id="ku-ww${i}" style="--rgb:${KU_ICONS[s.icon][0]};--c2:${i % 2};--c4:${i % 4}"><div class="ku-wh">${kuNeon(s.icon)}<b>Куди і як передати</b><button type="button" class="ku-up" aria-label="Згорнути" onclick="kuWaysToggle(${i})">${KU_CHEVRON}</button></div>`
    + group('phone', 'Телефоном', m.phones.length && `<div class="ku-wl">${m.phones.map(phone).join('')}</div>`)
    + group('chat', 'Онлайн', online && `<div class="ku-wl">${online}</div>`)
    + group('box', 'У скриньку', m.boxes.length && `<ul class="ku-wb">${m.boxes.map(b => `<li><b>${escapeHTML(b.name)}</b>${b.address ? ` <span>${escapeHTML(b.address)}</span>` : ''}</li>`).join('')}</ul>`) + '</div>';
}
function kuTel(number) { return 'tel:' + number.replace(/[^\d+]/g, ''); }
function kuWaysToggle(i) {
  kuWaysOpen = kuWaysOpen === i ? -1 : i;
  const tiles = document.querySelectorAll('#utilities-content .ku-t'), box = document.getElementById('ku-ww' + i);
  tiles.forEach((t, n) => {
    t.classList.toggle('ku-wo', n === kuWaysOpen);
    const btn = t.querySelector('button.ku-go');
    if (btn) btn.setAttribute('aria-expanded', n === kuWaysOpen);
  });
  document.querySelectorAll('#utilities-content .ku-ww').forEach(w => w.classList.toggle('ku-wo', w.id === 'ku-ww' + kuWaysOpen));
  if (kuWaysOpen === i && box.classList.contains('kv')) kvShow();
  if (kuWaysOpen === i) siteStat(box.classList.contains('kv') ? 'utilities_kv' : 'utilities_ways', 'utilities');
  if (kuWaysOpen === i) kuBring(box, box.offsetHeight > innerHeight - 110 ? 'start' : 'nearest', true); else kuBring(tiles[i], 'nearest');
}
// Розгорнули — підводимо блок, щоб його було видно цілим; згорнули — картка лишається на виду
function kuBring(box, block, smooth) {
  box.scrollIntoView({ block, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' });
}
// Скільки коштують. Сума рядків: «51,84» + «17,81» = «69,65», знаків після коми — як у найточнішої ціни
function kuSum(rows) {
  return rows.reduce((n, r) => n + Number(r.price.replace(',', '.')), 0).toFixed(Math.max(...rows.map(r => (r.price.split(',')[1] || '').length))).replace('.', ',');
}
function kuRow(name, price, unit, cls = '') { return `<div class="ku-r${cls}"><span>${escapeHTML(name)}</span><b>${escapeHTML(price)}</b>${unit ? `<small>${escapeHTML(unit)}</small>` : ''}</div>`; }
// Нові ціни з певного дня: до кінця того місяця видно обидві — у січні ще платять за грудень, за старими, — далі самі нові
function kuBoth(t, day) { const p = kuParts(t.newFrom); return t.newFrom > 0 && day < kuNo(p.y, p.m + 1, 1); }
function kuTable(t) {
  const line = (name, was, now, cls = '') => `<tr${cls}><th scope="row">${escapeHTML(name)}</th><td>${escapeHTML(was)}</td><td>${escapeHTML(now)}</td></tr>`, lines = (list) => list.map(r => line(r.name, r.price, r.next)).join('');
  return `<div class="ku-tb"><table><thead><tr><td>${escapeHTML(t.rows[0].unit)}</td><th scope="col">до\u00a0${kuDate(t.newFrom - 1).replace('\u00a0', '<br>')}</th><th scope="col">з\u00a0${kuDate(t.newFrom)}<br>${kuParts(t.newFrom).y}</th></tr></thead><tbody>`
    + lines(t.rows) + (t.total ? line(t.total, kuSum(t.rows), kuSum(t.rows.map(r => ({ price: r.next }))), ' class="ku-tt"') : '') + '</tbody>'
    + (t.extraNew ? `<tbody class="ku-te"><tr><th scope="rowgroup" colspan="2">${kuExtraName(t)}</th><td></td></tr>${lines(t.extra)}</tbody>` : '') + '</table></div>';
}
// «Абонплата окремо, грн на місяць»: одиниця одна на всі рядки, тож стоїть у підписі
function kuExtraName(t) { return escapeHTML(t.extraName) + (t.extraUnit ? `, <small>${escapeHTML(t.extraUnit)}</small>` : ''); }
// Картка тарифу: одна ціна — пів ширини, день/ніч чи кілька рядків — на всю
function kuTariff(t, i, day, alone) {
  const both = kuBoth(t, day), fresh = (list) => t.newFrom && !both ? list.map(r => ({ ...r, price: r.next })) : list, now = fresh(t.rows);
  const rows = (list) => list.map(r => kuRow(r.name, r.price, r.unit)).join('');
  const zones = t.zones.map(z => `<div style="--rgb:${KU_ICONS[z.icon][0]}" class="ku-z ku-${z.icon}">${kuNeon(z.icon)}<p><b>${escapeHTML(z.name)}</b><small>${escapeHTML(z.hours)}</small></p><strong>${escapeHTML(z.price)}</strong></div>`).join('');
  const long = t.zones.some(z => z.price.length > 5) ? ' ku-zl' : '', one = t.one ? `<div class="ku-one"><p><b>${escapeHTML(t.one.name)}</b><small>${escapeHTML(t.one.hours)}</small></p><strong>${escapeHTML(t.one.price)}</strong></div>` : '';
  return `<div class="ku-p${zones || t.rows.length ? ' ku-wide' : alone ? ' ku-line' : ''}" style="--rgb:${KU_ICONS[t.icon][0]};--i:${i}"><div class="ku-ph">${kuNeon(t.icon)}<b>${escapeHTML(t.name)}</b></div>`
    + one + (t.zonesName ? `<p class="ku-zn">${escapeHTML(t.zonesName)}</p>` : '')
    + (zones ? `<div class="ku-zs${long}">${zones}</div>` : both ? kuTable(t) : t.rows.length ? rows(now) + (t.total ? kuRow(t.total, kuSum(now), 'грн', ' ku-sum') : '') : alone ? `<div class="ku-lz"><strong>${escapeHTML(t.price)}</strong></div>` : `<strong>${escapeHTML(t.price)}</strong>`)
    + (t.extra.length && !(both && t.extraNew) ? `<div class="ku-ex"><p>${kuExtraName(t)}</p>${rows(fresh(t.extra))}</div>` : '')
    + (t.unit ? `<div class="ku-u">${escapeHTML(t.unit)}</div>` : '') + (t.note ? `<small class="ku-pn">${escapeHTML(t.note)}</small>` : '') + '</div>';
}
// «Скільки коштує»: згорнуто — помітна картка, де по черзі спалахують послуги (kuStep у komunalni.css); натиснули — усі тарифи
function kuCost(list, day) {
  // Вузькі картки (одна ціна) стоять по дві; лишилась без пари — розтягуємо її рядком на всю ширину
  let pair = 0;
  const alone = list.map((t, i) => { const slim = (x) => !!x && !x.zones.length && !x.rows.length; pair = slim(t) ? pair + 1 : 0; return KU_NEW && pair % 2 === 1 && !slim(list[i + 1]); });
  const news = list.find(t => t.newName && kuBoth(t, day));
  const roll = (cls, html) => `<span class="ku-roll ${cls}" aria-hidden="true"><span>${list.map(t => `<i style="--rgb:${KU_ICONS[t.icon][0]}">${html(t)}</i>`).join('')}</span></span>`;
  return `<div class="ku-cost${kuCostOpen ? ' ku-open' : ''}" style="--n:${list.length}">${news ? `<span class="ku-new" style="--rgb:${KU_ICONS[news.icon][0]}">${escapeHTML(news.newName)} з\u00a0${kuDate(news.newFrom)}</span>` : ''}<button type="button" class="ku-cb" aria-expanded="${kuCostOpen}" onclick="kuCostToggle(!kuCostOpen)"><span class="ku-ci">`
    + roll('ku-ri', t => kuNeon(t.icon)) + '<span class="ku-ct"><b>Скільки коштує</b>' + roll('ku-rw', t => escapeHTML(t.name.charAt(0).toLowerCase() + t.name.slice(1)) + '?') + '<small>що і за що платити</small></span>'
    + `<span class="ku-show">Показати тарифи${KU_CHEVRON}</span><span class="ku-up">${KU_CHEVRON}</span></span></button>`
    + `<div class="ku-ps">${list.map((t, i) => kuTariff(t, i, day, alone[i])).join('')}</div><button type="button" class="ku-cl" onclick="kuCostToggle(false)">Згорнути тарифи${KU_CHEVRON}</button></div>`;
}
function kuCostToggle(open) {
  const box = document.querySelector('.ku-cost');
  if (!box) return;
  kuCostOpen = open;
  box.classList.toggle('ku-open', open);
  box.querySelector('.ku-cb').setAttribute('aria-expanded', open);
  if (open) siteStat('utilities_cost', 'utilities');
  kuBring(box, open ? 'start' : 'nearest', open);
}
// Аварійні телефони: весь рядок набирає номер
function kuSos(sos) {
  return sos.rows.length ? `<div class="ku-sos" style="--rgb:${KU_ICONS.sos[0]}"><p class="ku-sh">${kuNeon('sos')}<b>${escapeHTML(sos.name)}</b><small>${escapeHTML(sos.note)}</small></p>`
    + sos.rows.map(r => `<a class="ku-sr" style="--rgb:${KU_ICONS[r.icon][0]}" href="${kuTel(r.phone)}">${kuNeon(r.icon)}<span><b>${escapeHTML(r.name)}</b><small>${escapeHTML(r.company)}</small></span><strong>${escapeHTML(r.phone)}</strong></a>`).join('') + '</div>' : '';
}
// Строки передачі, що тривають сьогодні, — разом ті, що закінчуються одного дня; найближчий — перший
function kuTerms(list, today) {
  const by = [];
  list.forEach(s => {
    const t = s.meter && kuNext(s.meter, today), same = t && by.filter(g => g.to === t.to)[0];
    if (t && t.open) { if (same) same.list.push(s); else by.push({ to: t.to, list: [s] }); }
  });
  return by.sort((a, b) => a.to - b.to);
}
// Плитка на головній: у ці дні замість переліку послуг — що й до якого числа передати. Дата цифрами, як на плитці світла:
// з місяцем словом рядок на телефоні не вміщається
function kuShort(no) { const p = kuParts(no); return String(p.d).padStart(2, '0') + '.' + String(p.m + 1).padStart(2, '0'); }
function kuHome() {
  const box = document.querySelector('#tile-home .th-tile[data-tab="utilities-tab"] .th-d');
  if (!box || !kuData) return;
  if (box.dataset.was === undefined) box.dataset.was = box.innerHTML;
  const terms = kuTerms(kuData.services, kuToday());
  const html = terms.length ? '<span class="ku-ht">Показання:' + terms.map(g => `<b>${g.list.map(s => `<i style="--rgb:${KU_ICONS[s.icon][0]}">${escapeHTML(s.name.toLowerCase())}</i>`).join(', ')} до\u00a0${kuShort(g.to)}</b>`).join('') + '</span>' : box.dataset.was;
  if (box.dataset.now !== html) { box.dataset.now = html; box.innerHTML = html; }
}
function kuRender() {
  const box = document.getElementById('utilities-content');
  if (!box || !kuData) return;
  const day = kuDrawn = kuToday(), list = kuData.services, tiles = list.map((s, i) => kuTile(s, i, day)), ways = list.map(kuWays);
  // На телефоні плитки по дві, і картка «Куди й як передати» розкривається одразу під рядом своєї плитки
  const grid = KU_NEW ? tiles.map((t, i) => t + (i % 2 ? ways[i - 1] + ways[i] : i === list.length - 1 ? ways[i] : '')) : tiles.concat(ways);
  box.innerHTML = `<div class="ku-ts${KU_NEW ? ' ku-tn' : ''}">${grid.join('')}</div>`
    + (kuData.tariffs.length ? kuCost(kuData.tariffs, day) : '')
    + kuSos(kuData.sos)
    + (kuData.note && (!KU_NEW || kuTerms(list, day).length) ? `<p class="ku-note">${escapeHTML(kuData.note)}</p>` : '');
  if (KU_NEW) kuHome();
}

// ---- Дані ----
function kuParse(raw) {
  const str = (v) => v == null ? '' : String(v).trim(), url = (v) => /^https:\/\//.test(str(v)) ? str(v) : '';
  const tel = (v) => typeof v === 'number' && v > 999 ? '0' + v : str(v); // без лапок файл губить перший нуль
  const day = (v) => Number.isInteger(v) && v >= 1 && v <= 31 ? v : 0;
  const list = (v) => (Array.isArray(v) ? v : []).filter(Boolean), icon = (v) => Object.keys(KU_ICONS).includes(v) ? v : 'other';
  const meter = (v) => {
    if (!v || typeof v !== 'object') return null;
    const t = { company: str(v.company), from: day(v.from), to: day(v.to), lastDays: day(v.last_days), readLastDay: v.read_last_day === true, how: str(v.how), link: url(v.link),
      phones: list(v.phones).map(p => typeof p === 'object' ? { number: tel(p.number), note: str(p.note) } : { number: tel(p), note: '' }).filter(p => p.number.replace(/\D/g, '').length > 8),
      online: list(v.online).map(o => ({ name: str(o.name), icon: icon(o.icon), link: url(o.link), note: str(o.note) })).filter(o => o.name && o.link),
      boxes: list(v.boxes).map(b => typeof b === 'object' ? { name: str(b.name), address: str(b.address) } : { name: str(b), address: '' }).filter(b => b.name)
    };
    return t.to && (t.from || t.lastDays) ? t : null;
  };
  // Ціна — «51,84». Якщо в файлі забули лапки чи поставили крапку, теж зрозуміємо: 51.84, 3.6 → «51,84», «3,60»
  const price = (v) => {
    const p = (typeof v === 'number' ? v.toFixed(Math.max(2, (String(v).split('.')[1] || '').length)) : str(v)).replace('.', ',');
    return /^\d+(,\d+)?$/.test(p) ? p : '';
  };
  const rows = (v) => list(v).map(r => ({ name: str(r.name), icon: icon(r.icon), hours: str(r.hours), price: price(r.price), next: price(r.new) || price(r.price), unit: str(r.unit) || 'грн' })).filter(r => r.name && r.price);
  const services = list(raw && raw.services).map(s => ({
    name: str(s.name), icon: icon(s.icon), company: str(s.company), site: url(s.site), meter: meter(s.meter)
  })).filter(s => s.name && (s.site || s.meter));
  const changes = (v) => v.some(r => r.next !== r.price);
  const tariffs = list(raw && raw.tariffs).map(t => {
    const own = rows(t.rows), more = t.extra || {}, extraUnit = str(more.unit), extra = rows(more.rows).map(r => extraUnit ? { ...r, unit: '' } : r), from = parseScheduleDate(t.new_from);
    return {
      name: str(t.name), icon: icon(t.icon), price: price(t.price), unit: str(t.unit), note: str(t.note), zones: rows(t.zones), zonesName: str(t.zones_name), one: rows([t.one])[0] || null, rows: own, total: str(t.total),
      newFrom: from && own.length && changes([...own, ...extra]) ? Date.parse(from.iso) / 864e5 : 0, newName: str(t.new_name),
      extraName: str(more.name), extraUnit, extra, extraNew: changes(extra)
    };
  }).filter(t => t.name && (t.price || t.zones.length || t.rows.length));
  const help = (raw && raw.sos) || {}, sos = {
    name: str(help.name), note: str(help.note),
    rows: list(help.rows).map(r => ({ name: str(r.name), icon: icon(r.icon), company: str(r.company), phone: tel(r.phone) })).filter(r => r.name && /\d{3}/.test(r.phone.replace(/\D/g, '')))
  };
  return { services, tariffs, sos, note: str(raw && raw.note) };
}
// Файл із сервера. Зв'язок обірвався — ще дві спроби, через 2 і 4 секунди, як у решті розділів
async function kuGet(url, read) {
  for (const wait of KU_NEW ? [2000, 4000, 0] : [0]) {
    try {
      const res = await (KU_NEW ? fetchWithTimeout : fetch)(url + '?v=' + Date.now());
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await read(res);
    } catch (e) { if (!wait) throw e; }
    await sleep(wait);
  }
}
async function loadUtilitiesData() {
  const failed = () => { if (!kuData) showSectionFailure('utilities-content', 'loadUtilitiesData', 'komunalni'); };
  if (!yamlReady('komunalni', loadUtilitiesData, failed)) return;
  const box = document.getElementById('utilities-content');
  if (KU_NEW && !kuData && box) box.innerHTML = '<div class="empty-msg">Завантаження...</div>'; // натиснули «Спробувати ще раз» — видно, що пробуємо
  try {
    const data = kuParse(jsyaml.load(await kuGet(`./data/komunalni${KU_NEW ? '-beta' : ''}.yaml`, r => r.text())));
    if (!data.services.length) throw new Error('у файлі немає жодної послуги');
    const changed = dataChanged('render_utilities', data);
    if (kuData && !changed) return;
    kuData = data;
    kuRender();
  } catch (e) { logSectionError('комунальні послуги', e); invalidateRender('render_utilities'); failed(); }
}
// Розділ відкрили (switchAppTab в app.js): уже завантажене — одразу, а файл перечитуємо — раптом щось змінили
function kuOpen() { kuCostOpen = false; kuWaysOpen = -1; kuRender(); loadUtilitiesData(); }
// Сайт відкрили нагадуванням про лічильники (/#utilities), і розділ відкрився раніше, ніж завантажився цей файл
{ const t = document.getElementById('utilities-tab'); if (t && t.classList.contains('active')) kuOpen(); }
// Телефон пролежав з відкритим розділом до наступного дня — перемальовуємо за новою датою
document.addEventListener('visibilitychange', () => { if (!document.hidden && kuData && kuDrawn !== kuToday()) { if (typeof kvReset === 'function') kvReset(); kuRender(); } });
// Плитці на головній теж потрібні строки: файл читаємо у фоні, коли сторінка вже завантажилась. Не вийшло — плитка лишається звичайною
if (KU_NEW) {
  const quiet = () => { if (!kuData && yamlReady('komunalni-home', quiet, () => {})) kuGet('./data/komunalni-beta.yaml', r => r.text()).then(t => { if (!kuData) { const d = kuParse(jsyaml.load(t)); if (d.services.length) { kuData = d; dataChanged('render_utilities', d); kuRender(); } } }).catch(e => logSectionError('плитка комунальних послуг', e)); };
  const start = () => setTimeout(quiet, 900);
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
}
