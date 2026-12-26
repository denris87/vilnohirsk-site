// «Вакансії та резюме» (26.12.2026; назва — RB_TITLE, спершу була «Робота»): плитка «Вакансії» стає плиткою з двома частинами —
// «Вакансії» і «Шукаю роботу».
// У «Шукаю роботу» — анкети мешканців: людина коротко розповідає про себе, а роботодавець їй телефонує.
// В обох частинах — вибір «Всі | Повний день | Підробіток».
// Анкету подають з кабінету (як барахолку), кожну перевіряє адміністратор у боті, видно її 30 днів.
// Дані — аркуш «Шукаю роботу» тієї самої таблиці, що й решта оголошень; пише туди скрипт сайту (Code.gs).
// Для всіх — з 26.12.2026.
// Файл стоїть після rozdily.js і kabinet.js (звідти картки, значки й кабінет) і перед app.js: той наприкінці кличе rbJoin().

function rbOn() { return typeof nxOn === 'function' && nxOn(); }

const RB_TITLE = 'Вакансії та резюме'; // назва розділу: заголовок і плитка на головній (там вона ще й у index.html — щоб напис не мінявся під час завантаження)
const RB_DAYS = 30; // скільки днів видно анкету
const RB_RGB = '46,229,157';
const RB_WORK = { all: 'Всі', full: 'Повний день', part: 'Підробіток' };
// Форма резюме. Графік — можна одразу декілька; останній варіант («будь-який») вибирають без решти
const RB_PLANS = ['Повний день', 'Неповний день', 'Позмінно', 'Вахта', 'Підробіток', 'У вихідні', 'Віддалено', 'Будь-який графік'];
const RB_YEARS = ['Без досвіду', 'До 1 року', '1–3 роки', '3–5 років', 'Понад 5 років'];
const RB_STUDY = ['Середня', 'Профтехосвіта', 'Коледж', 'Неповна вища', 'Вища'];
const RB_CARDS = ['A', 'B', 'C', 'D', 'E']; // категорії водійських прав
// Аркуш беремо за назвою. Поки його немає, Google віддає перший аркуш таблиці — тому далі перевіряємо заголовки
const RB_URL = 'https://docs.google.com/spreadsheets/d/10MgSaPFFh0mDE094UkrG1BQwHabmGvSg124F5B4T1lg/gviz/tq?tqx=out:csv&headers=1&sheet=' + encodeURIComponent('Шукаю роботу');

const rbPick = { jobs: 'all', seek: 'all' }; // що вибрано в кожній частині
let rbJobs = [];     // усі вакансії, які показує сайт
let rbSeek = null;   // анкети; null — ще не завантажились

// ---- Вибір «Всі | Повний день | Підробіток» ----
// «Повна», «Повна, позмінна», «Повний день», «Позмінно», «Вахта» — повний день; «Неповна», «Тимчасова», «Підробіток», «У вихідні» —
// підробіток; у резюме буває кілька варіантів одразу — досить одного. «Будь-який графік» підходить під обидва;
// «Віддалено», «Невизначено» — лише у «Всі»
function rbFits(employment, pick) {
  const s = ogClean(employment);
  if (pick === 'all' || /^будь-як/i.test(s)) return true;
  if (pick === 'part') return /неповн|тимчас|підробіт|сезон|погодин|вихідн/i.test(s);
  return /(^|, ?)повн/i.test(s) || (/позмін|вахт/i.test(s) && !/неповна/i.test(s));
}
function rbChips(part) {
  return `<div class="flea-categories-wrapper" id="${part}-work" style="grid-template-columns:minmax(0,.8fr) minmax(0,1.1fr) minmax(0,1.1fr)">`
    + Object.keys(RB_WORK).map(k => `<div class="flea-category-tag${k === rbPick[part] ? ' active' : ''}" onclick="rbFilter('${part}','${k}')">${RB_WORK[k]}</div>`).join('') + '</div>';
}
function rbFilter(part, pick) {
  rbPick[part] = pick;
  const box = document.getElementById(part + '-work');
  if (box) Object.keys(RB_WORK).forEach((k, i) => box.children[i].classList.toggle('active', k === pick));
  if (part === 'seek') rbSeekDraw(); else if (rbJobs.length) renderJobs(rbJobs);
}
// Вакансії під вибір — питає renderJobs перед кожним малюванням
function rbJobsShown(jobs) { rbJobs = jobs; return jobs.filter(j => rbFits(j.employment, rbPick.jobs)); }

