// «Вакансії та резюме» (26.12.2026; назва — RB_TITLE, спершу була «Робота»): плитка «Вакансії» стає плиткою з двома частинами —
// «Вакансії» і «Шукаю роботу».
// У «Шукаю роботу» — анкети мешканців: людина коротко розповідає про себе, а роботодавець їй телефонує.
// У ній — вибір «Всі | Повний день | Підробіток»; вибір у «Вакансіях» — у js/app.js (jobsBarHtml).
// Анкету подають з кабінету (як барахолку), кожну перевіряє адміністратор у боті, видно її 30 днів.
// Дані — аркуш «Шукаю роботу» тієї самої таблиці, що й решта оголошень; пише туди скрипт сайту (Code.gs).
// Для всіх — з 26.12.2026.
// Файл стоїть після rozdily.js і kabinet.js (звідти картки, значки й кабінет) і перед app.js: той наприкінці кличе rbJoin().

function rbOn() { return typeof nxOn === 'function' && nxOn(); }

const RB_TITLE = 'Вакансії та резюме'; // назва розділу: заголовок і плитка на головній (там вона ще й у index.html — щоб напис не мінявся під час завантаження)
const RB_DAYS = 30; // скільки днів видно анкету
const RB_RGB = typeof NX_RGB !== 'undefined' ? NX_RGB['seek-tab'] : ''; // усі кольори — в js/rozdily.js; без нього вкладки немає
const RB_WORK = { all: 'Всі', full: 'Повний день', part: 'Підробіток' };
// Форми резюме й вакансії. Графік — можна одразу декілька; останній варіант («будь-який», лише в резюме) вибирають без решти
const RB_PLANS = ['Повний день', 'Неповний день', 'Позмінно', 'Вахта', 'Підробіток', 'У вихідні', 'Віддалено', 'Будь-який графік'];
// Решта — за бажанням: підпис, значок, варіанти, чи можна кілька. Підписів не перейменовуйте: за ними сайт впізнає їх у розповіді (rbAbout)
const RB_ASK = [
  ['Досвід роботи', 'star', ['Без досвіду', 'До 1 року', '1–3 роки', '3–5 років', 'Понад 5 років']],
  ['Освіта', 'study', ['Середня', 'Профтехосвіта', 'Коледж', 'Неповна вища', 'Вища']],
  ['Можу почати', 'week', ['Одразу', 'За тиждень', 'За два тижні', 'За місяць', 'Домовимося']],
  ['Навички', 'spark', ["Комп'ютер", 'Каса', 'Продажі', 'Робота з людьми', 'Документи', 'Склад і облік', 'Соцмережі', 'Англійська'], true],
  ['Додатково', 'list', ['Медична книжка', 'Власне авто', 'Свій інструмент', 'Рекомендації', 'Швидко вчуся', 'Без шкідливих звичок'], true],
  ['Водійські права', 'car', ['A', 'B', 'C', 'D', 'E'], true],
  ["Як зв'язатися", 'chat', ['Дзвінок', 'Viber', 'Telegram', 'WhatsApp'], true]
];
// Аркуш беремо за назвою. Поки його немає, Google віддає перший аркуш таблиці — тому далі перевіряємо заголовки
const RB_URL = 'https://docs.google.com/spreadsheets/d/10MgSaPFFh0mDE094UkrG1BQwHabmGvSg124F5B4T1lg/gviz/tq?tqx=out:csv&headers=1&sheet=' + encodeURIComponent('Шукаю роботу');

let rbPick = 'all';  // що вибрано в «Шукаю роботу»
let rbSeek = null;   // анкети; null — ще не завантажились

