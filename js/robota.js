// «Робота» (26.12.2026): плитка «Вакансії» стає плиткою «Робота» з двома частинами — «Вакансії» і «Шукаю роботу».
// У «Шукаю роботу» — анкети мешканців: людина коротко розповідає про себе, а роботодавець їй телефонує.
// В обох частинах — вибір «Всі | Повний день | Підробіток».
// Анкету подають з кабінету (як барахолку), кожну перевіряє адміністратор у боті, видно її 30 днів.
// Дані — аркуш «Шукаю роботу» тієї самої таблиці, що й решта оголошень; пише туди скрипт сайту (Code.gs).
// Поки що — лише в бета-версії (?tiles=1): звичайний відвідувач не бачить нічого нового.
// Файл стоїть після rozdily.js і kabinet.js (звідти картки, значки й кабінет) і перед app.js: той наприкінці кличе rbJoin().

function rbOn() { return typeof nxOn === 'function' && nxOn() && document.documentElement.classList.contains('beta-mode'); }

const RB_DAYS = 30; // скільки днів видно анкету
const RB_RGB = '46,229,157';
const RB_WORK = { all: 'Всі', full: 'Повний день', part: 'Підробіток' };
// Аркуш беремо за назвою. Поки його немає, Google віддає перший аркуш таблиці — тому далі перевіряємо заголовки
const RB_URL = 'https://docs.google.com/spreadsheets/d/10MgSaPFFh0mDE094UkrG1BQwHabmGvSg124F5B4T1lg/gviz/tq?tqx=out:csv&headers=1&sheet=' + encodeURIComponent('Шукаю роботу');
// Поки справжніх анкет немає — зразки: видно, який вигляд матиме розділ. Перша справжня їх замінює
const RB_DEMO = [
  ['Водій, категорії B, C', 'Андрій', '25000', 'Повний день', 'Досвід 12 років: вантажівки й автобуси. Без порушень і шкідливих звичок. Можу почати одразу.'],
  ['Продавець-касир', 'Олена', '16000', 'Повний день', 'Досвід 3 роки в продуктовому магазині. Знаю касу й термінал.'],
  ['Бухгалтер', 'Ірина', '', 'Віддалено', '8 років досвіду, звітність для ФОП і невеликих фірм.'],
  ['Помічник на кухні', 'Максим', '', 'Підробіток', 'Без досвіду, швидко вчуся. Зручно у вихідні та ввечері.']
].map(x => ({ title: x[0], person: x[1], salary: x[2], employment: x[3], description: x[4], phone: '', date: 'Зразок', demo: true }));

const rbPick = { jobs: 'all', seek: 'all' }; // що вибрано в кожній частині
let rbJobs = [];     // усі вакансії, які показує сайт
let rbSeek = null;   // анкети; null — ще не завантажились