// ---- Анкети ----
// Скільки днів минуло від дати «26.12.2026» (за Києвом); не розібрати дату — вважаємо свіжою
function rbAge(date) {
  const t = parseDczDate(date), n = getKyivNow();
  return t ? Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - t) / 864e5) : 0;
}
// Досвід, освіту й права форма дописує першими рядками розповіді («Освіта: вища») — окремих колонок у таблиці для них немає
function rbAbout(description) {
  const facts = {};
  let text = String(description == null ? '' : description).replace(/\r\n?/g, '\n').trim(), m;
  while ((m = /^(Досвід роботи|Освіта|Водійські права): ([^\n]{1,60})(\n+|$)/.exec(text))) { facts[m[1]] = m[2].trim(); text = text.slice(m[0].length); }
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
    facts: ogFactsHtml([['Зайнятість', ogClean(x.employment), 'time'], ['Досвід роботи', me.facts['Досвід роботи'], 'star'], ['Освіта', me.facts['Освіта'], 'study'], ['Водійські права', me.facts['Водійські права'], 'car']]),
    calls: ogCallsHtml(x.phone)
  };
}
function rbSeekDraw() {
  const box = document.getElementById('seek-list-content');
  if (!box || !rbSeek) return;
  const list = rbSeek.filter(x => rbFits(x.employment, rbPick.seek));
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

// ---- «Мої оголошення» в кабінеті: зарплата — як на сайті; анкету, якій понад 30 днів, на сайті вже не видно ----
function rbAds(list) {
  return list.map(a => {
    if (a.kind !== 'seek') return a;
    const pay = Number(String(a.price || '').replace(/\D/g, '')), d = new Date(a.date);
    const age = isNaN(d) ? 0 : rbAge(d.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Kyiv' }));
    return Object.assign({}, a, { price: pay ? `від ${String(pay).replace(/\B(?=(\d{3})+$)/g, '\u00a0')} грн` : '', state: a.state === 'published' && age > RB_DAYS ? 'expired' : a.state });
  });
}

// ---- Форма резюме ----
// Скрипт таблиці знає два поля: «зайнятість» і «розповідь». Вибране складаємо в них щоразу, як людина щось змінила чи форму очищено
function rbFormSync(form, ev) {
  const all = q => Array.from(form.querySelectorAll(q)), plan = all('.rb-plan input'), any = plan[plan.length - 1];
  if (any.checked && plan.some(c => c !== any && c.checked)) { // «будь-який» — або він, або решта: лишаємо те, що натиснули щойно
    if (ev && ev.target === any) plan.forEach(c => { c.checked = c === any; }); else any.checked = false;
  }
  const on = plan.filter(c => c.checked).map(c => c.value), cards = all('.rb-abc input').filter(c => c.checked).map(c => c.value);
  plan[0].setCustomValidity(on.length ? '' : 'Оберіть хоча б один варіант');
  form.querySelector('[name="employment"]').value = on.map((v, i) => i ? v.charAt(0).toLowerCase() + v.slice(1) : v).join(', ');
  const head = all('select[data-fact]').filter(e => e.value).map(e => `${e.dataset.fact}: ${e.value.toLowerCase()}`).concat(cards.length ? 'Водійські права: ' + cards.join(', ') : []);
  form.querySelector('[name="description"]').value = (head.length ? head.join('\n') + '\n\n' : '') + form.querySelector('#seek-about').value.trim();
}

// ---- Розмітка: плитка, вкладка, розділ і форма. Звичайна сторінка їх не має ----
function rbStatic() {
  const $ = s => document.querySelector(s);
  OG_COLORS.seek = RB_RGB; OG_VIEWS.seek = rbSeekView;
  NX_RGB['seek-tab'] = RB_RGB; NX_ICO['seek-tab'] = 'user'; NX_ICO['jobs-tab'] = 'firm';
  KB_NEW.splice(4, 0, ['seek', 'user', 'Шукаю роботу', 'розповісти про себе', RB_RGB]);
  // «Подати оголошення» в кабінеті: тепер сім плиток — перша на всю ширину, решта парами (на комп'ютері — по три)
  document.head.insertAdjacentHTML('beforeend', '<style>html.kab .kb-news .kb-tile:first-child{grid-column:1/-1}html.kab .kb-news [data-kind="seek"] b{white-space:normal}'
    // Вибір галочками у формі резюме; на картці — не більш як два рядки зайнятості, решта — у вікні
    + '.rb-ch{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.rb-abc{grid-template-columns:repeat(5,minmax(0,1fr))}.rb-ch label{position:relative;display:block;min-width:0;cursor:pointer}'
    + '.rb-ch input{position:absolute;left:14px;bottom:4px;width:1px;height:1px;margin:0;opacity:0}'
    + '.rb-ch span{display:flex;align-items:center;gap:8px;min-height:44px;box-sizing:border-box;padding:5px 9px;border:1.5px solid rgba(var(--rgb),0.42);border-radius:14px;background:#0a1425;font-size:14px;font-weight:700;line-height:1.2;color:rgba(255,255,255,0.86);-webkit-user-select:none;user-select:none}'
    + '.rb-ch span::before{content:"";flex:0 0 18px;height:18px;box-sizing:border-box;border:1.5px solid rgba(255,255,255,0.45);border-radius:6px}.rb-abc span{justify-content:center;padding:5px 2px;font-size:16px}.rb-abc span::before{display:none}'
    + '.rb-ch input:checked+span{border-color:rgb(var(--rgb));background:rgba(var(--rgb),0.17);box-shadow:0 0 14px rgba(var(--rgb),0.4);color:#fff}'
    + '.rb-ch input:checked+span::before{border-color:rgb(var(--rgb));background:rgb(var(--rgb)) url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 12 12\'%3E%3Cpath d=\'M2.200 6.400l2.500 2.500 5-5.600\' fill=\'none\' stroke=\'%2306241a\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'/%3E%3C/svg%3E") center/13px no-repeat}'
    + '.rb-ch input:focus-visible+span{outline:2px solid #fff;outline-offset:2px}.rb-hint{margin:-2px 0 8px;font-size:13px;line-height:1.3;color:rgba(255,255,255,0.72)}'
    + 'html.neon .nb-form .rb-two select.form-input{padding-left:10px;padding-right:22px}@media (max-width:345px){.form-row.rb-two{flex-direction:column;gap:0}}'
    + '.rb-em{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}</style>');
  const tile = $('#tile-home .th-tile[data-tab="jobs-tab"]'), name = tile && tile.querySelector('.th-l');
  if (name) {
    tile.dataset.merge = 'work'; tile.setAttribute('onclick', "openMergedTile('work',event)");
    name.firstChild.nodeValue = RB_TITLE;
  }
  const btn = $('.tab-btn[onclick*="\'jobs-tab\'"]');
  btn.insertAdjacentHTML('afterend', '<button class="tab-btn" onclick="switchAppTab(\'seek-tab\', this, \'market\')">Шукаю роботу</button>');
  $('#jobs-list-content').insertAdjacentHTML('beforebegin', rbChips('jobs'));
  $('#jobs-tab').insertAdjacentHTML('afterend', `<div id="seek-tab" class="content-section">
    <div><button type="button" class="nb-add" onclick="cabAdNew('seek', event)">${ogIcon('plus')}Розповісти про себе</button></div>
    <div><div class="nb-note">Жителі Вільногірська, які шукають роботу</div></div>
    ${rbChips('seek')}<div id="seek-list-content"><div class="empty-msg">Завантаження резюме...</div></div></div>`);
  const digits = 'oninput="if (/\\D/.test(this.value)) this.value = this.value.replace(/\\D/g, \'\')"';
  const tick = list => list.map(v => `<label><input type="checkbox" value="${v}"><span>${v.replace(/^(Будь-який) графік$/, '$1')}</span></label>`).join(''); // підпис над вибором і так каже «Графік»
  const pick = (name, list) => `<div class="form-group"><label class="form-label">${name}</label><select class="form-input" data-fact="${name}" aria-label="${name}"><option value="">Не вказано</option>${list.map(v => `<option>${v}</option>`).join('')}</select></div>`;
  $('#job-modal').insertAdjacentHTML('afterend', `<div class="custom-modal-overlay nb-form" id="seek-modal" style="--rgb:${RB_RGB}" onclick="closeModalForm(event, 'seek-modal')">
  <div class="custom-modal-box" onclick="event.stopPropagation()">
    <div class="close-modal-btn" onclick="closeModalForm(null, 'seek-modal')">&times;</div>
    <h3 class="form-title">${ogIcon('user')}<span>Шукаю роботу</span></h3>
    <form id="custom-seek-form" oninput="rbFormSync(this, event)" onchange="rbFormSync(this, event)" onreset="setTimeout(rbFormSync, 0, this)" onsubmit="submitGenericForm(event, 'custom-seek-form', 'seek-modal', 'seek-submit-btn', 'seek', 0)">
      <div class="form-group"><label class="form-label">Ким хочете працювати</label><input type="text" class="form-input" name="title" placeholder="Наприклад: Водій" required maxlength="60" autocomplete="off"></div>
      <div class="form-row"><div class="form-group"><label class="form-label">Бажана зарплата</label><input type="tel" class="form-input" name="salary" placeholder="Договірна" maxlength="6" inputmode="numeric" autocomplete="off" ${digits}></div><div class="form-group"><label class="form-label">Ваше ім'я</label><input type="text" class="form-input" name="person" placeholder="Наприклад: Олена" required maxlength="30" autocomplete="given-name"></div></div>
      <div class="form-group" role="group" aria-label="Графік і зайнятість"><span class="form-label">Графік і зайнятість</span><span class="rb-hint">Можна одразу декілька варіантів</span><div class="rb-ch rb-plan">${tick(RB_PLANS)}</div><input type="hidden" name="employment"></div>
      <div class="form-row rb-two">${pick('Досвід роботи', RB_YEARS)}${pick('Освіта', RB_STUDY)}</div>
      <div class="form-group" role="group" aria-label="Водійські права"><span class="form-label">Водійські права, якщо є</span><div class="rb-ch rb-abc">${tick(RB_CARDS)}</div></div>
      <div class="form-group"><label class="form-label" for="seek-about">Розкажіть про себе</label><input type="hidden" name="description"><textarea class="form-input" id="seek-about" rows="4" placeholder="Де працювали, що вмієте, коли можете почати" required maxlength="700"></textarea></div>
      <div class="form-group"><label class="form-label">Телефон</label><input type="tel" class="form-input" name="phone" pattern="^\\+380[0-9]{9}$" value="+380" placeholder="+380971234567" required oninput="formatUAPhone(this)"></div>
      <div class="form-group captcha-group"><label class="form-label captcha-label">${ogIcon('shield')}Анти-спам: скільки буде <b class="captcha-expression captcha-expr" translate="no"></b> ?</label><input type="tel" class="form-input captcha-input" required placeholder="Введіть відповідь" inputmode="numeric" autocomplete="off" ${digits}><input type="hidden" class="captcha-answer"></div>
      <button type="submit" class="form-submit-btn" id="seek-submit-btn">Опублікувати</button>
      <p class="form-note">Резюме з іменем і телефоном бачитимуть усі. За 30 днів воно зникне саме, а раніше його можна видалити в кабінеті.</p>
    </form>
  </div>
</div>`);
}
if (rbOn()) rbStatic();

// Кличе app.js, коли його власні списки вже готові, — перед тим, як завантажити дані й відкрити розділ зі сповіщення
function rbJoin() {
  if (!rbOn()) return;
  TILE_TITLES['seek-tab'] = 'Шукаю роботу';
  TILE_MERGES.work = { title: RB_TITLE, parts: [['jobs-tab', 'market', 'Вакансії', '#E056FD'], ['seek-tab', 'market', 'Шукаю роботу', '#2EE59D']] };
  ['jobs', 'seek'].forEach(part => { SEC_RESET[part + '-tab'] = () => { if (rbPick[part] !== 'all') rbFilter(part, 'all'); }; });
  CAB_AD_KINDS.seek = { name: 'Шукаю роботу', ico: '👤', i: 'user', btn: 'Шукаю роботу', form: ['custom-seek-form', 'seek-modal'], cache: 'seek_csv', reload: () => loadSeekData() };
  CAB_LOGIN_ONLY.seek = true;
  CAB_AD_ST.expired = ['cab-ad-st-off', 'Термін минув', 'Резюме було видно 30 днів. Досі шукаєте роботу — подайте нове.'];
}