// ---- Вибір «Всі | Повний день | Підробіток» ----
// «Повний день», «Позмінно», «Вахта» — повний день; «Неповний день», «Підробіток», «У вихідні» — підробіток; у резюме буває кілька
// варіантів одразу — досить одного. «Будь-який графік» підходить під обидва; «Віддалено» — лише у «Всі»
function rbFits(employment, pick) {
  const s = ogClean(employment);
  if (pick === 'all' || /^будь-як/i.test(s)) return true;
  return pick === 'part' ? /неповн|підробіт|вихідн/i.test(s) : /(^|, ?)повн|позмін|вахт/i.test(s);
}
function rbChips() {
  return `<div class="flea-categories-wrapper" id="seek-work" style="grid-template-columns:minmax(0,.8fr) minmax(0,1.1fr) minmax(0,1.1fr)">`
    + Object.keys(RB_WORK).map(k => `<div class="flea-category-tag${k === rbPick ? ' active' : ''}" onclick="rbFilter('${k}')">${RB_WORK[k]}</div>`).join('') + '</div>';
}
function rbFilter(pick) {
  rbPick = pick;
  const box = document.getElementById('seek-work');
  if (box) Object.keys(RB_WORK).forEach((k, i) => box.children[i].classList.toggle('active', k === pick));
  rbSeekDraw();
}
function rbJobsShown(jobs) { return jobs; } // питає ще старий js/app.js — на сторінці, відкритій під час оновлення 30.12.2026