// ---- Вибір «Всі | Повний день | Підробіток» ----
// «Повна», «Повна, позмінна», «Повний день» — повний день; «Неповна», «Тимчасова», «Підробіток» — підробіток;
// «Будь-яка» в анкеті підходить під обидва; «Віддалена», «Невизначено» — лише у «Всі»
function rbFits(employment, pick) {
  const s = ogClean(employment);
  return pick === 'all' || /^будь-яка/i.test(s) || (pick === 'full' ? /^повн/i : /неповн|тимчас|підробіт|сезон|погодин/i).test(s);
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
function rbPay(salary) { const n = Number(ogClean(salary).replace(/\D/g, '')); return n ? 'від ' + ogMoney(n + ' грн') : 'Договірна'; }
function rbSeekCard(x, i) {
  const id = 'seek-' + i, date = ogDate(x.date), text = ogClean(x.description).replace(/\s+/g, ' ');
  const about = text.length > 90 ? text.slice(0, 90).replace(/[\s,;:.–—-]+\S*$/, '') + '…' : text;
  ogItems.set(id, { kind: 'seek', item: x });
  return `<button type="button" class="og-c og-cj" style="--rgb:${RB_RGB}" data-og="${id}" aria-haspopup="dialog">
    <span class="og-top"><span class="og-src">${ogIcon('user')}${escapeHTML(ogClean(x.person) || 'Шукає роботу')}</span>${date ? `<span class="og-date">${escapeHTML(date)}</span>` : ''}</span>
    <span class="og-name">${nxSoft(escapeHTML(ogCap(x.title) || 'Шукаю роботу'))}${x.isNewItem ? NEW_BADGE_HTML : ''}</span>
    ${about ? `<span class="og-firm">${nxSoft(escapeHTML(about))}</span>` : ''}
    ${ogEmpty(x.employment) ? '' : `<span class="og-em">Зайнятість: <b>${escapeHTML(ogClean(x.employment))}</b></span>`}
    <span class="og-low"><span class="og-price">${rbPay(x.salary)}</span><span class="og-go">Деталі${ogIcon('next')}</span></span>
  </button>`;
}
function rbSeekView(x) {
  const date = ogDate(x.date), who = ogClean(x.person);
  return {
    color: 'seek', photos: [], cls: 'og-wj',
    top: `<span class="og-src">${ogIcon('user')}Шукає роботу</span>${date ? `<span class="og-date">${escapeHTML(date)}</span>` : ''}`,
    title: nxSoft(ogCap(x.title) || 'Шукаю роботу'), under: who ? `${ogIcon('user')}<span>${escapeHTML(who)}</span>` : '', price: rbPay(x.salary),
    text: ogPlainHtml(x.description), facts: ogFactsHtml([['Зайнятість', ogClean(x.employment), 'time']]), foot: '',
    calls: x.demo ? `<span class="og-call">${ogIcon('phone')}0XX XXX XX XX</span>` : ogCallsHtml(x.phone)
  };
}
function rbSeekDraw() {
  const box = document.getElementById('seek-list-content');
  if (!box || !rbSeek) return;
  const all = rbSeek.length ? rbSeek : RB_DEMO, list = all.filter(x => rbFits(x.employment, rbPick.seek));
  box.innerHTML = list.length ? `<div class="og-g og-gj">${list.map(rbSeekCard).join('')}</div>` : nxEmpty('user', 'Таких анкет зараз немає');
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
function rbBadge(n) { setTabBadge(tileSourceTab('seek-tab'), 'seek-live-badge', n ? tabSeg('person', n) : '', `Нових анкет: ${n}`); }

// ---- «Мої оголошення» в кабінеті: зарплата — як на сайті; анкету, якій понад 30 днів, на сайті вже не видно ----
function rbAds(list) {
  return list.map(a => {
    if (a.kind !== 'seek') return a;
    const pay = Number(String(a.price || '').replace(/\D/g, '')), d = new Date(a.date);
    const age = isNaN(d) ? 0 : rbAge(d.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Kyiv' }));
    return Object.assign({}, a, { price: pay ? `від ${String(pay).replace(/\B(?=(\d{3})+$)/g, '\u00a0')} грн` : '', state: a.state === 'published' && age > RB_DAYS ? 'expired' : a.state });
  });
}

// ---- Розмітка: плитка, вкладка, розділ і форма. Звичайна сторінка їх не має ----
function rbStatic() {
  const $ = s => document.querySelector(s);
  OG_COLORS.seek = RB_RGB; OG_VIEWS.seek = rbSeekView;
  NX_RGB['seek-tab'] = RB_RGB; NX_ICO['seek-tab'] = 'user'; NX_ICO['jobs-tab'] = 'firm';
  KB_NEW.splice(4, 0, ['seek', 'user', 'Шукаю роботу', 'розповісти про себе', RB_RGB]);
  // «Подати оголошення» в кабінеті: тепер сім плиток — перша на всю ширину, решта парами (на комп'ютері — по три)
  document.head.insertAdjacentHTML('beforeend', '<style>html.kab .kb-news .kb-tile:first-child{grid-column:1/-1}html.kab .kb-news [data-kind="seek"] b{white-space:normal}</style>');
  const tile = $('#tile-home .th-tile[data-tab="jobs-tab"]'), name = tile && tile.querySelector('.th-l');
  if (name) {
    tile.dataset.merge = 'work'; tile.setAttribute('onclick', "openMergedTile('work',event)");
    name.firstChild.nodeValue = 'Робота';
  }
  const btn = $('.tab-btn[onclick*="\'jobs-tab\'"]');
  btn.insertAdjacentHTML('afterend', '<button class="tab-btn" onclick="switchAppTab(\'seek-tab\', this, \'market\')">Шукаю роботу</button>');
  $('#jobs-list-content').insertAdjacentHTML('beforebegin', rbChips('jobs'));
  $('#jobs-tab').insertAdjacentHTML('afterend', `<div id="seek-tab" class="content-section">
    <div><button type="button" class="nb-add" onclick="cabAdNew('seek', event)">${ogIcon('plus')}Розповісти про себе</button></div>
    <div><div class="nb-note">Жителі Вільногірська, які шукають роботу</div></div>
    ${rbChips('seek')}<div id="seek-list-content"><div class="empty-msg">Завантаження анкет...</div></div></div>`);
  const digits = 'oninput="if (/\\D/.test(this.value)) this.value = this.value.replace(/\\D/g, \'\')"';
  $('#job-modal').insertAdjacentHTML('afterend', `<div class="custom-modal-overlay nb-form" id="seek-modal" style="--rgb:${RB_RGB}" onclick="closeModalForm(event, 'seek-modal')">
  <div class="custom-modal-box" onclick="event.stopPropagation()">
    <div class="close-modal-btn" onclick="closeModalForm(null, 'seek-modal')">&times;</div>
    <h3 class="form-title">${ogIcon('user')}<span>Шукаю роботу</span></h3>
    <form id="custom-seek-form" onsubmit="submitGenericForm(event, 'custom-seek-form', 'seek-modal', 'seek-submit-btn', 'seek', 0)">
      <div class="form-group"><label class="form-label">Ким хочете працювати</label><input type="text" class="form-input" name="title" placeholder="Наприклад: Водій" required maxlength="60" autocomplete="off"></div>
      <div class="form-row"><div class="form-group"><label class="form-label">Бажана зарплата</label><input type="tel" class="form-input" name="salary" placeholder="Договірна" maxlength="6" inputmode="numeric" autocomplete="off" ${digits}></div><div class="form-group"><label class="form-label">Ваше ім'я</label><input type="text" class="form-input" name="person" placeholder="Наприклад: Олена" required maxlength="30" autocomplete="given-name"></div></div>
      <div class="form-group"><label class="form-label">Зайнятість</label><select class="form-input" name="employment" required><option value="Повний день">Повний день</option><option value="Підробіток">Підробіток</option><option value="Віддалено">Віддалено</option><option value="Будь-яка">Будь-яка</option></select></div>
      <div class="form-group"><label class="form-label">Досвід і вміння</label><textarea class="form-input" name="description" rows="4" placeholder="Де працювали, що вмієте, коли можете почати" required maxlength="700"></textarea></div>
      <div class="form-group"><label class="form-label">Телефон</label><input type="tel" class="form-input" name="phone" pattern="^\\+380[0-9]{9}$" value="+380" placeholder="+380971234567" required oninput="formatUAPhone(this)"></div>
      <div class="form-group captcha-group"><label class="form-label captcha-label">${ogIcon('shield')}Анти-спам: скільки буде <b class="captcha-expression captcha-expr" translate="no"></b> ?</label><input type="tel" class="form-input captcha-input" required placeholder="Введіть відповідь" inputmode="numeric" autocomplete="off" ${digits}><input type="hidden" class="captcha-answer"></div>
      <button type="submit" class="form-submit-btn" id="seek-submit-btn">Опублікувати</button>
      <p class="form-note">Анкету з іменем і телефоном бачитимуть усі. За 30 днів вона зникне сама, а раніше її можна видалити в кабінеті.</p>
    </form>
  </div>
</div>`);
}
if (rbOn()) rbStatic();

// Кличе app.js, коли його власні списки вже готові, — перед тим, як завантажити дані й відкрити розділ зі сповіщення
function rbJoin() {
  if (!rbOn()) return;
  TILE_TITLES['seek-tab'] = 'Шукаю роботу';
  TILE_MERGES.work = { title: 'Робота', parts: [['jobs-tab', 'market', 'Вакансії', '#E056FD'], ['seek-tab', 'market', 'Шукаю роботу', '#2EE59D']] };
  ['jobs', 'seek'].forEach(part => { SEC_RESET[part + '-tab'] = () => { if (rbPick[part] !== 'all') rbFilter(part, 'all'); }; });
  CAB_AD_KINDS.seek = { name: 'Шукаю роботу', ico: '👤', i: 'user', btn: 'Шукаю роботу', form: ['custom-seek-form', 'seek-modal'], cache: 'seek_csv', reload: () => loadSeekData() };
  CAB_LOGIN_ONLY.seek = true;
  CAB_AD_ST.expired = ['cab-ad-st-off', 'Термін минув', 'Анкету було видно 30 днів. Досі шукаєте роботу — подайте нову.'];
}