// ---- Анкети ----
// Скільки днів минуло від дати «26.12.2026» (за Києвом); не розібрати дату — вважаємо свіжою
function rbAge(date) {
  const t = parseDczDate(date), n = getKyivNow();
  return t ? Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - t) / 864e5) : 0;
}
// Усе «за бажанням» форма дописує першими рядками розповіді («Освіта: вища») — окремих колонок у таблиці для них немає
const RB_FACT = new RegExp('^(' + RB_ASK.map(a => a[0]).join('|') + '): ([^\\n]{1,160})(\\n+|$)');
function rbAbout(description) {
  const facts = {};
  let text = String(description == null ? '' : description).replace(/\r\n?/g, '\n').trim(), m;
  while ((m = RB_FACT.exec(text))) { facts[m[1]] = m[2].trim(); text = text.slice(m[0].length); }
  return { facts, text };
}
function rbPay(salary) { const n = Number(ogClean(salary).replace(/\D/g, '')); return n ? 'від ' + ogMoney(n + ' грн') : 'Договірна'; }
function rbSeekCard(x, i) {
  const id = 'seek-' + i, date = ogDate(x.date), me = rbAbout(x.description), text = ogClean(me.text).replace(/\s+/g, ' ');
  const years = me.facts['Досвід роботи'] || '', about = text.length > 90 ? text.slice(0, 90).replace(/[\s,;:.–—-]+\S*$/, '') + '…' : text;
  ogItems.set(id, { kind: 'seek', item: x });
  return `<button type="button" class="og-c og-cj" style="--rgb:${RB_RGB}" data-og="${id}" aria-haspopup="dialog">
    <span class="og-top"><span class="og-src">${ogIcon('user')}${escapeHTML(ogClean(x.person) || 'Шукає роботу')}</span>${date ? `<span class="og-date">${escapeHTML(date)}</span>` : ''}</span>
    <span class="og-name">${nxSoft(escapeHTML(ogCap(x.title) || 'Шукаю роботу'))}${x.isNewItem ? NEW_BADGE_HTML : ''}</span>
    ${about ? `<span class="og-firm">${nxSoft(escapeHTML(about))}</span>` : ''}
    ${ogEmpty(x.employment) ? '' : `<span class="og-em rb-em">Зайнятість: <b>${escapeHTML(ogClean(x.employment))}</b></span>`}
    ${years ? `<span class="og-em">${/^без/i.test(years) ? '' : 'Досвід: '}<b>${escapeHTML(/^без/i.test(years) ? ogCap(years) : years)}</b></span>` : ''}
    <span class="og-low"><span class="og-price">${rbPay(x.salary)}</span><span class="og-go">Деталі${ogIcon('next')}</span></span>
  </button>`;
}
function rbSeekView(x) {
  const date = ogDate(x.date), who = ogClean(x.person), me = rbAbout(x.description);
  return {
    color: 'seek', photos: [], cls: 'og-wj',
    top: `<span class="og-src">${ogIcon('user')}Шукає роботу</span>${date ? `<span class="og-date">${escapeHTML(date)}</span>` : ''}`,
    title: nxSoft(ogCap(x.title) || 'Шукаю роботу'), under: who ? `${ogIcon('user')}<span>${escapeHTML(who)}</span>` : '', price: rbPay(x.salary),
    text: ogPlainHtml(me.text), foot: '',
    facts: ogFactsHtml([['Зайнятість', ogClean(x.employment), 'time']].concat(RB_ASK.map(a => [a[0], me.facts[a[0]], a[1]]))),
    calls: ogCallsHtml(x.phone)
  };
}
function rbSeekDraw() {
  const box = document.getElementById('seek-list-content');
  if (!box || !rbSeek) return;
  const list = rbSeek.filter(x => rbFits(x.employment, rbPick));
  box.innerHTML = list.length ? `<div class="og-g og-gj">${list.map(rbSeekCard).join('')}</div>` : nxEmpty('user', rbSeek.length ? 'Таких резюме зараз немає' : 'Резюме поки немає');
}
// Разом із вакансіями: при відкритті сайту й далі кожні 5 хвилин (кличе loadJobsData)
async function loadSeekData() {
  if (!rbOn() || !cardsReady('seek', loadSeekData, () => showSectionFailure('seek-list-content', 'loadSeekData', 'seek'))) return;
  try {
    const rows = Papa.parse(await fetchCachedText(RB_URL, 'seek_csv', 3), { skipEmptyLines: true }).data;
    // Колонки: дата, статус, ким хоче працювати, зарплата, зайнятість, досвід, телефон, ім'я
    const cell = (r, i) => String(r[i] == null ? '' : r[i]).trim(), ours = rows.length > 0 && /^ким /i.test(cell(rows[0], 2));
    const list = (ours ? rows.slice(1) : []).filter(r => cell(r, 1).toLowerCase() === 'одобрено')
      .map(r => ({ date: cell(r, 0).split(' ')[0], title: cell(r, 2), salary: cell(r, 3), employment: cell(r, 4), description: cell(r, 5), phone: cell(r, 6), person: cell(r, 7) }))
      .filter(x => rbAge(x.date) <= RB_DAYS).reverse(); // спершу нові
    markNewItems(list, 'seek'); checkNotification('seek', list);
    rbBadge(list.filter(x => x.isNewItem).length);
    const changed = dataChanged('render_seek', list);
    if (rbSeek && !changed) return; // без змін — не перемальовуємо
    rbSeek = list; rbSeekDraw();
  } catch (e) {
    logSectionError('шукаю роботу', e);
    if (!rbSeek) { invalidateRender('render_seek'); showSectionFailure('seek-list-content', 'loadSeekData', 'seek'); }
  }
}
// Число на вкладці й плитці — лише нові анкети з минулого разу; відкрили частину — зникає (0)
function rbBadge(n) { setTabBadge(tileSourceTab('seek-tab'), 'seek-live-badge', n ? tabSeg('person', n) : '', `Нових резюме: ${n}`); }

// ---- «Мої оголошення» в кабінеті: зарплата — як на сайті; анкету й вакансію, яким понад 30 днів, на сайті вже не видно ----
function rbAds(list) {
  return list.map(a => {
    if (a.kind !== 'seek' && a.kind !== 'job') return a;
    const seek = a.kind === 'seek', pay = Number(String(a.price || '').replace(/\D/g, '')), d = new Date(a.date);
    const age = isNaN(d) ? 0 : rbAge(d.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Kyiv' }));
    return Object.assign({}, a, seek ? { price: pay ? `від ${String(pay).replace(/\B(?=(\d{3})+$)/g, '\u00a0')} грн` : '' } : {}, a.state === 'published' && age > RB_DAYS ? { state: seek ? 'expired' : 'jobend' } : {});
  });
}

// ---- Форми резюме й вакансії ----
// Скрипт таблиці знає два поля: «зайнятість» і «розповідь». Вибране складаємо в них щоразу, як людина щось змінила чи форму очищено.
// У вакансії зі списків — лише графік
const rbLow = v => /^[А-ЯІЇЄҐ]/.test(v) ? v.charAt(0).toLowerCase() + v.slice(1) : v;
const rbTicks = box => Array.from(box.querySelectorAll('input')).filter(c => c.checked).map((c, i) => i ? rbLow(c.value) : c.value).join(', ');
function rbFormSync(form, ev) {
  const all = q => Array.from(form.querySelectorAll(q)), plan = all('.rb-plan input'), any = plan[plan.length - 1];
  if (/^Будь/.test(any.value) && any.checked && plan.some(c => c !== any && c.checked)) { // «будь-який» — або він, або решта: лишаємо те, що натиснули щойно
    if (ev && ev.target === any) plan.forEach(c => { c.checked = c === any; }); else any.checked = false;
  }
  const one = ev && ev.target.checked && ev.target.closest('.rb-one'); // тут лише один варіант: решту знімаємо, список згортаємо
  if (one) { one.querySelectorAll('input').forEach(c => { c.checked = c === ev.target; }); one.open = false; }
  all('.rb-dd').forEach(d => { // згорнутий список показує вибране; форму щойно відкрили чи очистили — усі списки згорнуті
    const v = d.querySelector('.rb-v'), text = rbTicks(d);
    v.textContent = text || v.dataset.none; d.classList.toggle('rb-no', !text);
    if (!ev) d.open = false;
  });
  const work = rbTicks(form.querySelector('.rb-plan')), head = all('[data-fact]').map(d => [d.dataset.fact, rbLow(rbTicks(d))]).filter(f => f[1]);
  plan[0].setCustomValidity(work ? '' : 'Оберіть хоча б один варіант');
  form.querySelector('[name="employment"]').value = work;
  if (form.querySelector('#seek-about')) form.querySelector('[name="description"]').value = (head.length ? head.map(f => f.join(': ')).join('\n') + '\n\n' : '') + form.querySelector('#seek-about').value.trim();
}

// ---- Розмітка: плитка, вкладка, розділ і форма. Звичайна сторінка їх не має ----
function rbStatic() {
  const $ = s => document.querySelector(s);
  OG_COLORS.seek = RB_RGB; OG_VIEWS.seek = rbSeekView;
  NX_ICO['seek-tab'] = 'user'; NX_ICO['jobs-tab'] = 'firm';
  // Не завантажився kabinet.js — кабінет старий, такої плитки там немає; без цієї перевірки не було б і вкладки «Шукаю роботу»
  if (typeof KB_NEW !== 'undefined') KB_NEW.splice(4, 0, ['seek', 'user', 'Шукаю роботу', 'розповісти про себе', RB_RGB]);
  // «Подати оголошення» в кабінеті: тепер сім плиток — перша на всю ширину, решта парами (на комп'ютері — по три)
  document.head.insertAdjacentHTML('beforeend', '<style>html.kab .kb-news .kb-tile:first-child{grid-column:1/-1}html.kab .kb-news [data-kind="seek"] b{white-space:normal}'
    // Форма резюме: списки згорнуті, варіанти з галочками випадають поверх форми — вона не довшає; на картці — не більш як два рядки зайнятості
    + '.rb-g{position:relative;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-bottom:14px}.rb-g>.form-label{grid-column:1/-1}.rb-w{position:relative}'
    + '.rb-f{min-width:0}.rb-g>.rb-f:last-child:nth-child(even){grid-column:1/-1}.rb-f small{display:block;overflow:hidden;font-size:12px;font-weight:700;line-height:15px;white-space:nowrap;color:rgba(255,255,255,0.7)}'
    + '.rb-dd summary{position:relative;display:flex;flex-direction:column;justify-content:center;list-style:none;cursor:pointer;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}.rb-dd summary::-webkit-details-marker{display:none}'
    + '.rb-dd summary::after{content:"";position:absolute;right:13px;top:50%;width:0;height:0;margin-top:-2px;border:5px solid transparent;border-top-color:#fff;border-bottom:0}.rb-dd[open] summary::after{transform:rotate(180deg)}'
    + '.rb-v{display:block;overflow:hidden;font-size:16px;line-height:20px;letter-spacing:-0.1px;white-space:nowrap;text-overflow:ellipsis}.rb-plan .rb-v{white-space:normal}.rb-no .rb-v{color:rgba(255,255,255,0.5)}'
    + 'html.neon .nb-form .rb-dd summary{padding-right:32px}html.neon .nb-form .rb-f summary{height:54px;padding:6px 24px 6px 10px}.rb-f summary::after{right:10px}'
    + 'html.neon .nb-form .rb-dd[open] summary{border-color:rgb(var(--rgb));box-shadow:0 0 14px rgba(var(--rgb),0.45)}'
    + '.rb-pop{position:absolute;left:0;right:0;z-index:8;margin-top:6px;box-sizing:border-box;padding:8px;border:1.5px solid rgba(var(--rgb),0.85);border-radius:18px;background:#0f1f38;box-shadow:0 16px 36px rgba(0,0,0,0.7),0 0 18px rgba(var(--rgb),0.35)}'
    + '.rb-ok{display:block;width:100%;min-height:44px;margin-top:9px;border:0;border-radius:14px;background:linear-gradient(135deg,#3dff9a,#12d18a);font-family:inherit;font-size:16px;font-weight:800;color:#06241a;cursor:pointer}'
    + '.rb-ch{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.rb-ch.rb-abc{grid-template-columns:repeat(5,minmax(0,1fr))}.rb-ch label{position:relative;display:block;min-width:0;cursor:pointer}'
    + '.rb-ch input{position:absolute;left:14px;bottom:4px;width:1px;height:1px;margin:0;opacity:0}'
    + '.rb-ch span{display:flex;align-items:center;height:100%;min-height:44px;box-sizing:border-box;padding:5px 6px 5px 8px;border:1.5px solid rgba(var(--rgb),0.42);border-radius:14px;background:#0a1425;font-size:14px;font-weight:700;line-height:1.2;letter-spacing:-0.2px;color:rgba(255,255,255,0.86);-webkit-user-select:none;user-select:none}'
    + '.rb-ch span::before{content:"";flex:0 0 18px;height:18px;margin-right:6px;box-sizing:border-box;border:1.5px solid rgba(255,255,255,0.45);border-radius:6px}.rb-one .rb-ch span::before{border-radius:50%}.rb-abc span{justify-content:center;padding:5px 2px;font-size:16px}.rb-abc span::before{display:none}'
    + '.rb-ch input:checked+span{border-color:rgb(var(--rgb));background:rgba(var(--rgb),0.17);box-shadow:0 0 14px rgba(var(--rgb),0.4);color:#fff}'
    + '.rb-ch input:checked+span::before{border-color:rgb(var(--rgb));background:rgb(var(--rgb)) url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 12 12\'%3E%3Cpath d=\'M2.200 6.400l2.500 2.500 5-5.600\' fill=\'none\' stroke=\'%2306241a\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'/%3E%3C/svg%3E") center/13px no-repeat}'
    + '.rb-ch input:focus-visible+span,.rb-dd summary:focus-visible{outline:2px solid #fff;outline-offset:2px}.rb-dd[open] summary{outline:0}'
    + '@media (max-width:345px){.rb-plan.rb-no .rb-v,.rb-f .rb-v{font-size:14px;letter-spacing:-0.4px}.rb-f small{font-size:11px;letter-spacing:-0.2px}html.neon .nb-form .rb-f summary{padding-right:19px}.rb-f summary::after{right:7px}}'
    + '#job-modal .rb-ch label:last-child{grid-column:1/-1}' // у вакансії графіків сім: останній — на всю ширину
    + '.rb-em{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}</style>');
  const tile = $('#tile-home .th-tile[data-tab="jobs-tab"]'), name = tile && tile.querySelector('.th-l');
  if (name) {
    tile.dataset.merge = 'work'; tile.setAttribute('onclick', "openMergedTile('work',event)");
    name.firstChild.nodeValue = RB_TITLE;
  }
  const btn = $('.tab-btn[onclick*="\'jobs-tab\'"]');
  btn.insertAdjacentHTML('afterend', '<button class="tab-btn" onclick="switchAppTab(\'seek-tab\', this, \'market\')">Шукаю роботу</button>');
  $('#jobs-tab').insertAdjacentHTML('afterend', `<div id="seek-tab" class="content-section">
    <div><button type="button" class="nb-add" onclick="cabAdNew('seek', event)">${ogIcon('plus')}Розповісти про себе</button></div>
    <div><div class="nb-note">Жителі Вільногірська, які шукають роботу</div></div>
    ${rbChips()}<div id="seek-list-content"><div class="empty-msg">Завантаження резюме...</div></div></div>`);
  const digits = 'oninput="if (/\\D/.test(this.value)) this.value = this.value.replace(/\\D/g, \'\')"';
  // Згорнутий рядок із вибраним, під ним — варіанти поверх форми. Де варіант лише один, список згортається сам, тож «Готово» не потрібне.
  // ontouchend: захист від збільшення подвійним дотиком (index.html) глушить дотики, частіші за 0,35 с, — а галочки ставлять швидко
  const drop = (list, kind, none, name, many) => `<details class="rb-dd ${kind}${many ? '' : ' rb-one'}"${name ? ` data-fact="${name}"` : ''} ontouchend="event.stopPropagation()" ontoggle="if (this.open) this.lastElementChild.scrollIntoView({ block: 'nearest' })"><summary class="form-input">${name ? `<small>${name}</small>` : ''}<span class="rb-v" data-none="${none}">${none}</span></summary><div class="rb-pop"><div class="rb-ch${list[0].length === 1 ? ' rb-abc' : ''}">${
    list.map(v => `<label><input type="checkbox" value="${v}"><span>${v.replace(/^(Будь-який) графік$/, '$1')}</span></label>`).join('')}</div>${many ? '<button type="button" class="rb-ok" onclick="this.closest(\'details\').open = false">Готово</button>' : ''}</div></details>`;
  $('#job-modal').insertAdjacentHTML('afterend', `<div class="custom-modal-overlay nb-form" id="seek-modal" style="--rgb:${RB_RGB}" onclick="closeModalForm(event, 'seek-modal')">
  <div class="custom-modal-box" onclick="event.stopPropagation()">
    <div class="close-modal-btn" onclick="closeModalForm(null, 'seek-modal')">&times;</div>
    <h3 class="form-title">${ogIcon('user')}<span>Шукаю роботу</span></h3>
    <form id="custom-seek-form" oninput="rbFormSync(this, event)" onchange="rbFormSync(this, event)" onreset="setTimeout(rbFormSync, 0, this)" onsubmit="submitGenericForm(event, 'custom-seek-form', 'seek-modal', 'seek-submit-btn', 'seek', 0)">
      <div class="form-group"><label class="form-label">Ким хочете працювати</label><input type="text" class="form-input" name="title" placeholder="Наприклад: Водій" required maxlength="60" autocomplete="off"></div>
      <div class="form-row"><div class="form-group"><label class="form-label">Бажана зарплата</label><input type="tel" class="form-input" name="salary" placeholder="Договірна" maxlength="6" inputmode="numeric" autocomplete="off" ${digits}></div><div class="form-group"><label class="form-label">Ваше ім'я</label><input type="text" class="form-input" name="person" placeholder="Наприклад: Олена" required maxlength="30" autocomplete="given-name"></div></div>
      <div class="form-group rb-w" role="group" aria-label="Графік і зайнятість"><span class="form-label">Графік і зайнятість</span>${drop(RB_PLANS, 'rb-plan', 'Можна одразу декілька варіантів', '', true)}<input type="hidden" name="employment"></div>
      <div class="rb-g"><span class="form-label" style="margin-bottom:-3px">За бажанням</span>${RB_ASK.map(a => drop(a[2], 'rb-f', 'Не вказано', a[0], a[3])).join('')}</div>
      <div class="form-group"><label class="form-label" for="seek-about">Розкажіть про себе</label><input type="hidden" name="description"><textarea class="form-input" id="seek-about" rows="4" placeholder="Де працювали, що вмієте, коли можете почати" required maxlength="700"></textarea></div>
      <div class="form-group"><label class="form-label">Телефон</label><input type="tel" class="form-input" name="phone" pattern="^\\+380[0-9]{9}$" value="+380" placeholder="+380971234567" required oninput="formatUAPhone(this)"></div>
      <button type="submit" class="form-submit-btn" id="seek-submit-btn">Опублікувати</button>
      <p class="form-note">Резюме з іменем і телефоном бачитимуть усі. За 30 днів воно зникне саме, а раніше його можна видалити в кабінеті.</p>
    </form>
  </div>
</div>`);
  // Форма вакансії (index.html): замість «Повна | Неповна | Віддалена» — той самий графік із галочками
  const job = $('#custom-job-form'), work = job && job.querySelector('select[name="employment"]');
  if (work) {
    const box = work.parentNode;
    box.classList.add('rb-w'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Графік');
    box.innerHTML = `<span class="form-label">Графік</span>${drop(RB_PLANS.slice(0, -1), 'rb-plan', 'Можна одразу декілька варіантів', '', true)}<input type="hidden" name="employment">`;
    ['input', 'change'].forEach(t => job.addEventListener(t, ev => rbFormSync(job, ev)));
    job.addEventListener('reset', () => setTimeout(rbFormSync, 0, job));
  }
}
if (rbOn()) {
  rbStatic();
  ['custom-seek-form', 'custom-job-form'].map(id => document.getElementById(id)).filter(f => f && f.querySelector('.rb-plan')).forEach(form => {
    // Не вибрано графік — браузер не може показати підказку в згорнутому списку, тож розгортаємо його (коли поля вище заповнено)
    form.addEventListener('invalid', e => { const d = e.target.closest('.rb-dd'); if (d && e.target === e.currentTarget.querySelector(':invalid')) d.open = true; }, true);
    // app.js за 0,3 с після натискання підкручує форму до поля — під клавіатуру телефона. Список не поле: форма має стояти, бо палець уже над варіантом
    form.addEventListener('focus', e => { if (e.target.tagName === 'SUMMARY') e.stopPropagation(); }, true);
  });
  // Натиснули повз розгорнутий список — згортаємо його; повз саму форму — теж спершу лише список, форма лишається
  document.addEventListener('click', e => {
    const past = Array.from(document.querySelectorAll('.rb-dd[open]')).filter(d => !d.contains(e.target));
    past.forEach(d => { d.open = false; });
    if (past.length && /^(seek|job)-modal$/.test(e.target.id)) e.stopPropagation();
  }, true);
}

// Кличе app.js, коли його власні списки вже готові, — перед тим, як завантажити дані й відкрити розділ зі сповіщення
function rbJoin() {
  if (!rbOn()) return;
  TILE_TITLES['seek-tab'] = 'Шукаю роботу';
  TILE_MERGES.work = { title: RB_TITLE, parts: [['jobs-tab', 'market', 'Вакансії', '#E056FD'], ['seek-tab', 'market', 'Шукаю роботу', '#2EE59D']] };
  SEC_RESET['seek-tab'] = () => { if (rbPick !== 'all') rbFilter('all'); };
  CAB_AD_KINDS.seek = { name: 'Шукаю роботу', ico: '👤', i: 'user', btn: 'Шукаю роботу', form: ['custom-seek-form', 'seek-modal'], cache: 'seek_csv', reload: () => loadSeekData() };
  CAB_LOGIN_ONLY.seek = true;
  CAB_AD_ST.expired = ['cab-ad-st-off', 'Термін минув', 'Резюме було видно 30 днів. Досі шукаєте роботу — подайте нове.'];
  CAB_AD_ST.jobend = ['cab-ad-st-off', 'Термін минув', 'Вакансію було видно 30 днів. Досі актуальна — подайте нову.'];
}
