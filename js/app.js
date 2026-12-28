// Сховище браузера (localStorage / sessionStorage) буває недоступне: заборонені cookies (Firefox, Chrome), деякі
// вбудовані браузери — тоді будь-яке звернення до нього кидає SecurityError, а у вебперегляді без сховища його просто
// немає. Без сховища сайт зупинявся: не відкривався «Мій кабінет», падали частини завантаження. Тож підставляємо
// тимчасове сховище в пам'яті сторінки — усе працює, лише налаштування не запам'ятовуються між відкриттями.
// Переповнене сховище, у якому вже є дані, лишаємо як є (інакше «забули б» підписку на сповіщення тощо)
(function () {
  const memory = () => {
    let m = {};
    const has = (k) => Object.prototype.hasOwnProperty.call(m, String(k));
    return {
      getItem: (k) => (has(k) ? m[String(k)] : null),
      setItem: (k, v) => { m[String(k)] = String(v); },
      removeItem: (k) => { delete m[String(k)]; },
      clear: () => { m = {}; },
      key: (i) => Object.keys(m)[i] || null,
      get length() { return Object.keys(m).length; }
    };
  };
  ['localStorage', 'sessionStorage'].forEach((name) => {
    try {
      const s = window[name];
      s.getItem('__sv_check');
      try { s.setItem('__sv_check', '1'); s.removeItem('__sv_check'); } catch (e) { if (s.length) return; throw e; }
      return;
    } catch (e) {}
    try { Object.defineProperty(window, name, { value: memory(), configurable: true }); } catch (e) {}
  });
})();

const APP_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxRH8Fg2WThVyFqO3AoMS9cNsz_-G8jI4AkP2Pn6i4PrKnWkB3C6sBcc_6Qhnq_LiAR/exec';
const ESTATE_CSV_URL = 'https://docs.google.com/spreadsheets/d/10MgSaPFFh0mDE094UkrG1BQwHabmGvSg124F5B4T1lg/gviz/tq?tqx=out:csv&gid=622618191';
const PROMOS_API_URL = 'https://vilnohirsk-promos-api-production.up.railway.app/api/promos';

// === КОНФИГУРАЦИЯ FIREBASE (для push-уведомлений) ===
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAG8UbnsZ2DphoF0H7w088vE7pNHMkJs80",
  authDomain: "smart-vilnohirsk.firebaseapp.com",
  projectId: "smart-vilnohirsk",
  storageBucket: "smart-vilnohirsk.firebasestorage.app",
  messagingSenderId: "676865197841",
  appId: "1:676865197841:web:5d53065b2bb211bf77eeb0"
};
const FIREBASE_VAPID_KEY = "BHmSY-eFLxPx60kZjEwkhEDXhYri04G6d-Pl37o-p6qQaCJT88VZImQiDPOoBTgEn9aRmZHsmw5Y5qhmsQ8y2Ls";

let currentDataSignature = {};
// Плитка «Вакансії» (03.12.2026: «общее количество вакансий на плитке перенести… и сделай уведомление когда
// будут появляться новые вакансии. чтобы люди понимали что пришла новая вакансия»): скільки всього — під
// назвою, а в куті — «+N», скільки з'явилося з минулого заходу (ті самі, що позначені «Нове» в розділі).
var jobsTileState = { total: 0, fresh: 0 };
let allFleaMarketItems = []; let fleaRenderLimit = 20; let currentFleaSort = 'new';
let allEstateItems = []; let estateRenderLimit = 20; let currentEstateSort = 'new';
let allPromoItems = [];
let phonebookRawData = [];
let isPageVisible = true;

// === РОЗДІЛИ НА ТЕХНІЧНОМУ ОБСЛУГОВУВАННІ ===
// Розділи неоном (для всіх з 23.12.2026): шаблони — js/rozdily.js, вигляд — css/neon.css і css/rozdily.css з класом
// html.neon. NX — чи шаблони на місці: файл не завантажився або старий браузер його не зрозумів — клас знімаємо,
// і весь сайт показує себе по-старому. nxI — тонкий світний значок, а без неону — емодзі
const NX = typeof nxOn === 'function' && nxOn();
if (!NX) document.documentElement.classList.remove('neon');
const nxI = (emoji, icon) => (NX ? ogIcon(icon) : emoji);
// Новий «Мій кабінет» — «Мій дім» (з 23.12.2026 — для всіх): js/kabinet.js і css/kabinet.css з класом html.kab.
// Файл не завантажився — KB хибне, і працює старий кабінет, що нижче
const KB = typeof kbOn === 'function' && kbOn();
if (KB) document.documentElement.classList.add('kab');

// Тимчасово вимкнені розділи: замість змісту — картка «🛠 Технічне обслуговування», на плитці — значок 🛠.
// Такий розділ і не вантажиться (карта — без Leaflet, довідник — без запиту на сервер).
// Щоб повернути розділ, приберіть його рядок звідси (і оновіть версію app.js в index.html).
const MAINTENANCE_TABS = {
  'map-tab': '«Карта міста» тимчасово недоступна: оновлюємо карту.',
  'city-guide-tab': '«Міський довідник» тимчасово недоступний: оновлюємо номери й служби.'
};
// Плитки, які тимчасово не натискаються (13.12.2026: «отключи временно раздел "карта города"… или просто сделай
// раздел неактивный для нажатия»): плитка лишається на головній — притушена, зі значком 🛠, — але не відкривається.
// Щоб знову дозволити натискати, приберіть розділ звідси (і оновіть версії app.js та styles.css в index.html).
const INACTIVE_TILES = ['map-tab'];
// Поки довідник на обслуговуванні, екстрені номери лишаються під рукою
const MAINT_SOS = [['101', 'пожежна'], ['102', 'поліція'], ['103', 'швидка'], ['104', 'газова'], ['112', 'екстрена']];
function maintCardHtml(tabId) {
  const sos = tabId === 'city-guide-tab'
    ? '<div class="maint-sos">Екстрені служби працюють як завжди:<div class="maint-sos-list">'
      + MAINT_SOS.map(([n, t]) => `<a href="tel:${n}"><b>${n}</b> ${t}</a>`).join('') + '</div></div>'
    : '';
  return '<div class="maint-card" role="status"><div class="maint-ico" aria-hidden="true">' + nxI('🛠', 'wrench') + '</div>'
    + '<div class="maint-title">Технічне обслуговування</div>'
    + `<div class="maint-text">${escapeHTML(MAINTENANCE_TABS[tabId])} Незабаром повернемося!</div>${sos}</div>`;
}
function applyMaintenance() {
  Object.keys(MAINTENANCE_TABS).forEach(tabId => {
    const sec = document.getElementById(tabId);
    if (sec && !sec.querySelector(':scope > .maint-card')) { sec.classList.add('maint'); sec.insertAdjacentHTML('afterbegin', maintCardHtml(tabId)); }
    document.querySelectorAll(`.tab-btn[onclick*="'${tabId}'"]`).forEach(b => b.classList.add('maint'));
  });
  // Об'єднана плитка — «на обслуговуванні», лише коли такі всі її частини
  document.querySelectorAll('#tile-home .th-tile[data-tab]').forEach(tile => {
    const merge = tile.dataset.merge && TILE_MERGES[tile.dataset.merge];
    const tabs = merge ? merge.parts.map(p => p[0]) : [tile.dataset.tab];
    if (!tabs.every(t => MAINTENANCE_TABS[t])) return;
    tile.classList.add('th-maint');
    const d = tile.querySelector('.th-d');
    if (d) d.textContent = 'На обслуговуванні';
  });
  INACTIVE_TILES.forEach(tabId => {
    document.querySelectorAll(`#tile-home .th-tile[data-tab="${tabId}"]`).forEach(tile => { tile.disabled = true; tile.classList.add('th-off'); });
  });
}
let phonebookSearchTimer = null;

// СУПЕРБЫСТРЫЙ КЭШ В ОПЕРАТИВНОЙ ПАМЯТИ (НЕ ТОРМОЗИТ ТЕЛЕФОН)
const memoryDataCache = {};

// Запоминаем порядок перемешанных списков, чтобы они не прыгали при автообновлении
const shuffleCache = {};

// Підпис останніх відрендерених даних по блоках: автооновлення перемальовує DOM
// лише коли дані реально змінилися — інакше кожні 2-5 хв закривались відкриті
// картки/деталі та скидались каруселі на перший слайд.
// isNewItem не входить у підпис: зняття позначки «Нове» — не привід перезбирати блок.
const lastRenderSig = {};
function dataChanged(key, data) {
    let sig = '';
    try { sig = JSON.stringify(data, (k, v) => k === 'isNewItem' ? undefined : v); } catch (e) { sig = 'x' + Date.now(); }
    if (lastRenderSig[key] === sig) return false;
    lastRenderSig[key] = sig;
    return true;
}

// Підпис ставиться ще до збірки HTML. Якщо збірка впаде з помилкою, блок
// вважатиметься «вже відрендереним» і автооновлення більше ніколи його не
// перемалює — розділ зависне зламаним до наступної зміни даних.
// Тому кожен catch завантажувача скидає свій підпис через цю функцію.
function invalidateRender(key) { delete lastRenderSig[key]; }

// Раніше половина catch-блоків мовчала: зламаний розділ виглядав просто
// порожнім, а в консолі не було ані рядка — причину не було де шукати.
function logSectionError(section, e) {
    try { console.error('[Смарт Вільногірськ] розділ «' + section + '»:', e); } catch (_) {}
}

// === БЕЗОПАСНОСТЬ И УТИЛИТЫ ===
function escapeHTML(str) {
    // Саме порівняння з null/undefined, а не «if (!str)»: інакше число 0 і false
    // перетворювались на порожній рядок (напр. «💺 Місць: » замість «💺 Місць: 0»).
    if (str === null || str === undefined || str === '') return '';
    return String(str).replace(/[&<>'"]/g, tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag]));
}

// Безопасная замена переносов строк после экранирования
function nl2br(str) {
    return escapeHTML(str).replace(/\n/g, '<br>');
}

// Примітка з кількох рядків (як у файлі розкладу): кожен рядок — з нового
// абзацу, порожні — геть. 14.12.2026: «сделай так везде чтобы дата была с
// нового абзаца» — рядки зливались в один («…не курсує 15 грудня — ВІДМІНЕНА
// 16 грудня — …»).
function noteLinesHtml(text) {
    return String(text == null ? '' : text).split(/\r?\n/)
        .map(line => line.trim()).filter(Boolean)
        .map(line => `<span class="note-line">${escapeHTML(line)}</span>`).join('');
}

// То же что и nl2br, но дозволяє теги <b>...</b> (для alert/communal/news, де адмін форматує текст)
function nl2brWithBold(str) {
    // Спочатку повністю екрануємо HTML
    let safe = escapeHTML(str);
    // Тепер повертаємо назад тільки <b> і </b> (адмін форматує текст у YAML)
    safe = safe.replace(/&lt;b&gt;/g, '<b>').replace(/&lt;\/b&gt;/g, '</b>');
    // Переноси рядків
    return safe.replace(/\n/g, '<br>');
}

// Безпечне пакування даних в onclick-атрибут: encodeURIComponent не кодує апостроф,
// тому доекрануємо його вручну (інакше ' у даних розриває JS-рядок всередині атрибута)
function packForAttr(obj) {
    return encodeURIComponent(JSON.stringify(obj)).replace(/'/g, '%27');
}

// Посилання з даних (таблиці, сервери) → лише http(s). javascript:, data: тощо в href не потрапляють:
// повертаємо '' — і замість посилання показуємо просто текст. Адресу без протоколу (www.…, instagram.com/…)
// доповнюємо https://, а @нік — як сторінку в Instagram.
function safeHttpUrl(value, instagramHandle) {
    const s = String(value == null ? '' : value).trim();
    if (!s || /[\s"'<>\\]/.test(s)) return '';
    if (/^https?:\/\/[^/?#]/i.test(s)) return s;
    if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/|$)/i.test(s)) return 'https://' + s;
    const nick = instagramHandle && /^@([\w.]{1,30})$/.exec(s);
    return nick ? 'https://www.instagram.com/' + nick[1] + '/' : '';
}

// Телефон → клікабельне tel:-посилання; якщо цифр немає (напр. «Не вказано») —
// повертаємо просто текст, щоб не створювати порожній href="tel:"
function phoneLinkHtml(phone, cls, prefix) {
    const raw = String(phone == null ? '' : phone).trim();
    const clean = raw.replace(/[^0-9+]/g, '');
    const pre = prefix || '';
    if (clean.replace(/\D/g, '').length < 5) return pre + escapeHTML(raw || 'Не вказано');
    return `<a href="tel:${clean}" class="${cls || 'shop-phone-link'}">${pre}${escapeHTML(raw)}</a>`;
}

// Гнучка перевірка VIP-прапорця з таблиці: True для будь-якого непорожнього значення, окрім явних "ні"
function isVipFlag(s) {
  if (s === true) return true;
  if (!s) return false;
  const v = String(s).trim().toLowerCase();
  if (v === '' || v === 'ні' || v === 'нi' || v === 'no' || v === 'нет' || v === '0' || v === 'false' || v === '-' || v === '—') return false;
  return true;
}

// Красивые тост-уведомления вместо alert()
function showToast(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.style.cssText = 'position:fixed; top:20px; left:50%; transform:translateX(-50%); z-index:1000000; display:flex; flex-direction:column; gap:10px; align-items:center; pointer-events:none; max-width:90vw;';
        document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    const colors = {
        success: 'linear-gradient(135deg, #00ff9c, #00b8ff)',
        error: 'linear-gradient(135deg, #ff4d4d, #ff3366)',
        info: 'linear-gradient(135deg, #38bdf8, #2a5298)'
    };
    const textColors = { success: '#0b1d3a', error: '#fff', info: '#fff' };
    toast.style.cssText = `background:${colors[type]||colors.info}; color:${textColors[type]||'#fff'}; padding:14px 22px; border-radius:14px; font-weight:700; font-size:14px; box-shadow:0 10px 30px rgba(0,0,0,0.4); pointer-events:auto; max-width:90vw; text-align:center; line-height:1.4; transform:translateY(-20px); opacity:0; transition:all 0.3s ease; word-break:break-word;`;
    toast.textContent = message;
    container.appendChild(toast);
    requestAnimationFrame(() => { toast.style.transform = 'translateY(0)'; toast.style.opacity = '1'; });
    const hide = () => {
        toast.style.transform = 'translateY(-20px)'; toast.style.opacity = '0'; toast.style.pointerEvents = 'none';
        setTimeout(() => toast.remove(), 300);
    };
    const timer = setTimeout(hide, type === 'error' ? 4500 : 3000);
    toast.addEventListener('click', () => { clearTimeout(timer); hide(); }); // торкнулися — одразу прибираємо: воно закриває «Назад»
    return toast;
}

function getDriveImageUrl(rawUrl) {
    let photoUrl = String(rawUrl).trim();
    if (!photoUrl) return '';
    let fileId = '';
    if (photoUrl.includes('id=')) fileId = photoUrl.split('id=')[1].split('&')[0];
    else if (photoUrl.includes('file/d/')) { let match = photoUrl.match(/\/d\/(.*?)\//); if (match && match[1]) fileId = match[1]; }
    return fileId ? `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000` : photoUrl;
}

// === ЛОГИКА НОВЫХ ЭЛЕМЕНТОВ И КРАСНЫХ ТОЧЕК ===
const NEW_BADGE_HTML = '<span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:#ff3366; box-shadow:0 0 8px #ff3366; animation:pulseAlert 2s infinite; margin-left:6px; vertical-align:middle;" title="Нове"></span>';

// Ключ картки для позначки «Нове». Беремо стабільні поля, а не весь об'єкт:
// інакше зміна суми збору чи статусу знову підсвічувала б стару картку.
function itemKey(item) {
    if (item == null) return '';
    if (typeof item !== 'object') return String(item).slice(0, 80);
    const pick = (names) => {
        for (const n of names) {
            if (item[n] != null && String(item[n]).trim() !== '') return String(item[n]).trim();
        }
        return '';
    };
    const main = pick(['title', 'name', 'number', 'url', 'photo', 'image', 'description']);
    const extra = pick(['date', 'date_missing', 'validUntil', 'phone', 'company', 'from']);
    const k = (main + '|' + extra).slice(0, 80);
    return k === '|' ? '' : k;
}

// Раніше «побачене» зберігалось як КІЛЬКІСТЬ карток. Через це прибрані й додані
// оголошення (довжина списку та сама) не позначались новими взагалі, а після
// скорочення списку лічильник назавжди лишався завищеним. Тепер зберігаємо самі
// ключі карток. Старий числовий формат мовчки мігрує при першому заході.
function readSeenSet(key) {
    let raw = null;
    try { raw = localStorage.getItem('seen_' + key); } catch (e) { return null; }
    if (raw === null || /^\d+$/.test(raw)) return null; // немає або старий формат
    try {
        const arr = JSON.parse(raw);
        return Array.isArray(arr) ? new Set(arr) : null;
    } catch (e) { return null; }
}
// Обмеження лише щоб не роздути localStorage на зіпсованих даних. Список
// перезаписується цілком (не накопичується), тому межа має бути свідомо вищою
// за будь-який реальний розділ: при 200 усе, що далі двохсотої картки,
// назавжди лишалося б позначеним «Нове».
const SEEN_KEYS_LIMIT = 2000;
function saveSeenSet(key, keys) {
    try { localStorage.setItem('seen_' + key, JSON.stringify((keys || []).slice(0, SEEN_KEYS_LIMIT))); } catch (e) {}
}

function markNewItems(array, key) {
    if (!array || !array.length) return array;
    const seen = readSeenSet(key);
    if (!seen) return array; // перший візит або міграція — нічого не підсвічуємо
    array.forEach(it => {
        if (!it || typeof it !== 'object') return;
        const k = itemKey(it);
        if (k && !seen.has(k)) it.isNewItem = true;
    });
    return array;
}

// Ведёт счётчик seen_<key> для пометок «Нове» на карточках.
// Красная точка на вкладках полностью убрана — здесь только бухгалтерия.
function checkNotification(key, dataArray) {
  const keys = (dataArray || []).map(itemKey).filter(Boolean);
  currentDataSignature[key] = keys;
  // Перший захід або старий числовий формат — просто запам'ятовуємо поточний стан
  if (readSeenSet(key) === null) saveSeenSet(key, keys);
}

// Людина відкрила розділ — усе, що там зараз, вважається побаченим
function clearNotification(key) {
  if (Array.isArray(currentDataSignature[key])) saveSeenSet(key, currentDataSignature[key]);
  // Плитка «Вакансії»: «+N» нових зникає, щойно розділ відкрили
  if (key === 'jobs' && jobsTileState.fresh) { jobsTileState.fresh = 0; syncTileHome(); }
  if (key === 'seek') rbBadge(0); // «Шукаю роботу» (js/robota.js) — так само
}

// Исправленный fallback для копирования (работает на iOS)
function fallbackCopyText(text, successCb) {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.position = "absolute";
    textArea.style.top = "0";
    textArea.style.left = "0";
    textArea.style.opacity = "0";
    textArea.style.pointerEvents = "none";
    textArea.setAttribute('readonly', '');
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    textArea.setSelectionRange(0, 99999);
    try { 
        document.execCommand('copy'); 
        if (successCb) successCb(); 
    } catch (err) {} 
    document.body.removeChild(textArea);
}

function copyToClipboardBtn(text, btn) {
    const showSuccess = () => {
        const originalHtml = btn.innerHTML;
        btn.innerHTML = NX ? ogIcon('check') + 'Скопійовано' : '<span style="color:#00ff9c">✔️ Скопійовано</span>';
        setTimeout(() => { btn.innerHTML = originalHtml; }, 2000);
    };
    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(showSuccess).catch(() => fallbackCopyText(text, showSuccess));
    } else {
        fallbackCopyText(text, showSuccess);
    }
}

// === Підтримати проєкт: скопіювати номер картки, поділитися сайтом, запропонувати ідею ===
const DONATE_CARD = '4874100039182863';
function donateCopy(btn) {
  const cap = btn.querySelector('.dj-cap');
  const done = () => {
    btn.classList.add('dj-copied'); if (cap) cap.textContent = 'Номер скопійовано ✓';
    showToast('✅ Номер картки скопійовано — вставте його в застосунку свого банку', 'success');
    clearTimeout(btn._t); btn._t = setTimeout(() => { btn.classList.remove('dj-copied'); if (cap) cap.textContent = 'або на картку monobank'; }, 2500);
  };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(DONATE_CARD).then(done).catch(() => fallbackCopyText(DONATE_CARD, done));
  else fallbackCopyText(DONATE_CARD, done);
}
async function donateShare() {
  const data = { title: 'Smart Вільногірськ', text: 'Світло за чергами, електрички, попутки й новини Вільногірська — в одному місці', url: 'https://vilnohirsk.online/' };
  if (navigator.share) {
    try { await navigator.share(data); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  // Немає системного «Поділитися» (комп'ютер) — копіюємо посилання
  const done = () => showToast('🔗 Посилання на сайт скопійовано — надішліть його друзям', 'success');
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(data.url).then(done).catch(() => fallbackCopyText(data.url, done));
  else fallbackCopyText(data.url, done);
}
// «Ідея» — одразу у вікно техпідтримки з темою «Ідея»
function donateIdea() {
  closeModalForm(null, 'donate-modal');
  openModalForm('custom-feedback-form', 'feedback-modal');
  const r = document.querySelector('#custom-feedback-form input[name="topic"][value="idea"]'); if (r) r.checked = true;
  const t = document.getElementById('beta-feedback-text'); if (t) t.focus();
}

// Розділ не завантажився — показуємо чесне повідомлення з кнопкою повтору.
// Раніше при недоступному CDN розділ просто лишався порожнім назавжди:
// ні тексту, ні пояснення, людина дивилась на біле місце.
function showSectionFailure(containerId, loaderName, key) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = '<div class="sec-fail">'
    + '<div class="sec-fail-ico">' + nxI('📡', 'signal') + '</div>'
    + '<div class="sec-fail-title">Не вдалося завантажити розділ</div>'
    + '<div class="sec-fail-sub">Схоже, зник інтернет або сервіс не відповідає.</div>'
    + '<button type="button" class="sec-fail-btn" onclick="retrySection(\'' + loaderName + '\', \'' + key + '\')">' + nxI('🔄', 'refresh') + ' Спробувати ще раз</button>'
    + '</div>';
}

// Кнопка «Спробувати ще раз»: скидаємо лічильники очікування бібліотек,
// інакше вичерпаний лічильник одразу віддав би ту саму помилку.
function retrySection(loaderName, key) {
  if (key) { delete papaTries[key]; delete yamlTries[key]; }
  const fn = window[loaderName];
  if (typeof fn === 'function') { try { fn(); } catch (e) { logSectionError('повтор завантаження', e); } }
}

// Спільне очікування бібліотеки з CDN: поки вантажиться — тихо чекаємо,
// коли вичерпали спроби — віддаємо керування onGiveUp (показ помилки/ховання блока).
function libReady(store, key, isLoaded, retry, onGiveUp) {
  if (isLoaded()) { delete store[key]; return true; }
  const now = Date.now();
  const st = store[key];
  // Новий «сеанс» очікування, якщо попередній був давно (напр. автооновлення через 5 хв):
  // інакше вичерпаний лічильник назавжди заблокував би розділ, навіть коли CDN оживе.
  if (!st || now - st.last > 30000) store[key] = { n: 0, last: now };
  const s = store[key];
  s.last = now;
  if (s.n++ < 40) setTimeout(retry, 250); // ~10 секунд очікування на CDN
  else if (typeof onGiveUp === 'function') { try { onGiveUp(); } catch (e) { logSectionError('очікування бібліотеки', e); } }
  return false;
}

// PapaParse (розбір CSV) підключається з CDN.
const papaTries = {};
function papaLoaded() { return typeof Papa !== 'undefined' && Papa && typeof Papa.parse === 'function'; }
function papaReady(key, retry, onGiveUp) {
  return libReady(papaTries, key, papaLoaded, retry, onGiveUp);
}

// Вакансіям, барахолці й нерухомості, крім PapaParse, потрібні картки з js/ogoloshennya.js.
// Файл не завантажився (обрив зв'язку) — просимо його ще раз, не частіше ніж раз на 12 секунд.
let ogAskedAt = 0;
function cardsReady(key, retry, onGiveUp) {
  const cards = typeof ogJobCard === 'function';
  if (!cards && Date.now() - ogAskedAt > 12000) {
    ogAskedAt = Date.now();
    const s = document.createElement('script'), tag = document.querySelector('script[src*="ogoloshennya.js"]');
    s.src = tag ? tag.src : './js/ogoloshennya.js';
    document.head.appendChild(s);
  }
  return libReady(papaTries, key, () => cards && papaLoaded(), retry, onGiveUp);
}

// js-yaml (розбір data/*.yaml) — теж з CDN, поводимось так само.
const yamlTries = {};
function yamlReady(key, retry, onGiveUp) {
  return libReady(yamlTries, key, () => typeof jsyaml !== 'undefined' && jsyaml && typeof jsyaml.load === 'function', retry, onGiveUp);
}

// Хелпер для таймаута fetch (если сервер не отвечает за N секунд — отменяем)
function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    return fetch(url, { ...options, signal: controller.signal })
        .finally(() => clearTimeout(timeoutId));
}

// Пауза
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// ОБНОВЛЕННАЯ ФУНКЦИЯ КЭШИРОВАНИЯ С RETRY (для пробуждения "холодного" Railway)
async function fetchCachedText(url, key, ttlMinutes = 1) {
    const now = Date.now();
    if (memoryDataCache[key] && (now - memoryDataCache[key].time) < ttlMinutes * 60 * 1000) {
        return memoryDataCache[key].text;
    }
    
    // Расписание попыток: 0с (сразу), 2с, 4с
    const retryDelays = [0, 2000, 4000];
    let lastError = null;
    
    for (let attempt = 0; attempt < retryDelays.length; attempt++) {
        if (retryDelays[attempt] > 0) {
            await sleep(retryDelays[attempt]);
        }
        try {
            const separator = url.includes('?') ? '&' : '?'; 
            const freshUrl = url + separator + '_nocache=' + Date.now();
            const r = await fetchWithTimeout(freshUrl, { cache: 'no-store' }, 8000); 
            if (!r.ok) throw new Error('HTTP ' + r.status);
            const text = await r.text(); 
            memoryDataCache[key] = { time: Date.now(), text: text };
            return text;
        } catch (e) { 
            lastError = e;
            // Логируем тихо, не пугаем юзера
            console.warn(`[${key}] Спроба ${attempt + 1} не вдалася:`, e.message);
        }
    }
    
    // Все 3 попытки провалились — отдаём старый кэш если есть, иначе кидаем ошибку
    if (memoryDataCache[key]) {
        console.warn(`[${key}] Використовуємо застарілий кеш`);
        return memoryDataCache[key].text;
    }
    throw lastError || new Error('Не вдалося завантажити дані');
}

async function fetchCachedJson(url, key, ttlMinutes = 1) { 
  const text = await fetchCachedText(url, key, ttlMinutes);
  return JSON.parse(text); 
}

function formatUAPhone(input) {
    let d = input.value.replace(/\D/g, '');
    if (d === '38' || d === '3' || d === '') { input.value = '+380'; return; }
    if (d.startsWith('0') && !d.startsWith('380')) d = '38' + d; else if (!d.startsWith('380')) d = '380' + d;
    let body = d.substring(3); if (body.startsWith('0')) body = body.substring(1); if (body.startsWith('380')) body = body.substring(3);
    input.value = '+380' + body.substring(0, 9);
}

let currentGallery = []; let currentGalleryIndex = 0; let windowEventImages = []; let currentVilnohirskPhotos = [];
let touchStartX = 0; let touchStartY = 0; let touchEndX = 0; 
let currentZoom = 1; let minZoom = 1; let maxZoom = 4;
let panX = 0; let panY = 0; let startPanX = 0; let startPanY = 0;
let startDistance = 0; let startZoom = 1; let isPinching = false; let lastTap = 0;

function openImageModal(images, index, event) {
  if (event) event.stopPropagation(); let normalizedImages = [];
  if (typeof images === 'string') { normalizedImages = [{url: images}]; } else { normalizedImages = images.map(img => typeof img === 'string' ? {url: img} : img); }
  currentGallery = normalizedImages; currentGalleryIndex = index || 0;
  const track = document.getElementById('modal-image-track'); 
  track.innerHTML = currentGallery.map(img => `<div class="image-modal-slide" onclick="handleSlideClick(event)"><img src="${escapeHTML(img.url)}" alt="Фото" decoding="async">${img.author ? `<div style="position:absolute; bottom:60px; left:50%; transform:translateX(-50%); color:#fff; font-weight:700; font-size:12px; background:rgba(0,0,0,0.6); padding:6px 14px; border-radius:14px; z-index:100002; pointer-events:none; white-space:nowrap;">📸 Фото: ${escapeHTML(img.author)}</div>` : ''}</div>`).join('');
  track.style.transition = 'none'; updateModalImage(); 
  
  const modalObj = document.getElementById('image-modal');
  modalObj.style.zIndex = '9999999';
  // Фото на весь екран — окремий крок в історії: «Назад» телефону закриває фото, а не розділ чи картку під ним
  if (!modalObj.classList.contains('active')) { try { history.pushState(Object.assign({}, history.state, { photo: 1 }), ''); } catch (e) {} }
  modalObj.classList.add('active');
  
  document.body.style.overflow = 'hidden'; setTimeout(() => { track.style.transition = 'transform 0.3s cubic-bezier(0.25,1,0.5,1)'; }, 50);
}

function updateModalImage() {
    currentZoom = 1; panX = 0; panY = 0;
    document.querySelectorAll('.image-modal-slide img').forEach(img => { img.style.transform = ''; img.style.transition = 'transform 0.3s ease'; });
    const track = document.getElementById('modal-image-track'); if (track) track.style.transform = `translate3d(-${currentGalleryIndex * 100}%, 0, 0)`;
    const counter = document.getElementById('modal-image-counter');
    if (currentGallery.length > 1) { counter.style.display = 'block'; counter.innerText = `${currentGalleryIndex + 1} з ${currentGallery.length}`; } else { counter.style.display = 'none'; }
}

function handleSlideClick(e) { 
  e.stopPropagation(); const currentTime = new Date().getTime(); const tapLength = currentTime - lastTap;
  if (tapLength < 300 && tapLength > 0) {
      if (currentZoom > 1) { currentZoom = 1; panX = 0; panY = 0; } else { currentZoom = 2.5; }
      const activeImg = document.querySelector('.image-modal-track .image-modal-slide:nth-child(' + (currentGalleryIndex + 1) + ') img');
      if (activeImg) { activeImg.style.transition = 'transform 0.3s ease'; activeImg.style.transform = currentZoom === 1 ? '' : `translate3d(0, 0, 0) scale(${currentZoom})`; }
      lastTap = 0; return;
  }
  lastTap = currentTime; if (currentGallery.length <= 1 || currentZoom > 1) return; 
  if (e.clientX > window.innerWidth / 2) nextModalImage(); else prevModalImage(); 
}

function prevModalImage() { if (currentGallery.length <= 1 || currentGalleryIndex === 0) return; currentGalleryIndex--; updateModalImage(); }
function nextModalImage() { if (currentGallery.length <= 1 || currentGalleryIndex === currentGallery.length - 1) return; currentGalleryIndex++; updateModalImage(); }
function getDistance(t1, t2) { return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY); }

function handleTouchStart(e) { 
  if (e.touches.length === 2) {
      isPinching = true; startDistance = getDistance(e.touches[0], e.touches[1]); startZoom = currentZoom;
      const activeImg = document.querySelector('.image-modal-track .image-modal-slide:nth-child(' + (currentGalleryIndex + 1) + ') img'); if (activeImg) activeImg.style.transition = 'none';
  } else if (e.touches.length === 1) {
      touchStartX = e.touches[0].clientX; touchStartY = e.touches[0].clientY; startPanX = panX; startPanY = panY;
      if (currentZoom === 1) { const track = document.getElementById('modal-image-track'); if(track) track.style.transition = 'none'; } 
      else { const activeImg = document.querySelector('.image-modal-track .image-modal-slide:nth-child(' + (currentGalleryIndex + 1) + ') img'); if (activeImg) activeImg.style.transition = 'none'; }
  }
}

function handleTouchMove(e) { 
  const activeImg = document.querySelector('.image-modal-track .image-modal-slide:nth-child(' + (currentGalleryIndex + 1) + ') img');
  if (e.touches.length === 2) {
      e.preventDefault(); currentZoom = Math.min(Math.max(startZoom * (getDistance(e.touches[0], e.touches[1]) / startDistance), minZoom), maxZoom);
      if (activeImg) { activeImg.style.transform = `translate3d(${panX}px, ${panY}px, 0) scale(${currentZoom})`; }
  } else if (e.touches.length === 1) {
      if (isPinching) return; const diffX = e.touches[0].clientX - touchStartX; const diffY = e.touches[0].clientY - touchStartY;
      if (currentZoom > 1) {
          e.preventDefault(); panX = startPanX + diffX; panY = startPanY + diffY;
          if (activeImg) { activeImg.style.transform = `translate3d(${panX}px, ${panY}px, 0) scale(${currentZoom})`; }
      } else {
          if (currentGallery.length <= 1) return; const track = document.getElementById('modal-image-track'); if(track) track.style.transform = `translate3d(calc(-${currentGalleryIndex * 100}% + ${diffX}px), 0, 0)`;
      }
  }
}

function handleTouchEnd(e) {
  if (e.touches.length === 0) isPinching = false;
  const activeImg = document.querySelector('.image-modal-track .image-modal-slide:nth-child(' + (currentGalleryIndex + 1) + ') img');
  if (activeImg) activeImg.style.transition = 'transform 0.3s ease';
  if (currentZoom <= 1) {
      currentZoom = 1; panX = 0; panY = 0; if (activeImg) activeImg.style.transform = '';
      if (e.changedTouches.length > 0 && !isPinching) {
          touchEndX = e.changedTouches[0].clientX; const track = document.getElementById('modal-image-track'); if(track) track.style.transition = 'transform 0.3s cubic-bezier(0.25,1,0.5,1)';
          if (currentGallery.length > 1) { if (touchEndX < touchStartX - 50) { nextModalImage(); } else if (touchEndX > touchStartX + 50) { prevModalImage(); } else { updateModalImage(); } }
      }
  }
}

let photoPop = false; // фото закрили хрестиком — його крок в історії саме знімається
function closeImageModal(event, fromHistory) { 
    if (event && event.target.id !== 'image-modal' && !event.target.classList.contains('image-modal-close') && !event.target.classList.contains('image-modal-slider') && !event.target.classList.contains('image-modal-slide')) { return; } 
    const modalObj = document.getElementById('image-modal');
    if (!modalObj.classList.contains('active')) return;
    modalObj.classList.remove('active'); 
    
    if (!document.querySelector('.custom-modal-overlay.active')) {
        document.body.style.overflow = ''; 
    }
    if (!fromHistory && history.state && history.state.photo) { photoPop = true; history.back(); }
}

function renderGallery(photos) {
    const container = document.getElementById('gallery-list-content'); if (!container) return;
    if (!photos || photos.length === 0) { container.innerHTML = '<div class="empty-msg">Фотографій поки немає</div>'; return; }
    currentVilnohirskPhotos = photos; 
    if (NX) { container.innerHTML = nxGalleryHtml(photos); return; }
    let html = '<div style="text-align: center; margin-bottom: 12px; font-size: 11px; color: rgba(255,255,255,0.7); font-weight: 600;">Маєте круті фото нашого міста? Надсилайте: <a href="https://t.me/vilnohirsk" target="_blank" rel="noopener" style="color: var(--time-green); text-decoration: none; font-weight: 800;">@vilnohirsk</a></div><div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:8px; padding: 5px;">';
    photos.forEach((item, i) => {
        const url = typeof item === 'string' ? item : item.url; const author = typeof item === 'object' && item.author ? item.author : '';
        const dotHtml = item.isNewItem ? '<div style="position:absolute; top:8px; right:8px; width:10px; height:10px; border-radius:50%; background:#ff3366; box-shadow:0 0 10px #ff3366; animation:pulseAlert 2s infinite; z-index:10;" title="Нове"></div>' : '';
        html += `<div style="aspect-ratio:1/1; border-radius:14px; overflow:hidden; box-shadow:0 4px 10px rgba(0,0,0,0.2); cursor:pointer; border:1px solid rgba(255,255,255,0.1); position:relative; background:rgba(255,255,255,0.05);" onclick="openImageModal(currentVilnohirskPhotos, ${i}, event)"><img alt="Фото міста" src="${escapeHTML(url)}" loading="lazy" decoding="async" onload="this.style.opacity='1'" style="width:100%; height:100%; object-fit:cover; opacity:0; transition:opacity 0.3s ease;">${dotHtml}${author ? `<div style="position:absolute; bottom:0; left:0; right:0; background:linear-gradient(to top, rgba(0,0,0,0.8), transparent); padding:20px 8px 8px 8px; font-size:10px; font-weight:700; color:rgba(255,255,255,0.9); text-align:left; text-shadow:0 1px 2px rgba(0,0,0,0.8); pointer-events:none; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">📸 ${escapeHTML(author)}</div>` : ''}</div>`;
    });
    container.innerHTML = html + '</div>';
}

async function loadGalleryData() {
  try { 
      const photos = await fetchCachedJson(`https://vilnohirsk-photos-production.up.railway.app/api/photos`, 'gallery_api', 5);
      markNewItems(photos, 'gallery');
      checkNotification('gallery', photos);
      if (dataChanged('render_gallery', photos)) renderGallery(photos);
  } catch(e) {
      logSectionError('фото міста', e); invalidateRender('render_gallery');
      const gc = document.getElementById('gallery-list-content');
      if (gc) gc.innerHTML = '<div class="empty-msg" style="color:#ff4d4d;">Помилка завантаження фотографій</div>';
  }
}

// Усиленная капча: случайные операции
// Відповідь капчі — у пам'яті сторінки: прихованого поля браузер може
// торкнутися сам (відновлення форми, автозаповнення). 14.12.2026: «люди не
// можуть ввести капчу — пише, що неправильно, хоча все правильно».
const CAPTCHA_ANSWERS = {};
function setupCaptcha(formId) {
  const form = document.getElementById(formId); if (!form) return;
  const num1 = Math.floor(Math.random() * 9) + 2;
  const num2 = Math.floor(Math.random() * 9) + 2;
  const operations = ['+', '-', '×'];
  const op = operations[Math.floor(Math.random() * operations.length)];
  let answer, expression;
  if (op === '+') { answer = num1 + num2; expression = `${num1} + ${num2}`; }
  else if (op === '-') {
    const a = Math.max(num1, num2), b = Math.min(num1, num2);
    answer = a - b; expression = `${a} - ${b}`;
  } else {
    answer = num1 * num2; expression = `${num1} × ${num2}`;
  }
  const exprSpan = form.querySelector('.captcha-expression');
  const answerInput = form.querySelector('.captcha-answer');
  const userInput = form.querySelector('.captcha-input');
  if (exprSpan) exprSpan.innerText = expression;
  CAPTCHA_ANSWERS[formId] = String(answer);
  if (answerInput) answerInput.value = answer;
  if (userInput) userInput.value = '';
}

function validateCaptcha(formId) {
  const form = document.getElementById(formId); if (!form) return false;
  const userInput = form.querySelector('.captcha-input'); const answerInput = form.querySelector('.captcha-answer');
  if (!userInput) return true;
  // Лише цифри (пробіл, крапка чи символ клавіатури — не помилка) і як число: «08» = «8»
  const typed = userInput.value.replace(/\D/g, '');
  // Без «??»: iPhone 5s, 6 (iOS 12) і Android до 2020 року його не розуміють — і тоді не працює весь цей файл
  const known = CAPTCHA_ANSWERS[formId], expected = known === undefined || known === null ? (answerInput ? answerInput.value : '') : known;
  if (typed === '' || expected === '' || Number(typed) !== Number(expected)) {
      showToast('🤖 Невірна відповідь у перевірці на анти-спам! Спробуйте ще раз.', 'error');
      setupCaptcha(formId);
      return false;
  }
  return true;
}

const compressAndGetBase64 = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader(); reader.readAsDataURL(file);
    reader.onload = (event) => {
        const img = new Image(); img.src = event.target.result;
        img.onload = () => {
            const canvas = document.createElement('canvas'); const MAX_WIDTH = 1000; const MAX_HEIGHT = 1000;
            let width = img.width; let height = img.height;
            if (width > height) { if (width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; } } 
            else { if (height > MAX_HEIGHT) { width *= MAX_HEIGHT / height; height = MAX_HEIGHT; } }
            canvas.width = width; canvas.height = height;
            const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height); // у JPEG немає прозорості: без білого тла логотип ставав на чорному
            ctx.drawImage(img, 0, 0, width, height); resolve(canvas.toDataURL('image/jpeg', 0.8).split(',')[1]);
        };
        // Без цього обробника промис завис би назавжди на пошкодженому/непідтримуваному файлі (напр. HEIC)
        img.onerror = () => reject(new Error('Не вдалося обробити фото. Спробуйте інший файл (JPG або PNG).'));
    }; reader.onerror = error => reject(error);
});
// Фото з телефона → data:image/jpeg: не більше max px по довшій стороні, перекодоване в JPEG — так фото
// швидше йде й без даних про телефон і GPS. Завелике — якість нижче, поки не вкладеться в limit знаків.
// («Проблеми міста» — 1600 px; техпідтримка — 2000 px, щоб на скріншотах читався текст.)
function shrinkPhoto(file, max = 1600, limit = 2400000) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type || 'image/')) { reject(new Error('not an image')); return; }
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      try {
        const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
        let q = 0.82, out = cv.toDataURL('image/jpeg', q);
        while (out.length > limit && q > 0.45) { q -= 0.1; out = cv.toDataURL('image/jpeg', q); }
        URL.revokeObjectURL(url);
        if (!/^data:image\/jpeg;base64,/.test(out)) { reject(new Error('encode')); return; }
        resolve(out);
      } catch (e) { URL.revokeObjectURL(url); reject(e); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')); };
    img.src = url;
  });
}

// Подати оголошення: '' — сервер прийняв, інакше — що сказати людині. Відповідь читаємо: раніше «Відправлено!»
// з'являлось, навіть коли оголошення не прийнято (ліміт, блокування, вхід, збій).
// Чекаємо до 6 хвилин (далі скрипт Google зупиняється сам): перевірка тексту й фото буває довгою
async function adSend(data) {
  let d = null;
  try { d = await cabScript(data, 360000); }
  catch (e) { if (!/не JSON/.test(String(e && e.message))) return '❌ Не вдалося надіслати — перевірте інтернет і спробуйте ще раз'; }
  const st = d && d.status;
  if (st === 'success' || st === 'ok') return '';
  if (st === 'limit') return '⏳ Забагато оголошень поспіль — спробуйте за годину';
  if (st === 'banned') return '🚫 Акаунт або номер телефону заблоковано: подавати оголошення не можна';
  if (st === 'auth') return 'Увійдіть у кабінет ще раз — і надішліть знову';
  return '❌ Помилка сервера. Спробуйте трохи пізніше';
}

async function submitGenericForm(event, formId, modalId, btnId, type, maxPhotos) {
  event.preventDefault(); if (cabBlockedSubmit() || !validateCaptcha(formId)) return;
  if (CAB_LOGIN_ONLY[type] && !cabUser) { fmLeave(modalId, () => cabLoginFirst(type)); return; } // вийшли з кабінету, поки заповнювали
  const btn = document.getElementById(btnId); const origText = btn.innerText; btn.innerText = maxPhotos ? 'Обробка фото...' : 'Відправка...'; btn.disabled = true; btn.style.opacity = '0.7';
  try {
    const form = document.getElementById(formId); const formData = new FormData(form); const sheetData = { formType: type };
    
    for (let [key, val] of formData.entries()) { 
        if (key !== 'photos') {
            let finalVal = val;
            if (key === 'phone' && val !== '+380') finalVal = "'" + val;
            if (type === 'estate' && key === 'price' && val) finalVal = val + ' ' + estateCurrency(formData.get('dealType'));
            sheetData[key] = finalVal;
        }
    }
    
    if (maxPhotos > 0) {
      const photos = form.querySelector('input[name="photos"]').files; if (photos.length > maxPhotos) throw new Error(`Максимум ${maxPhotos} фото!`);
      let b64 = []; for (let i = 0; i < photos.length; i++) b64.push(await compressAndGetBase64(photos[i])); sheetData.photosBase64 = b64;
    }
    // Є вхід у кабінет (бета) — додаємо токен: оголошення з'явиться в «Моїх оголошеннях» зі статусом модерації
    const idToken = await cabAdsToken(); if (idToken) sheetData.idToken = idToken;
    if (CAB_LOGIN_ONLY[type] && !idToken) throw new Error('не вдалося підтвердити вхід у кабінет. Перевірте інтернет і спробуйте ще раз');
    btn.innerText = 'Збереження...';
    const refused = await adSend(sheetData);
    if (refused) { showToast(refused, 'error'); return; } // форма лишається відкритою з усім, що людина написала
    showToast(idToken ? '✅ Відправлено! Статус — у «Моїх оголошеннях»' : '✅ Успішно відправлено на модерацію!', 'success');
    closeModalForm(null, modalId); form.reset(); setupCaptcha(formId);
    if (type === 'estate') { syncEstatePrice(); orendaKick(); }
    if (idToken) cabAdsChanged();
  } catch (e) { showToast('❌ Помилка: ' + e.message, 'error'); } finally { btn.innerText = origText; btn.disabled = false; btn.style.opacity = '1'; }
}

// Нерухомість: оренда — у гривнях, продаж — у доларах (підпис поля «Ціна» міняється разом з угодою)
function estateCurrency(deal) { return /продаж/i.test(String(deal || '')) ? '$' : 'грн'; }
function syncEstatePrice() {
  const form = document.getElementById('custom-estate-form'), label = document.getElementById('estate-price-label');
  if (!form || !label) return;
  const cur = estateCurrency(form.elements.dealType && form.elements.dealType.value);
  label.textContent = `Ціна (${cur})`;
  if (form.elements.price) form.elements.price.placeholder = cur === '$' ? '15000' : '5000';
}
// Оголошення нерухомості щойно збережено — просимо скрипт одразу опублікувати його в Telegram-чаті
// @vilnohirsk_orenda (якщо його схвалила перевірка). Не вийшло — за кілька хвилин це зробить сам скрипт.
function orendaKick() {
  try {
    fetch(APP_SCRIPT_URL, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ formType: 'orenda_sync' }) }).catch(() => {});
  } catch (e) {}
}

const UA_MONTHS_NOM = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];
const UA_WEEKDAYS_FULL = ['неділя', 'понеділок', 'вівторок', 'середа', 'четвер', "п'ятниця", 'субота'];
const UA_MONTHS_IN = ['у січні', 'у лютому', 'у березні', 'у квітні', 'у травні', 'у червні', 'у липні', 'у серпні', 'у вересні', 'у жовтні', 'у листопаді', 'у грудні'];
// Дата поїздки: число 1…31 і місяць січень…грудень (поточний обрано одразу). Року немає — він підставляється сам:
// місяць, що цього року вже минув, — наступний рік. Значення для сервера — у прихованому #input-date (РРРР-ММ-ДД).
function fillRideDate() {
  const dSel = document.getElementById('input-day'), mSel = document.getElementById('input-month');
  if (!dSel || !mSel) return;
  let days = '<option value="">Число</option>';
  for (let d = 1; d <= 31; d++) days += `<option value="${d}">${d}</option>`;
  dSel.innerHTML = days;
  mSel.innerHTML = '<option value="">Місяць</option>' + UA_MONTHS_NOM.map((name, i) => `<option value="${i + 1}">${name}</option>`).join('');
  mSel.value = String(Number(getKyivDateISO().split('-')[1]));
  syncRideDate();
}
function syncRideDate() {
  const dSel = document.getElementById('input-day'), mSel = document.getElementById('input-month');
  const out = document.getElementById('input-date'), hint = document.getElementById('input-date-hint');
  if (!dSel || !mSel || !out) return;
  const today = getKyivDateISO(), [ty, tm, td] = today.split('-').map(Number);
  const d = Number(dSel.value), m = Number(mSel.value), pad = (n) => String(n).padStart(2, '0');
  let msg = '', bad = false;
  out.value = '';
  if (d && m) {
    const y = m > tm || (m === tm && d >= td) ? ty : m < tm ? ty + 1 : ty;
    const inMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    if (d > inMonth) { bad = true; msg = `Такої дати немає: ${UA_MONTHS_IN[m - 1]} ${inMonth} ${pluralUk(inMonth, 'день', 'дні', 'днів')}`; }
    else if (m === tm && d < td) { bad = true; msg = 'Ця дата вже минула'; }
    else {
      out.value = `${y}-${pad(m)}-${pad(d)}`;
      const wd = UA_WEEKDAYS_FULL[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
      const tomorrow = new Date(Date.UTC(ty, tm - 1, td + 1)).toISOString().slice(0, 10);
      msg = out.value === today ? `Сьогодні, ${wd}` : out.value === tomorrow ? `Завтра, ${wd}` : wd.charAt(0).toUpperCase() + wd.slice(1);
      if (y > ty) msg += `, ${y} рік`;
    }
  }
  dSel.setCustomValidity(bad ? msg : ''); // браузер не дасть відправити форму з такою датою
  if (hint) { hint.textContent = msg; hint.classList.toggle('bad', bad); }
}
// Час кожні 30 хвилин: 00:00 … 23:30; after — лише пізніший за нього (для «до»)
function rideTimeOptions(after) {
  let html = '<option value="">--:--</option>';
  for (let h = 0; h < 24; h++) for (const mm of ['00', '30']) {
    const t = String(h).padStart(2, '0') + ':' + mm;
    if (!after || t > after) html += `<option value="${t}">${t}</option>`;
  }
  return html;
}
function fillRideTimes() {
  const from = document.getElementById('input-time-from');
  if (!from || from.tagName !== 'SELECT') return;
  from.innerHTML = rideTimeOptions();
  syncRideTimeTo();
}
// «до» — лише після «з»; обране раніше «до» лишаємо, якщо воно ще підходить
function syncRideTimeTo() {
  const from = document.getElementById('input-time-from'), to = document.getElementById('input-time-to');
  if (!from || !to || to.tagName !== 'SELECT') return;
  const keep = to.value;
  to.innerHTML = rideTimeOptions(from.value);
  if (keep && (!from.value || keep > from.value)) to.value = keep;
}

const STAT_MODALS = { 'feedback-modal': 'support', 'donate-modal': 'donate' };
function openModalForm(formId, modalId) {
  if (STAT_MODALS[modalId]) siteStat(STAT_MODALS[modalId], 'window');
  if (modalId) {
    const form = document.getElementById(formId); if(form && !(BB_NEW && form.dataset.draft)) form.reset(); if(formId) setupCaptcha(formId);
    // Не даємо вибрати минулу дату (поїздка BlaBlaCar, термін дії акції тощо)
    if (form) form.querySelectorAll('input[type="date"]').forEach(d => { d.min = getKyivDateISO(); });
    // Попутки: дата — число й місяць зі списків (рік підставляється сам), час — лише :00 і :30
    if (formId === 'custom-blabla-form') { if (BB_NEW) bbFormReady(); else { fillRideDate(); fillRideTimes(); } }
    if (formId === 'custom-estate-form') syncEstatePrice();
    if (form) cabFillForm(form); // ім'я й телефон з «Моїх даних» у кабінеті — у порожні поля
    document.getElementById(modalId).classList.add('active');
    if (BB_NEW) { fmOn = [formId, modalId]; fmStep(); }
  } else {
    document.getElementById(formId).classList.add('active');
  }
  document.body.style.overflow = 'hidden'; 
}

// Закрытие модалки с защитой от разблокировки скролла когда другая модалка открыта
function closeModalForm(event, modalId, byBack) { 
    if (!event || event.target.classList.contains('close-modal-btn') || event.target.id === modalId) { 
        document.getElementById(modalId).classList.remove('active'); 
        // Разблокируем скролл только если нет других активных модалок
        const hasOtherActive = document.querySelector('.custom-modal-overlay.active') || document.querySelector('.image-modal.active');
        if (!hasOtherActive) {
            document.body.style.overflow = '';
        }
        fmClosed(modalId, byBack);
    }
}

// ---- Форма — окремий крок в історії (після ревізії 28.12.2026; поки що лише в беті: fmOn буває лише там) ----
// «Назад» телефону закриває саму форму. Раніше він закривав розділ під нею, форма лишалась на екрані, а другий «Назад» виводив із сайту
const FM_STEP = Date.now(); // наш крок; з іншим числом — лишився від сторінки до оновлення
let fmOn = null, fmWas = null; // відкрита форма й остання закрита: [formId, modalId]
let fmPop = 0, fmNext = [];    // форму закрили на екрані — її крок саме знімається; що зробити, щойно він зніметься
function fmStep() {
  try { if (!history.state || history.state.form !== FM_STEP) history.pushState(Object.assign({}, history.state, { form: FM_STEP }), ''); } catch (e) {}
}
function fmClosed(modalId, byBack) {
  if (!fmOn || fmOn[1] !== modalId) return;
  const a = document.activeElement;
  if (a && document.getElementById(modalId).contains(a)) a.blur(); // разом із формою — і клавіатура телефону
  fmWas = fmOn; fmOn = null;
  if (!byBack && !fmPop && history.state && history.state.form === FM_STEP) { fmPop = setTimeout(fmDone, 2000); history.back(); }
}
function fmDone() {
  clearTimeout(fmPop); fmPop = 0;
  if (fmOn) fmStep(); // одразу відкрили іншу форму («Ідея» з «Підтримати») — крок потрібен новий
  fmNext.splice(0).forEach(go => go());
}
// Далі робимо щось своє з історією (кабінет, розділ) — лише коли крок форми вже знято: інакше «Назад» повертав би не туди
function fmAfter(go) { if (fmPop) fmNext.push(go); else go(); }
function fmLeave(modalId, go) { closeModalForm(null, modalId); fmAfter(go); }
// Крок по історії, який стосується форми (викликає popstate): true — далі нічого не робити
function fmOwnsPop(st) {
  if (fmPop) { fmDone(); return true; }
  if (fmOn) { closeModalForm(null, fmOn[1], true); return true; }
  // «Вперед» — знову та сама форма, з тим самим текстом
  if (st.form === FM_STEP && fmWas && !!st.tileSection === document.documentElement.classList.contains('section-open')) { openModalForm(fmWas[0], fmWas[1]); return true; }
  return false;
}

function closeAllShopDropdowns() { document.querySelectorAll('.shop-details-dropdown.open').forEach(el => { el.classList.remove('open'); if (el.parentElement) el.parentElement.classList.remove('tile-active'); }); document.querySelectorAll('.shops-tile-grid').forEach(grid => { grid.style.paddingBottom = '0px'; }); }

document.addEventListener('click', function(e) {
  // Де натиснули — за шляхом події, а не через e.target.closest(): кнопка, що перемальовує свій екран (напр. «Увійти через e-mail» у кабінеті), на цю мить
  // вже прибрана зі сторінки, і closest() не бачить, що вона була в кабінеті. Розділ під ним закривався — після входу чи «Назад» людина бачила порожній екран
  const path = e.composedPath ? e.composedPath() : [];
  const within = (sel) => (path.length ? path.some(n => n.matches && n.matches(sel)) : !!e.target.closest(sel));
  if (within('.image-modal') || within('.custom-modal-overlay')) return; // разом із тлом: дотик повз вікно закриває лише вікно, а не розділ під ним
  if (within('#toast-container')) return; // повідомлення вгорі екрана — теж не «повз розділ» (закривало розділ, викидало на головну)
  if (within('.section-bar')) return; // шапка розділу, відкритого з плитки, — свої кнопки
  if (within('.sec-tabs')) return; // перемикач частин об'єднаного розділу — теж (інакше клік закривав би розділ)
  if (within('#cabinet')) return; // кабінет — свої кнопки («Відкрити довідник» відкриває розділ — не закривати його тут же)
  if (!within('.alert-group')) { const alertDrawer = document.getElementById('alert-drawer'); if (alertDrawer) { alertDrawer.classList.remove('open'); document.querySelectorAll('#alert-tabs .tab-alert').forEach(b => b.classList.remove('active')); } }
  if (!within('.train') && !within('.details') && !within('.pb-category')) { document.querySelectorAll('.details.open').forEach(el => el.classList.remove('open')); document.querySelectorAll('.pb-category.open').forEach(el => el.classList.remove('open')); }
  if (!within('.shop-tile')) { closeAllShopDropdowns(); }
  if (!within('.schedule-group')) { const transportWidget = document.getElementById('main-list-widget'); if (transportWidget) transportWidget.classList.remove('open'); document.querySelectorAll('#schedule-tabs .tab-btn').forEach(b => b.classList.remove('active')); }
  if (!within('.market-group')) { const marketWidget = document.getElementById('market-drawer'); if (marketWidget) marketWidget.classList.remove('open'); document.querySelectorAll('#market-tabs .tab-btn').forEach(b => b.classList.remove('active')); }
});

function recalcDropdownHeight(imgEl) {
  const dropdown = imgEl.closest('.shop-details-dropdown'); const grid = imgEl.closest('.shops-tile-grid');
  if (dropdown && dropdown.classList.contains('open') && grid) { grid.style.paddingBottom = (dropdown.scrollHeight + 15) + 'px'; }
}

let cityMapInstance = null;
let cityMapTries = 0;
function initCityMap() {
  if (MAINTENANCE_TABS['map-tab']) return; // карта на технічному обслуговуванні — не вантажимо
  const el = document.getElementById('city-map');
  if (!el) return;
  if (typeof L === 'undefined') { // Leaflet ще не завантажився — почекаємо, але не вічно
    if (cityMapTries++ < 40) { setTimeout(initCityMap, 250); return; }
    el.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;text-align:center;padding:20px;color:rgba(255,255,255,0.7);font-size:13px;font-weight:600;">Не вдалося завантажити карту 😕<br>Перевірте інтернет та оновіть сторінку.</div>';
    return;
  }
  if (cityMapInstance) { setTimeout(() => cityMapInstance.invalidateSize(), 50); return; }
  const VILNOHIRSK = [48.4790, 34.0180];
  cityMapInstance = L.map(el, { center: VILNOHIRSK, zoom: 14, scrollWheelZoom: true, attributionControl: true });

  // Базовий шар «Карта» — стандартні тайли OpenStreetMap (CARTO тепер вимагає платний ключ API:
  // замість карти показував напис «API KEY REQUIRED»)
  const mapLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  });

  // Базовий шар «Супутник» (Esri World Imagery — безкоштовно, без ключа). 19-го масштабу над містом в Esri нема —
  // сіра заглушка «Map data not yet available»; на 19-му збільшуємо знімки 18-го (12.12.2026)
  const satLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19,
    maxNativeZoom: 18,
    attribution: 'Tiles &copy; Esri — Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community'
  });

  mapLayer.addTo(cityMapInstance);

  // Компактний сегментний перемикач Карта / Супутник
  const SwitchControl = L.Control.extend({
    options: { position: 'topright' },
    onAdd: function() {
      const box = L.DomUtil.create('div', 'map-basemap-switch');
      box.innerHTML = '<button type="button" class="map-bm-btn active" data-layer="map">🗺 Карта</button>'
                    + '<button type="button" class="map-bm-btn" data-layer="sat">🛰 Супутник</button>';
      L.DomEvent.disableClickPropagation(box);
      box.querySelectorAll('.map-bm-btn').forEach(btn => {
        btn.addEventListener('click', function() {
          const isSat = btn.dataset.layer === 'sat';
          if (isSat) { cityMapInstance.removeLayer(mapLayer); satLayer.addTo(cityMapInstance); }
          else { cityMapInstance.removeLayer(satLayer); mapLayer.addTo(cityMapInstance); }
          box.querySelectorAll('.map-bm-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
        });
      });
      return box;
    }
  });
  cityMapInstance.addControl(new SwitchControl());

  // Карта могла ініціалізуватись у прихованому контейнері — перерахуємо розмір
  setTimeout(() => cityMapInstance.invalidateSize(), 60);
  setTimeout(() => cityMapInstance.invalidateSize(), 400);
  loadMapPlaces();
}

// Шари міток за категоріями + панель фільтрів. Дані — data/places.yaml
// Структура: categories: [ { id, name, icon, color, show, places: [ { name, lat, lng, address, phone, show } ] } ]
let cityMapLayers = {};
async function loadMapPlaces() {
  // YAML-парсер підключений з defer і може ще не завантажитись — трохи зачекаємо
  if (!yamlReady('places', loadMapPlaces, () => logSectionError('карта міста', new Error('js-yaml не завантажився')))) return;
  try {
    const res = await fetch('./data/places.yaml?v=' + Date.now());
    if (!res.ok) return;
    const data = jsyaml.load(await res.text()) || {};
    const cats = Array.isArray(data.categories) ? data.categories : [];

    cityMapLayers = {};
    const visibleCats = []; // лише категорії з видимими точками — для панелі фільтрів

    cats.forEach(c => {
      // show: false у категорії — ховаємо весь блок
      if (!c || !c.id || c.show === false) return;
      // show: false у точці — ховаємо окрему мітку; пропускаємо точки без координат
      const places = (Array.isArray(c.places) ? c.places : []).filter(p =>
        p && p.show !== false && typeof p.lat === 'number' && typeof p.lng === 'number');
      if (!places.length) return; // порожню категорію не показуємо

      const layer = L.layerGroup().addTo(cityMapInstance);
      cityMapLayers[c.id] = layer;
      const color = c.color || '#38bdf8';
      const emoji = c.icon || '📍';

      places.forEach(p => {
        const icon = L.divIcon({
          className: 'map-pin',
          html: `<div class="map-pin-inner" style="background:${color};"><span>${emoji}</span></div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 30],
          popupAnchor: [0, -28]
        });
        const popup = `<div class="map-popup"><div class="map-popup-title">${escapeHTML(p.name || '')}</div>`
          + (p.address ? `<div class="map-popup-addr">📍 ${escapeHTML(p.address)}</div>` : '')
          + (p.phone ? `<div class="map-popup-addr">📞 <a href="tel:${String(p.phone).replace(/[^0-9+]/g,'')}">${escapeHTML(p.phone)}</a></div>` : '')
          + `</div>`;
        L.marker([p.lat, p.lng], { icon }).bindPopup(popup).addTo(layer);
      });

      visibleCats.push(c);
    });

    buildMapFilters(visibleCats);
  } catch (e) { logSectionError('карта міста', e); }
}

function buildMapFilters(cats) {
  const host = document.getElementById('map-filters');
  if (!host || !cats.length) return;
  // id підставляється в onclick, колір — у CSS-змінну: апостроф чи стороннє
  // значення у файлі раніше зламали б кнопку. Пропускаємо тільки безпечне.
  host.innerHTML = cats.map(c => {
    const id = String(c.id || '').replace(/[^A-Za-z0-9_-]/g, '');
    if (!id) return '';
    const color = /^#[0-9a-f]{3,8}$/i.test(String(c.color || '')) ? c.color : '#38bdf8';
    return `<button class="map-filter-btn active" data-cat="${id}" style="--fc:${color};" onclick="toggleMapCategory('${id}', this)">${escapeHTML(c.icon || '')} ${escapeHTML(c.name)}</button>`;
  }).join('');
}

function toggleMapCategory(catId, btn) {
  const layer = cityMapLayers[catId];
  if (!layer || !cityMapInstance) return;
  if (cityMapInstance.hasLayer(layer)) {
    cityMapInstance.removeLayer(layer);
    btn.classList.remove('active');
  } else {
    cityMapInstance.addLayer(layer);
    btn.classList.add('active');
  }
}

function switchAppTab(tabId, btn, group) {
  closeAllShopDropdowns();
  // Значення може бути списком: у вкладці «Новини та комунальний інформер»
  // лежать два потоки — комунальні й новини. Раніше знімався лише перший,
  // і червона позначка «Нове» на новинах не гасла ніколи.
  const notifs = {'alert-feed':['communal','news'], 'alert-events':'events', 'alert-gallery':'gallery', 'alert-volunteers':'volunteers', 'alert-promos':'promos', 'alert-phoenix':'phoenix', 'blablacar':'blablacar', 'trains':'trains', 'estate-tab':'estate', 'shopping-tab':'shopping', 'flea-market-tab':'flea', 'lost-found-tab':'lost', 'jobs-tab':'jobs', 'seek-tab':'seek', 'city-guide-tab':'guide'};
  const notifKeys = notifs[tabId];
  if (notifKeys) (Array.isArray(notifKeys) ? notifKeys : [notifKeys]).forEach(clearNotification);
  const drawers = { alert: 'alert-drawer', schedule: 'main-list-widget', market: 'market-drawer' };
  if (btn.classList.contains('active')) { btn.classList.remove('active'); document.documentElement.classList.remove('alarm-sec', 'pr-open'); const groupDrawer = document.getElementById(drawers[group]); if(groupDrawer) groupDrawer.classList.remove('open'); return; }
  // У самому розділі «Повітряна тривога» червона смужка під панеллю «Назад» не потрібна
  document.documentElement.classList.toggle('alarm-sec', tabId === 'air-alarm');
  document.documentElement.classList.toggle('pr-open', tabId === 'problems-tab'); // «Проблеми міста» — мапа на весь екран (js/problems.js)
  document.querySelectorAll('.main-list-widget, .shopping-drawer, .alert-drawer').forEach(d => d.classList.remove('open'));
  document.querySelectorAll('.tab-btn, .tab-alert').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
  const drawer = document.getElementById(drawers[group]);
  if (drawer) { drawer.classList.remove('drawer-events', 'drawer-communal'); if(tabId === 'alert-events') drawer.classList.add('drawer-events'); if(tabId === 'alert-feed') drawer.classList.add('drawer-communal'); drawer.classList.add('open'); }
  btn.classList.add('active'); const targetSection = document.getElementById(tabId); if (targetSection) targetSection.classList.add('active');
  if (tabId === 'alert-volunteers') { try { loadVolunteersData({forceRefresh: true}); } catch(e) { logSectionError('збори ЗСУ', e); } }
  if (tabId === 'map-tab') { try { initCityMap(); } catch(e) { logSectionError('карта міста', e); } }
  if (tabId === 'problems-tab') { try { prOpen(); } catch(e) { logSectionError('проблеми міста', e); } }
  if (tabId === 'utilities-tab' && typeof kuOpen === 'function') { try { kuOpen(); } catch(e) { logSectionError('комунальні послуги', e); } }
  if (TP_NEW && (tabId === 'long-trains' || tabId === 'buses')) tpEnter(tabId);
  if (BB_NEW && tabId === 'blablacar') bbEnter();
  if (tabId === 'long-trains') { renderLtDelays(); loadLtDelays(); } // затримки поїздів — одразу, далі раз на 5 с
  // затримки електричок від Укрзалізниці — одразу (давні з пам'яті браузера спершу прибираємо), далі раз на 5 с
  if (tabId === 'trains') { if (TR_NEW) trOpen = ''; renderDelaysBanner(); loadLtDelays(); }
  statTab(tabId, group);
}

// ===== СТАТИСТИКА РОЗДІЛІВ (Google Analytics) =====
// Що люди відкривають, сайт каже подією tab_view: назва — у tab_name, Google Tag Manager (GTM-TBDJ9B94) передає її в
// Analytics (G-PLRS3B3W6X, параметр «Розділ сайту»). Назва може бути будь-яка — у Google нічого налаштовувати не треба.
// Розділ — id його вкладки; вікна й екрани — svitlo, fuel, support, donate, cabinet і cabinet_<екран>, utilities_<що
// розгорнули>, problems_sent. Людською мовою їх показує застосунок «Адмінка ВО» → «Аналітика сайту» (SiteAnalytics.swift):
// з'явилась нова назва тут — додайте її й там.
function siteStat(name, group) {
  try { window.dataLayer = window.dataLayer || []; window.dataLayer.push({ event: 'tab_view', tab_name: name, tab_group: group }); } catch (e) {}
}
// Об'єднана плитка сама відкриває першу частину («Оголошення» — «Нерухомість»). Зараховуємо її, коли людина справді там
// лишилась: пробула 5 секунд, закрила розділ чи пішла із сайту. Одразу перемкнула на іншу частину — дивилась не першу
const STAT_FIRST_MS = 5000;
let statByTile = false; // розділ відкриває об'єднана плитка, а не людина саме цю частину
let statFirst = null;   // [вкладка, група, таймер] — перша частина, яку ще не зараховано
function statTab(tabId, group) {
  siteTitle(tilePartTitle(tabId));
  if (statFirst && tileMergeOf(statFirst[0]) === tileMergeOf(tabId)) { clearTimeout(statFirst[2]); statFirst = null; }
  statFirstDone();
  if (statByTile) statFirst = [tabId, group, setTimeout(statFirstDone, STAT_FIRST_MS)];
  else siteStat(tabId, group);
}
function statFirstDone() {
  if (!statFirst) return;
  const f = statFirst;
  statFirst = null; clearTimeout(f[2]);
  siteStat(f[0], f[1]);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) statFirstDone(); });
window.addEventListener('pagehide', statFirstDone);
// Назва вкладки браузера — те, що зараз на екрані: за нею Analytics показує, що читають просто зараз
const SITE_TITLE = document.title;
function siteTitle(name) { document.title = name ? name + ' · Smart Вільногірськ' : SITE_TITLE; }
function siteTitleBack() { // вікно закрили — знову назва того, що під ним
  const root = document.documentElement, sec = document.querySelector('.content-section.active');
  siteTitle(!root.classList.contains('section-open') ? '' : root.classList.contains('cabinet-open') ? 'Мій кабінет' : sec ? tilePartTitle(sec.id) : '');
}

// ===== ГОЛОВНА ПЛИТКАМИ («бенто») =====
// Поки що попередній перегляд: працює лише з класом html.tiles-mode (?tiles=1 в адресі вмикає
// й запам'ятовує, ?tiles=0 вимикає — див. скрипт у <head>). Плитки відкривають ті самі розділи,
// що й старі вкладки (switchAppTab), але окремим екраном із шапкою «Назад».
const TILE_TITLES = {
  'alert-feed': 'Новини та комунальний інформер', 'alert-events': 'Афіші', 'alert-gallery': 'Фото міста',
  'alert-volunteers': 'Допомога ЗСУ', 'alert-promos': 'Акції', 'alert-phoenix': 'ФЕНІКС · розшук',
  'trains': 'Електрички', 'long-trains': 'Потяги', 'buses': 'Автобуси', 'blablacar': 'Попутники', 'map-tab': 'Карта міста',
  'city-guide-tab': 'Міський довідник', 'estate-tab': 'Нерухомість', 'shopping-tab': 'Шопінг', 'flea-market-tab': 'Барахолка',
  'jobs-tab': 'Вакансії', 'lost-found-tab': 'Знахідки', 'garbage-tab': 'Вивіз сміття', 'air-alarm': 'Повітряна тривога',
  'problems-tab': 'Проблеми міста', 'utilities-tab': 'Комунальні послуги'
};

// Об'єднані плитки (спершу бета ?tiles=1, з 20.12.2026 — для всіх): одна плитка — кілька схожих розділів, а на екрані розділу
// під «Назад» — перемикач частин. Самі розділи ті самі, змінилось лише, як до них дістатися.
// [ключ]: назва на панелі «Назад» і частини [вкладка, група, підпис на перемикачі, колір] — у порядку перемикача.
// Колір — той, що був у старої плитки розділу: ним світиться іконка, а вибрана частина ним залита.
const TILE_MERGES = {
  transport: { title: 'Транспорт', parts: [['long-trains', 'schedule', 'Потяги', '#A18CD1'], ['buses', 'schedule', 'Автобуси', '#FFCC00']] },
  news: { title: 'Новини та комунальний інформер', parts: [['alert-feed', 'alert', 'Новини', '#FFD54A'], ['garbage-tab', 'market', 'Вивіз сміття', '#FFCC00']] },
  ads: { title: 'Оголошення', parts: [['estate-tab', 'market', 'Нерухомість', '#FF3366'], ['flea-market-tab', 'market', 'Барахолка', '#38BDF8'], ['lost-found-tab', 'market', 'Знахідки', '#00FFEA']] },
  shop: { title: 'Шопінг', parts: [['shopping-tab', 'market', 'Магазини', '#00FF9C'], ['alert-promos', 'alert', 'Акції', '#FF9F43']] },
  afisha: { title: 'Афіша', parts: [['alert-events', 'alert', 'Афіші', '#FF3366'], ['alert-gallery', 'alert', 'Фото міста', '#A18CD1']] },
  guide: { title: 'Довідник', parts: [['city-guide-tab', 'market', 'Довідник', '#FF9F43'], ['map-tab', 'schedule', 'Карта міста', '#78DC78']] }
};
// Будь-який шлях у розділ (плитка, сповіщення, кабінет) показує перемикач, якщо розділ — частина об'єднаного.
function tileMergeOf(tabId) {
  return Object.keys(TILE_MERGES).find(k => TILE_MERGES[k].parts.some(p => p[0] === tabId)) || null;
}
function tileTitleFor(tabId) {
  const key = tileMergeOf(tabId);
  return key ? TILE_MERGES[key].title : (TILE_TITLES[tabId] || '');
}
// Назва самої частини: «Барахолка», а не «Оголошення»
function tilePartTitle(tabId) {
  const key = tileMergeOf(tabId), part = key && TILE_MERGES[key].parts.find(p => p[0] === tabId);
  return part ? part[2] : TILE_TITLES[tabId] || '';
}
// Частини, які зараз відкриваються (тимчасово неактивну, як карту, пропускаємо)
function tileMergeParts(key) {
  const m = TILE_MERGES[key];
  return m ? m.parts.filter(p => !INACTIVE_TILES.includes(p[0]) && tileSourceTab(p[0])) : [];
}
// Розділ щоразу відкривається з початку: перша частина, а всередині неї — перший вибір («Всі», «Пропозиції водіїв»),
// а не те, на чому людина зупинилась минулого разу (23.12.2026: «чтобы… всегда показывала первую ветку раздела»).
// Поки людина в розділі, її вибір лишається
const SEC_RESET = {
  'blablacar': () => { if (BB_NEW) bbKind = 'all'; else if (!document.getElementById('btn-show-drivers').classList.contains('active')) switchBlaBlaList('drivers', true); },
  'estate-tab': () => secFirstTag('estate-categories', filterEstate),
  'flea-market-tab': () => secFirstTag('flea-categories', filterFleaMarket),
  'city-guide-tab': () => { if (phonebookFilter !== 'all') pbSetFilter('all'); }
};
function secFirstTag(boxId, filter) {
  const t = document.querySelector('#' + boxId + ' .flea-category-tag');
  if (t && !t.classList.contains('active')) filter(t.innerText.trim(), t);
}
function secFresh(tabId) {
  const key = tileMergeOf(tabId);
  (key ? tileMergeParts(key).map(p => p[0]) : [tabId]).forEach(id => {
    if (SEC_RESET[id]) { try { SEC_RESET[id](); } catch (e) { logSectionError('розділ з початку', e); } }
  });
}
// Плитка відкриває першу частину
function openMergedTile(key, ev) {
  if (ev) ev.stopPropagation();
  const parts = tileMergeParts(key), p = parts[0];
  if (!p) return;
  statByTile = parts.length > 1;
  try { openTileSection(p[0], p[1]); } finally { statByTile = false; }
}
function secTabGo(key, tabId, ev) {
  // Перемикач перемальовується під час кліку, і натиснута кнопка зникає зі сторінки — загальний обробник кліків
  // вважав би це кліком повз розділ і закрив його. Тож далі клік не пускаємо, як і з плиток
  if (ev) ev.stopPropagation();
  const p = tileMergeParts(key).find(x => x[0] === tabId);
  if (p) openTileSection(p[0], p[1]);
}
function secTabRgb(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].join(',');
}
// Перемикач під «Назад» (21.12.2026: «сделай более заметными… не всегда можно заметить»): частини на всю ширину,
// у кожної — іконка її розділу над назвою, вибрана залита кольором розділу; на інших — число з їхнього значка
function renderSecTabs(tabId) {
  const root = document.documentElement, bar = document.getElementById('sec-tabs');
  const key = tileMergeOf(tabId), parts = key ? tileMergeParts(key) : [];
  if (!bar || parts.length < 2) {
    root.classList.remove('sec-tabs-on');
    if (bar && bar.innerHTML) bar.innerHTML = '';
    return;
  }
  bar.innerHTML = parts.map(p => {
    const on = p[0] === tabId, n = on ? 0 : tileNewTotal(p[0]);
    const src = tileSourceTab(p[0]), ico = src && src.querySelector('svg.tt-ico');
    const badge = src && src.querySelector(':scope > [class$="-live-badge"]');
    const nLabel = (badge && badge.title) || String(n);
    const rgb = NX ? NX_RGB[p[0]] : secTabRgb(p[3]);
    return `<button type="button" class="sec-tab${on ? ' on' : ''}" role="tab" aria-selected="${on}" style="--c:${NX ? `rgb(${rgb})` : p[3]};--rgb:${rgb}" onclick="secTabGo('${key}','${p[0]}',event)">`
      + `<span class="sec-tab-ico">${NX ? ogIcon(NX_ICO[p[0]]) : ico ? ico.outerHTML : ''}${n > 0 ? `<span class="sec-tab-n" role="img" aria-label="${escapeHTML(nLabel)}">${n}</span>` : ''}</span>`
      + `<span class="sec-tab-l">${escapeHTML(p[2])}</span></button>`;
  }).join('');
  root.classList.add('sec-tabs-on');
}
let trainsDelaysKnown = false;   // поки затримки не завантажились, «Мої електрички» в кабінеті не пишуть «без затримки»
let trainsTileList = null;       // рейси для плитки «Електрички» — ті самі, що в розкладі
let trainsTileTomorrow = null;   // рейси, що курсуватимуть завтра: «завтра перша о …» напередодні зміни розкладу — вже за новим
let trainsTileDelays = {};       // номер рейсу (лише цифри) → затримка в хвилинах
let svitloTileState = null;      // графік світла для плитки (null — вимкнено чи не завантажився)
let svitloKnown = false;         // чи відомо вже, є графік чи немає: доки вантажиться — «завантажується», а не «не публікується»
// «Графік світла» після ревізії 28.12.2026 — поки що лише в беті (?tiles=1). Відкрити для всіх: true, а старі гілки (і смугу) прибрати
const SV_NEW = document.documentElement.classList.contains('beta-mode');
// «Електрички» після ревізії 28.12.2026 — так само; нове — одним блоком перед loadTrainsData (tr…)
const TR_NEW = NX && document.documentElement.classList.contains('beta-mode');
// «Транспорт» (потяги й автобуси) після ревізії — так само; нове — одним блоком перед loadLongTrainsData (tp…, tb…)
const TP_NEW = NX && document.documentElement.classList.contains('beta-mode');
// «Попутники» після ревізії — так само; нове — одним блоком перед switchBlaBlaList (bb…), а крок форми в історії — після closeModalForm (fm…)
const BB_NEW = NX && document.documentElement.classList.contains('beta-mode');

function tileSourceTab(tabId) {
  return document.querySelector(`.tab-btn[onclick*="'${tabId}'"], .tab-alert[onclick*="'${tabId}'"]`);
}

function openTileSection(tabId, group, ev) {
  if (ev) ev.stopPropagation(); // інакше загальний обробник кліків одразу закрив би шторку: клік поза групою
  if (INACTIVE_TILES.includes(tabId)) return; // плитка тимчасово неактивна
  const tab = tileSourceTab(tabId);
  if (!tab) return;
  if (!document.documentElement.classList.contains('section-open')) secFresh(tabId);
  if (!tab.classList.contains('active')) switchAppTab(tabId, tab, group);
  const title = document.getElementById('section-bar-title');
  if (title) title.textContent = tileTitleFor(tabId);
  if (NX) nxFrame(tabId);
  renderSecTabs(tabId);
  const root = document.documentElement;
  if (!root.classList.contains('section-open')) {
    root.classList.add('section-open');
    // Окремий крок в історії: системна кнопка «Назад» (і в застосунку з Google Play) закриє розділ, а не сайт
    try { history.pushState({ tileSection: tabId }, ''); } catch (e) {}
  }
  const drawer = document.querySelector('.alert-drawer.open, .main-list-widget.open, .shopping-drawer.open');
  if (drawer) drawer.scrollTop = 0;
}

function closeTileSection(fromHistory) {
  const root = document.documentElement;
  if (!root.classList.contains('section-open')) return;
  // Кнопка «Назад» на екрані — це крок назад в історії; закриє вже обробник popstate
  if (!fromHistory && history.state && history.state.tileSection) { history.back(); return; }
  root.classList.remove('section-open', 'cabinet-open', 'alarm-sec', 'pr-open', 'sec-tabs-on');
  statFirstDone(); siteTitle('');
  cabAfter = '';
  document.querySelectorAll('.main-list-widget, .shopping-drawer, .alert-drawer').forEach(d => d.classList.remove('open'));
  document.querySelectorAll('.tab-btn, .tab-alert').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
}
window.addEventListener('popstate', (e) => {
  // У кабінеті «Назад» повертає з підекрана («Сповіщення», «Мої оголошення») на головний екран кабінету
  if (alarmTorchIsOpen()) { alarmTorchClose(true); return; } // «Назад», коли світить ліхтарик, — вимикає його
  if (photoPop) { photoPop = false; return; } // фото вже закрили — лише знявся його крок
  if (document.getElementById('image-modal').classList.contains('active')) { closeImageModal(null, true); return; } // «Назад» над фото на весь екран — закрити лише фото
  const st = e.state || {};
  if (SV_NEW && svitloOwnsPop(st)) return; // вікно «Графік світла»: закрити лише його, а сайт чи кабінет під ним лишається
  if (BB_NEW && fmOwnsPop(st)) return; // форма: закрити лише її, а розділ чи кабінет під нею лишається
  if (typeof ogOwnsPop === 'function' && ogOwnsPop(st)) return; // вікно вакансії чи товару (js/ogoloshennya.js)
  if (typeof prOwnsPop === 'function' && prOwnsPop(st)) return; // «Проблеми міста»: крок назад усередині розділу (js/problems.js)
  const root = document.documentElement;
  // Кабінет відкрили з розділу (щоб увійти й подати оголошення) — «Назад» повертає в той самий розділ
  if (root.classList.contains('cabinet-open') && st.tileSection && st.tileSection !== 'cabinet') {
    root.classList.remove('cabinet-open'); cabAfter = '';
    const t = document.getElementById('section-bar-title'); if (t) t.textContent = tileTitleFor(st.tileSection); // кабінет ставив свій заголовок
    siteTitleBack();
    // Рамка — кольору тієї вкладки, з якої пішли, а не першої в розділі
    const key = tileMergeOf(st.tileSection), on = key && tileMergeParts(key).find(p => { const b = tileSourceTab(p[0]); return b && b.classList.contains('active'); });
    if (NX) nxFrame(on ? on[0] : st.tileSection);
    return;
  }
  if (root.classList.contains('cabinet-open') && st.tileSection === 'cabinet') { cabShowView(st.sub || 'home', true); return; }
  // Розділ відкрили з кабінету (напр. «Відкрити довідник» з «Обраного») — «Назад» повертає в кабінет, на той самий екран
  if (st.tileSection === 'cabinet' && root.classList.contains('section-open')) {
    closeTileSection(true); root.classList.add('section-open', 'cabinet-open'); siteTitleBack(); cabShowView(st.sub || 'home', true); return;
  }
  closeTileSection(true);
});

function tileAction(action, ev) {
  if (ev) ev.stopPropagation();
  if (action === 'svitlo') svitloTap();
  else if (action === 'admins') openModalForm('custom-feedback-form', 'feedback-modal');
  else if (action === 'donate') openModalForm(null, 'donate-modal');
}

// Плитки «Світло» й «Електрички» — «табло»: великі світні цифри (час), над ними — до чого цей час
// (cap: a — головне, обрізається трикрапкою; b — хвіст, що лишається завжди), під ними — подробиці (foot).
// word — замість часу слово («Світло є»): дрібніший шрифт. ql — підпис біля цифр («черга 1.1»). side — праворуч на широкому екрані.
function tileBoardCap(a, cls, b) {
  return `<span class="th-bd-a${cls ? ' ' + cls : ''}">${a}</span>${b ? `<span class="th-bd-b">${b}</span>` : ''}`;
}
function tileBoardSet(key, b) {
  const put = (id, html) => { const el = document.getElementById(id); if (el && el.dataset.v !== html) { el.dataset.v = html; el.innerHTML = html; } };
  put(`th-${key}-cap`, b.cap); put(`th-${key}-num`, b.num); put(`th-${key}-foot`, b.foot); put(`th-${key}-ql`, b.ql || ''); put(`th-${key}-side`, b.side || '');
  const num = document.getElementById(`th-${key}-num`);
  if (num) num.classList.toggle('th-bd-word', !!b.word);
}

// Плитка «Світло»: над цифрами — стан своєї черги (червоне — світла немає, зелене — є), цифри — коли зміниться,
// поруч — «черга 1.1», під ними — скільки лишилось. Без обраної черги — скільки черг із відключеннями й «оберіть свою чергу».
// Графік змінили (чи вийшов новий), а людина його ще не відкривала: жовта рамка, а рядок під цифрами починається
// з «оновлено» (значок-«пігулка» на вузькій плитці з'їв би весь цей рядок)
function renderSvitloTile(state) {
  svitloTileState = state || null; svitloKnown = true;
  cabMineRefresh(); // відкритий кабінет: «Мій день» — за тим самим станом
  const tile = document.getElementById('th-svitlo');
  if (!tile) return;
  const unseen = state ? svitloUnseen(state, getSvitloSeen()) : null, em = state ? svitloEmergencyNow() : null;
  tile.classList.toggle('th-svitlo-new', !!unseen && !em);
  tile.classList.toggle('th-svitlo-em', !!em);
  tileBoardSet('svitlo', em ? svitloEmergencyBoard(em) : svitloBoard(state, unseen));
}
// Екстрені відключення: замість години — «Не діє» (на плитці вже написано «Графік світла»), під ним — у кого й відколи
function svitloEmergencyBoard(em) {
  const q = escapeHTML(getSvitloChoice().split('|')[1] || '');
  return { cap: tileBoardCap('екстрені<span class="th-bd-x"> відключення</span>', 'th-bd-off'), num: 'Не діє', word: true, ql: q ? `черга<b>${q}</b>` : '',
    foot: `<span${em.who.length + em.since.length > 22 ? ' class="th-em-who"' : ''}>${em.who} ·</span> ${em.since}`,
    side: `<span class="th-side-h">${q ? `Черга ${q} ·` : 'Черги'} сьогодні</span><span class="th-side-f">Попередньо створені графіки відключень не діють</span>` };
}
function svitloBoard(state, unseen) {
  const cap = tileBoardCap;
  if (!state) return { cap: cap('світло'), num: '--:--', foot: !SV_NEW ? 'графік відключень' : svitloKnown ? 'зараз не публікується' : 'завантажується…' };
  // Живий стан — за сьогоднішнім графіком, навіть коли вже вийшов завтрашній
  const live = svitloTodayData() || state, nextDay = svitloNextData();
  const off = svitloDayOffset(live.updated), now = (off == null || off === 0) ? svitloNowMin() : null;
  const ddmm = svitloDdMm(live.updated);
  // «оновлено · …» на початку рядка під цифрами, поки людина не відкрила змінений (чи новий) графік.
  // Не влазить рядок («оновлено · через 2 год 17 хв» на 360 px) — ховається «оновлено ·», а не час (див. .th-bd-ftm у стилях)
  const upd = (txt) => unseen ? `<span class="th-bd-ftm">${txt}</span><span class="th-bd-updw"><b class="th-bd-upd">оновлено</b>&nbsp;·&nbsp;</span>` : txt;
  const exText = (e, w) => `${w}${e.word || (e.a >= 1440 ? ' завтра' : '')} ${svitloExtraTime(e, '–\u2060')}`;
  const exSide = (ex) => ex.length ? `<b class="th-bd-ex">${ex.map((e, i) => exText(e, i ? '' : e.longer ? 'Відключення подовжено' : 'Додаткове відключення').trim()).join(', ')}</b>` : '';
  // Графіка на сьогодні немає, а додаткове є: у своїй черзі чи, коли її не обрано, — у яких
  const blind = svitloExtraBlind(getSvitloChoice()), be = blind[0];
  const blindFoot = be ? `<b class="th-bd-ex">додатково ${be.open || be.longer || be.since ? svitloExtraTime(be, '') : svitloNowMin() < be.a ? `о ${svitloClock(be.a)}` : `до ${svitloClock(be.b)}`}</b>` : '';
  if (off != null && off < 0) { // графік на минулий день: нового ще не опублікували
    return { cap: cap(`графік на ${ddmm}`, 'th-bd-amb'), num: '--:--', foot: blindFoot || (getSvitloChoice() ? '' : svitloExtraNames(live, off)) || upd('новий ще не вийшов'),
      side: `<span class="th-side-h">Графік на ${ddmm}</span><span class="th-side-f">${exSide(blind) || (SV_NEW ? '' : '⏳ ') + 'Новий графік ще не опублікували'}</span>` };
  }
  // Завтрашній графік — одним рядком, з дієсловом: «Завтра з 08:00» люди не розуміли («з 08:00 — що?»)
  const nst = nextDay ? svitloNextState(nextDay) : null;
  // (своєї черги в завтрашньому ще немає — ДТЕК викладає пізніше — мовчимо)
  const tmr = !nextDay || (SV_NEW && !nst && getSvitloChoice()) ? '' : nst && nst.kind === 'ahead' ? `Завтра вимкнуть о ${svitloClock(nst.first)}` : svitloNextText(nst);
  const tmrL = tmr ? tmr.charAt(0).toLowerCase() + tmr.slice(1) : '';
  const my = svitloMyQueue(live);
  if (my) {
    const nq = nextDay ? svitloMyQueue(nextDay) : null, ns = nq ? nq.slots : null, plan = svitloQueueState(my.slots, off);
    // Додаткові відключення (ex): години й «через …» — уже з ними, а шкала праворуч — за графіком
    const ex = svitloExtraOn(my.id, my.slots, off, ns).filter(e => !e.over), qs = ex.length ? svitloQueueState(svitloWithExtra(my.id, my.slots, off, ns), off) : plan;
    const q = escapeHTML(my.queue), ql = `черга<b>${q}</b>`, exF = exSide(blind.length ? blind : ex);
    const day = off > 0 ? (off === 1 ? 'завтра' : `на ${ddmm}`) : 'сьогодні';
    // Відключення через північ — одне: коли завтрашній графік уже є, о 23:10 «увімкнуть» не «о 24:00», а завтра о 06:00.
    // over — до котрої години завтра воно триває (0 — не переходить), tmr2 — наступне після нього
    const last = qs.merged[qs.merged.length - 1], over = SV_NEW && off === 0 && last && last[1] === 1440 && nst && nst.merged.length && nst.merged[0][0] === 0 ? nst.merged[0][1] : 0;
    const tmr2 = !over ? tmr : nst.merged[1] ? `Завтра вимкнуть о ${svitloClock(nst.merged[1][0])}` : '';
    // Праворуч (широкий екран): шкала доби своєї черги й наступні відключення
    // «21:00–24:00» не рветься між рядками (знак-«склейка» U+2060 після тире)
    const later = qs.merged.filter(r => qs.now == null || r[0] > qs.now).slice(0, 3).map(r => `${svitloClock(r[0])}–\u2060${svitloClock(over && r[1] === 1440 ? over : r[1])}`);
    // Сьогодні відключень уже не буде, а завтра є: великими цифрами — завтрашнє (як і вдень — коли вимкнуть),
    // а не «світло є до 24:00»; праворуч тоді — про сьогодні
    const tmrFirst = off === 0 && (qs.kind === 'done' || qs.kind === 'clear') && nst && nst.kind === 'ahead';
    const restF = qs.kind === 'clear' ? 'Відключень немає' : qs.kind === 'off' ? 'Далі без відключень' : 'Відключень більше немає';
    const sideF = qs.kind === 'unknown' ? 'Час відключень — у вікні графіка'
      : later.length ? (qs.kind === 'ahead' ? 'Відключення: ' : 'Далі відключення: ') + later.join(', ')
      : tmrFirst ? restF : tmr2 || restF;
    const side = `<span class="th-side-h">Черга ${q} · ${day}</span>${qs.kind === 'unknown' ? '' : svitloMiniBar(plan.merged, now)}<span class="th-side-f">${exF || escapeHTML(sideF)}</span>`;
    // Кінця ЦЕК не назвав і з графіка не видно (цифри — за графіком) чи додаткове вже завтрашнє — рядком під цифрами
    const exFoot = ex.filter(e => e.b == null || (e.a >= 1440 && !nextDay)).map(e => `<b class="th-bd-ex">додатково ${e.a >= 1440 ? 'завтра' : svitloExtraTime(e, '')}</b>`)[0];
    const foot = (txt) => blindFoot || exFoot || upd(txt);
    // Над цифрами — що станеться о цій порі («світло вимкнуть о» / «увімкнуть о»; колір — чи є світло зараз),
    // під ними — через скільки: «світло є до 21:00 · ще 5 хв» на телефоні питали, що це за час
    switch (qs.kind) {
      case 'off': if (over && qs.until === 1440) return { cap: cap('завтра увімкнуть о', 'th-bd-off'), num: svitloClock(over), ql, foot: upd(`через ${svitloDur(qs.left + over)}`), side };
        return { cap: cap('світло увімкнуть о', 'th-bd-off'), num: svitloClock(qs.until), ql, foot: upd(`через ${svitloDur(qs.left)}`), side };
      case 'on': return { cap: ex.some(e => e.a === qs.next) ? cap('додатково<span class="th-bd-w"> вимкнуть</span> о', 'th-bd-ex') : cap('світло вимкнуть о', 'th-bd-on'), num: svitloClock(qs.next), ql, foot: foot(`через ${svitloDur(qs.left)}`), side };
      case 'ahead': return { cap: cap(`${off === 1 ? 'завтра' : ddmm} вимкнуть о`, 'th-bd-amb'), num: svitloClock(qs.first), ql, foot: foot('перше відключення'), side };
      case 'unknown': return { cap: cap('є відключення', 'th-bd-amb'), num: '--:--', ql, foot: upd('час — у вікні графіка'), side };
      default: // done, clear: до кінця доби світло має бути
        if (off > 0) return { cap: cap(`${day} · черга ${q}`, 'th-bd-on'), num: 'Світло є', word: true, foot: foot('без відключень'), side };
        if (tmrFirst) return { cap: cap('завтра вимкнуть о', 'th-bd-on'), num: svitloClock(nst.first), ql, foot: upd('до того світло є'), side };
        return { cap: cap('світло є до', 'th-bd-on'), num: '24:00', ql, foot: foot(escapeHTML(tmrL || (qs.kind === 'done' ? 'більше не вимкнуть' : 'без відключень'))), side };
    }
  }
  // Черга не обрана: скільки черг із відключеннями; праворуч (широкий екран) — шкала доби кожної (зелене — є світло)
  const queues = (live.providers || []).flatMap(p => (Array.isArray(p.queues) ? p.queues : []).filter(q => q && q.queue != null).map(q => ({ p, q, slots: (Array.isArray(q.slots) ? q.slots : []).filter(Boolean) })));
  const rows = queues.slice(0, 4).map(x => {
    const s = svitloQueueState(x.slots, off);
    return `<span class="th-qc"><b style="color:${svitloColor(x.p)}">${escapeHTML(String(x.q.queue))}</b>${s.kind === 'unknown' ? '<span class="th-q-na">час — у вікні</span>' : svitloMiniBar(s.merged, now)}</span>`;
  });
  const head = `<span class="th-side-h">Черги ${off === 1 ? 'на завтра' : off > 1 ? 'на ' + ddmm : 'сьогодні'}</span>`;
  const pick = svitloExtraNames(live, off) || (unseen ? '<b class="th-bd-upd">графік оновлено</b>' : typeof kbAllQ === 'function' && kbAllQ() ? 'графік усіх черг ›' : 'оберіть свою чергу ›');
  if (live.noOutages) return { cap: cap('відключень немає', 'th-bd-on'), num: ddmm || '--', foot: pick, side: head + '<span class="th-side-f">Усі черги без відключень</span>' };
  const n = queues.filter(x => x.slots.length).length;
  return { cap: cap(`відключення ${ddmm}`, 'th-bd-amb'), num: `${n} <small>${pluralUk(n, 'черга', 'черги', 'черг')}</small>`, foot: pick,
    side: head + `<span class="th-bd-qs">${rows.join('')}</span>` };
}

// Значки на плитках — однакові: «пігулка» в кольорі плитки з числом або коротким словом, без миготіння.
// Дані — з бейджів старих вкладок (їх і далі оновлюють ті самі функції), а вигляд свій:
// на малій плитці лише загальне число (з типами значок налазив би на іконку), на широкій — ще й іконки типів
function tileBadge(inner, label, cls) {
  return `<span class="th-pill${cls ? ' ' + cls : ''}" role="img" aria-label="${escapeHTML(label)}" title="${escapeHTML(label)}">${inner}</span>`;
}
function tileBadgesHtml(tabId, tile) {
  if (MAINTENANCE_TABS[tabId]) return tileBadge('🛠', 'Розділ на технічному обслуговуванні', 'th-pill-maint');
  // «Вакансії» (03.12.2026): у куті — лише «+N» нових з минулого заходу; скільки всього — дрібно під назвою
  if (tabId === 'jobs-tab') {
    const n = jobsTileState.fresh;
    return n > 0 ? tileBadge(`+${n}`, `Нових вакансій: ${n}`) : '';
  }
  const tab = tileSourceTab(tabId);
  if (!tab) return '';
  const wide = !!tile && tile.matches('.th-w2, .th-w3, .th-w4, .th-board');
  let html = '';
  tab.querySelectorAll(':scope > [class$="-live-badge"], :scope > .map-new-badge').forEach(b => {
    if (tabId === 'trains' && b.classList.contains('delays-live-badge')) return; // затримки — рядком на самій плитці
    if (b.classList.contains('map-new-badge')) { html += tileBadge('NEW', 'Новий розділ', 'th-pill-word'); return; }
    // Половинки бейджа: іконка типу й число («ЗБІР» без числа — один збір)
    const segs = Array.from(b.querySelectorAll('.tab-seg')).map(seg => {
      const m = seg.textContent.match(/\d+/), ico = seg.querySelector('svg');
      return { ico: ico ? ico.outerHTML : '', n: m ? +m[0] : 1 };
    });
    const total = segs.reduce((sum, x) => sum + x.n, 0);
    if (!total) return;
    const label = b.title || String(total);
    if (tabId === 'trains') html += tileBadge(`${total}<span class="th-pill-more"> ${pluralUk(total, 'зміна', 'зміни', 'змін')}</span>`, label, 'th-pill-word');
    else if (tabId === 'alert-volunteers') html += tileBadge(`${total} ${pluralUk(total, 'збір', 'збори', 'зборів')}`, label, 'th-pill-word');
    // Плитка новин на телефоні — пів ряду: значок у куті, і там замість іконок типів саме число (css/komunalni.css, .th-pill-sum)
    else if (wide) html += tileBadge(segs.map(x => `<span class="th-pill-seg">${x.ico}${x.n}</span>`).join('<span class="th-pill-div"></span>')
      + (tile.dataset.merge === 'news' ? `<span class="th-pill-sum">${total}</span>` : ''), label);
    else html += tileBadge(String(total), label);
  });
  if (tabId === 'alert-phoenix') {
    const m = ((document.getElementById('phoenix-tab-count') || {}).textContent || '').match(/\d+/);
    if (m) html += tileBadge(m[0], `Зниклих безвісти та полонених: ${m[0]}`);
  }
  return html;
}
// Скільки нового в розділі — те саме число, що на його значку (для об'єднаних плиток і перемикача частин)
function tileNewTotal(tabId) {
  if (MAINTENANCE_TABS[tabId]) return 0;
  if (tabId === 'jobs-tab') return jobsTileState.fresh > 0 ? jobsTileState.fresh : 0;
  const tab = tileSourceTab(tabId);
  if (!tab) return 0;
  let total = 0;
  tab.querySelectorAll(':scope > [class$="-live-badge"] .tab-seg').forEach(seg => {
    const m = seg.textContent.match(/\d+/);
    total += m ? +m[0] : 1;
  });
  return total;
}
// Значок об'єднаної плитки: нове лише в одній частині — її значок як є (з іконками типів), у кількох — одне спільне число
function tileMergeBadgesHtml(key, tile) {
  const parts = TILE_MERGES[key].parts;
  if (parts.every(p => MAINTENANCE_TABS[p[0]])) return tileBadge('🛠', 'Розділ на технічному обслуговуванні', 'th-pill-maint');
  if (TP_NEW && key === 'transport' && tpBadge) return tpBadge; // скільки поїздів запізнюється чи скасовано
  const fresh = parts.map(p => ({ p, n: tileNewTotal(p[0]) })).filter(x => x.n > 0);
  if (!fresh.length) return '';
  if (fresh.length === 1) return tileBadgesHtml(fresh[0].p[0], tile);
  const total = fresh.reduce((sum, x) => sum + x.n, 0);
  return tileBadge((key === 'work' ? '+' : '') + total, 'Нове: ' + fresh.map(x => `${x.p[2]} — ${x.n}`).join(', '));
}

function syncTileHome() {
  const jobsWide = document.getElementById('th-jobs-count-w'); // плитка «Вакансії»: скільки всього — під назвою
  if (jobsWide) {
    const total = jobsTileState.total;
    const text = total ? `${total} ${pluralUk(total, 'вакансія', 'вакансії', 'вакансій')}` : 'Робота в громаді';
    if (jobsWide.textContent !== text) jobsWide.textContent = text;
  }
  document.querySelectorAll('#tile-home .th-tile[data-tab]').forEach(tile => {
    const box = tile.querySelector('.th-badges');
    if (!box) return;
    const html = tile.dataset.merge ? tileMergeBadgesHtml(tile.dataset.merge, tile) : tileBadgesHtml(tile.dataset.tab, tile);
    if (box.dataset.v !== html) { box.dataset.v = html; box.innerHTML = html; if (TR_NEW && tile.dataset.tab === 'trains') tile.classList.toggle('tr-pill', !!html); }
  });
  // Шторку закрили не з плитки (напр. повторним викликом) — прибираємо й екран розділу
  if (document.documentElement.classList.contains('section-open') && !document.documentElement.classList.contains('cabinet-open') && !document.querySelector('.alert-drawer.open, .main-list-widget.open, .shopping-drawer.open')) {
    closeTileSection(true);
  }
}

// Плитка «Електрички» (табло): найближчі відправлення з Вільногірська
// Службова частина назви станції: «П'ятихатки-Пас.», «П'ятихатки-Стик.», «Дніпро-Головний», «Кам'янське-Пасажирська».
// Назви, де після дефіса — інше місто («Запоріжжя-Кам’янське»), лишаються як є
const TRAIN_STATION_SUFFIX = /\s*-\s*(?:пас(?:ажирськ\S*)?|гол(?:овн\S*)?|стик(?:ов\S*)?|сорт(?:увальн\S*)?|вузл(?:ов\S*)?|товарн\S*)\.?$/i;
function trainsTileUpcoming() {
  if (TR_NEW) return trUpcoming();
  const rows = trainsTileRows();
  if (!rows) return null;
  const n = getKyivNow(), nowMin = n.getHours() * 60 + n.getMinutes();
  // Перша завтрашня — із завтрашнього розкладу (25.12 увечері — вже з нового, що діє з 26.12)
  const tmr = Array.isArray(trainsTileTomorrow) ? trainsTileRows(trainsTileTomorrow) : rows;
  return { next: rows.filter(r => r.t + r.delay >= nowMin), first: rows[0] || null, tomorrow: tmr[0] || null, nowMin: nowMin };
}
// Рейси на сьогодні (за часом): час, куди, номер (лише цифри), затримка — для плитки й «Моїх електричок» у кабінеті.
// list — інший перелік (завтрашній): тоді без сьогоднішніх затримок
function trainsTileRows(list) {
  if (TR_NEW) return trTileRows(list ? 1 : 0);
  const src = list || trainsTileList;
  if (!Array.isArray(src)) return null;
  const rows = [];
  src.forEach(x => {
    const m = String((x && x.time) || '').match(/^\s*(\d{1,2}):(\d{2})/);
    if (!m) return;
    // Напрямок — кінцева станція: сервер пише маршрут як «перша → остання» («Дніпро-Головний → П'ятихатки-Пас.»);
    // як стрілки немає — остання зупинка з розкладу. На плитці лише місто, без «-Пас.», «-Стик.», «-Головний»
    const route = String(x.route || '').trim(), parts = route.split(/\s+-\s+|\s*(?:→|->|—|–)\s*/).filter(Boolean);
    const stops = Array.isArray(x.fullSchedule) ? x.fullSchedule : [], last = stops[stops.length - 1];
    const end = parts.length > 1 ? parts[parts.length - 1] : (Array.isArray(last) && last[0] ? String(last[0]).trim() : '');
    const num = String(x.number || '').replace(/new/ig, '').replace(/\D/g, '');
    rows.push({ t: +m[1] * 60 + +m[2], time: `${m[1].padStart(2, '0')}:${m[2]}`, to: end ? (end.replace(TRAIN_STATION_SUFFIX, '').trim() || end) : route, num: num, delay: list ? 0 : (trainsTileDelays[num] || 0) });
  });
  return rows.sort((a, b) => a.t - b.t);
}
// «до Дніпра», «до П’ятихаток» — над часом на плитці: просто «Дніпро» над «05:38» на телефоні не розуміли.
// Родовий — для кінцевих станцій цієї лінії; незнайома назва — «→ Назва»
const TRAIN_TO_GEN = { 'Дніпро': 'Дніпра', 'П’ятихатки': 'П’ятихаток', 'Кам’янське': 'Кам’янського', 'Верхівцеве': 'Верхівцевого',
  'Запоріжжя': 'Запоріжжя', 'Кривий Ріг': 'Кривого Рогу', 'Жовті Води': 'Жовтих Вод' };
// Станції, до яких електричку скорочують («лише до ст. …»)
const TR_TO_GEN = { 'Горяїнове': 'Горяїнового', 'Сухачівка': 'Сухачівки', 'Запоріжжя-Кам’янське': 'Кам’янського', 'Верхньодніпровськ': 'Верхньодніпровська',
  'Воскобійня': 'Воскобійні', 'Діївка': 'Діївки', 'Ерастівка': 'Ерастівки', 'Вільногірськ': 'Вільногірська' };
function trainsToText(to) {
  const name = String(to || '').trim().replace(/['ʼ`]/g, '’');
  const gen = TRAIN_TO_GEN[name] || (TR_NEW && TR_TO_GEN[name]);
  return gen ? 'до ' + gen : '→ ' + name;
}
function renderTrainsTile() {
  cabMineRefresh(); // відкритий кабінет: «Мої електрички» й «Мій день» (розклад, затримки, відлік хвилин)
  if (document.getElementById('th-trains-num')) tileBoardSet('trains', trainsBoard(trainsTileUpcoming()));
}
// Табло «Електрички»: над цифрами — куди їде найближча (і значок «N змін», якщо розклад змінювали), цифри — час
// за розкладом, під ними — через скільки (або запізнення й коли прибуде) і наступний рейс. Праворуч (широкий екран) — ще 2 рейси
function trainsBoard(u) {
  const cap = tileBoardCap;
  if (!u || !u.first) return { cap: cap('електрички'), num: '--:--', foot: TR_NEW && !trData ? (trTries ? 'немає зв’язку' : 'завантажується…') : 'Дніпро ↔ П’ятихатки' };
  // Запізнення: до години — «+15 хв», довше — «+1:39» (а не «+99 хв»); повністю («1 год 39 хв») — у підказці
  const late = (min) => min < 60 ? `+${min} хв` : `+${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
  const clock = (min) => svitloClock(((min % 1440) + 1440) % 1440); // запізнення через північ — 00:20, а не 24:20
  const row = (r) => {
    const left = r.t + r.delay - u.nowMin;
    const tail = r.delay ? `<span class="th-tr-del" title="Запізнення ${svitloDur(r.delay)}">${late(r.delay)}</span>`
      : left <= 0 ? '<span class="th-tr-in th-tr-now">зараз</span>'
      : left < 60 ? `<span class="th-tr-in">${left} хв</span>` : '';
    return `<span class="th-tr"><b>${r.time}</b><span class="th-tr-to">→ ${escapeHTML(r.to)}</span>${tail}</span>`;
  };
  if (!u.next.length) {
    const f = u.tomorrow;
    if (!f) return { cap: cap('електрички'), num: '--:--', foot: 'сьогодні більше немає',
      side: '<span class="th-side-h">З Вільногірська</span><span class="th-tr-none">Сьогодні електричок більше немає</span>' };
    const pill = TR_NEW && trData.trains.some(x => x && trFresh(x).length); // поруч із напрямком стоїть «7 змін» — «завтра» туди вже не вміщається: пишемо під часом
    return { cap: cap(escapeHTML(trainsToText(f.to)), '', pill ? '' : '&nbsp;· завтра'), num: f.time, foot: pill ? 'завтра перша' : 'сьогодні більше немає',
      side: `<span class="th-side-h">З Вільногірська</span><span class="th-tr-none">Сьогодні електричок більше немає · завтра перша о ${f.time}</span>` };
  }
  const t0 = u.next[0], t1 = u.next[1], left = t0.t + t0.delay - u.nowMin, to = escapeHTML(trainsToText(t0.to));
  const more = u.next.slice(1, 3);
  const side = more.length ? `<span class="th-side-h">Далі з Вільногірська</span>${more.map(row).join('')}`
    : '<span class="th-side-h">З Вільногірська</span><span class="th-tr-none">Сьогодні це остання електричка</span>';
  if (t0.delay) return { cap: cap(to), num: t0.time, foot: `<span class="th-bd-del">${late(t0.delay)}</span> · <span class="th-bd-x">прибуде </span>о ${clock(t0.at != null ? t0.at : t0.t + t0.delay)}`, side };
  if (left <= 0) return { cap: cap(to), num: t0.time, foot: 'відправляється зараз', side };
  if (left >= 100) return { cap: cap(to), num: t0.time, foot: `через ${svitloDur(left)}`, side };
  const next = t1 ? `<span class="th-bd-next"> · далі ${t1.time}</span>` : '<span class="th-bd-next"> · остання</span>';
  return { cap: cap(to), num: t0.time, foot: `через ${left} хв${next}`, side };
}

function initTileHome() {
  if (!document.getElementById('tile-home')) return;
  let timer = null;
  const kick = () => { if (!timer) timer = setTimeout(() => { timer = null; syncTileHome(); }, 60); };
  if (window.MutationObserver) {
    ['alert-tabs', 'schedule-tabs', 'market-tabs'].forEach(id => {
      const el = document.getElementById(id);
      if (el) new MutationObserver(kick).observe(el, { childList: true, subtree: true, characterData: true });
    });
    ['alert-drawer', 'main-list-widget', 'market-drawer'].forEach(id => {
      const el = document.getElementById(id);
      if (el) new MutationObserver(kick).observe(el, { attributes: true, attributeFilter: ['class'] });
    });
  }
  syncTileHome();
  initCabinet();
}

// === МІЙ КАБІНЕТ — для всіх: вхід, «Мої оголошення», «Мій день», «Сповіщення», «Обране», «Мої дані» ===
// Вхід через Firebase Authentication (той самий проєкт, що й сповіщення): Google або e-mail з паролем.
// Сповіщення й особисте працюють і без входу.
const FIREBASE_AUTH_SDK = 'https://www.gstatic.com/firebasejs/10.8.1/firebase-auth-compat.js';
let cabAuth = null, cabUser = null, cabKnown = false;
let cabState = 'idle'; // idle | loading | ready | error
let cabMode = 'in';     // in — вхід, up — реєстрація
let cabEmailOpen = false; // форма входу через e-mail розгорнута (за замовчуванням — лише кнопка, щоб «Мій день» було видно одразу)
let cabConfirmDelete = false;
let cabAfter = ''; // що відкрити одразу після входу (форму оголошення: 'flea', 'estate' чи 'lost')
const CAB_G_LOGO = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 38.2 44 33 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
const CAB_USER_ICO = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>';

function ensureAuth() {
  if (cabState === 'loading' || cabState === 'ready') return;
  if (!window.firebase || typeof firebase.initializeApp !== 'function') { cabState = 'error'; renderAccount(); return; }
  cabState = 'loading'; renderAccount();
  const start = () => {
    try {
      if (!firebase.apps || !firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
      cabAuth = firebase.auth();
      cabAuth.languageCode = 'uk'; // листи (підтвердження, відновлення пароля) і вікно Google — українською
      cabState = 'ready';
      cabAuth.onAuthStateChanged(u => { const first = !cabKnown; cabUser = u; cabKnown = true; cabConfirmDelete = false; if (!u) { cabMode = 'in'; cabEmailOpen = false; } cabAuthMark(!!u); cabAds = cabAdsBlank(); if (BB_NEW) { if (!u) bbOwn.clear(); bbRender(); } cabSup = cabSupBlank(); cabResetBanned(u); if (typeof kvOwner === 'function') kvOwner(); if (KB) kbAuthDone(u, first); renderAccount(); if (u) { cabLoadAds(); cabHello(document.documentElement.classList.contains('cabinet-open')); cabSupAuto(); if (cabAfter && !KB) cabRunAfter(); } });
    } catch (e) { cabState = 'error'; logSectionError('кабінет', e); renderAccount(); }
  };
  if (typeof firebase.auth === 'function') { start(); return; }
  const s = document.createElement('script');
  s.src = FIREBASE_AUTH_SDK; s.async = true;
  s.onload = start;
  s.onerror = () => { cabState = 'error'; renderAccount(); };
  document.head.appendChild(s);
}

// Хтось входив на цьому пристрої — тоді бібліотеку входу підтягуємо одразу (аватар у шапці, токен у формах);
// іншим вона вантажиться, лише коли відкривають кабінет
function cabAuthMark(on) { try { if (on) localStorage.setItem('cab_auth', '1'); else localStorage.removeItem('cab_auth'); } catch (e) {} }
function cabAuthUsed() {
  try { return localStorage.getItem('cab_auth') === '1' || !!localStorage.getItem('cab_hello') || localStorage.getItem('tiles_mode') === '1'; } catch (e) { return false; }
}
// Посилання з Facebook чи Instagram відкривається в їхньому вбудованому браузері, а там Google не дозволяє входити (помилка
// disallowed_useragent) — кажемо про це одразу. '' — звичайний браузер або встановлений сайт
function cabInApp() {
  const ua = navigator.userAgent || '';
  return /Instagram/.test(ua) ? 'Instagram' : /FBAN|FBAV|FB_IAB/.test(ua) ? 'Facebook' : /musical_ly|BytedanceWebview|TikTok/i.test(ua) ? 'TikTok' : /; wv\)/.test(ua) || (/iP(hone|ad|od)/.test(ua) && !/Safari\//.test(ua) && !navigator.standalone) ? 'іншого застосунку' : ''; // iPhone: без «Safari» в назві — вікно всередині застосунку (з екрана «Додому» — standalone)
}
function cabName(u) { return (u && (u.displayName || (u.email || '').split('@')[0])) || 'Ви'; }
function cabAvatar(u, size) {
  if (u && u.photoURL && /^https:\/\//.test(u.photoURL)) return `<img class="cab-ava-img" src="${escapeHTML(u.photoURL)}" alt="" width="${size}" height="${size}" referrerpolicy="no-referrer">`;
  return `<span class="cab-ava-txt" style="width:${size}px;height:${size}px">${escapeHTML(cabName(u).trim().charAt(0).toUpperCase() || '?')}</span>`;
}

// Кнопка в шапці плиткової головної + вміст кабінету, якщо він відкритий
function renderAccount() {
  const btn = document.getElementById('th-account');
  if (btn) {
    // Кнопка в шапці — завжди «Мій кабінет» (люди не здогадувались, що за іменем ховається кабінет); другим рядком — ім'я або «Увійти»
    const first = cabUser ? cabName(cabUser).split(' ')[0] : '';
    const unread = cabUser ? cabSup.unread : 0; // нові відповіді техпідтримки — значок на кнопці
    const html = (cabUser ? cabAvatar(cabUser, 34) : `<span class="th-acc-ico">${CAB_USER_ICO}</span>`)
      + `<span class="th-acc-txt"><span class="th-acc-t">Мій кабінет</span><span class="th-acc-s">${cabUser ? escapeHTML(first) : 'Увійти'}</span></span>`
      + (unread ? `<span class="th-acc-badge" aria-hidden="true">${unread > 9 ? '9+' : unread}</span>` : '');
    if (btn.dataset.v !== html) { btn.dataset.v = html; btn.innerHTML = html; }
    btn.setAttribute('aria-label', (cabUser ? `Мій кабінет — ${first}` : 'Мій кабінет — увійти') + (unread ? `, нових відповідей техпідтримки: ${unread}` : ''));
  }
  if (document.documentElement.classList.contains('cabinet-open')) renderCabinet();
  // Вікно техпідтримки відкрите — вхід міг щойно змінитися («У кабінеті» стає доступним)
  const fm = document.getElementById('feedback-modal');
  if (fm && fm.classList.contains('active')) supportReplyRender(false);
}

function renderCabinet() {
  if (KB) { kbRender(); return; }
  const body = document.getElementById('cabinet-body');
  if (!body) return;
  // Головний екран кабінету: вгорі вхід чи профіль, далі плитки («Сповіщення», «Мої оголошення»), унизу вихід.
  // Підекран (#cab-sub) — уміст плитки, що її відкрили; «Назад» повертає на головний екран кабінету.
  if (!document.getElementById('cab-home')) body.innerHTML = '<div id="cab-home" class="cab-part"><div id="cab-top" class="cab-part"></div><div id="cab-day" class="cab-part"></div><div id="cab-tiles" class="th-grid cab-tiles"></div><div id="cab-bottom" class="cab-part"></div></div><div id="cab-sub" class="cab-part" hidden></div>';
  let top = '', bottom = '';
  if (cabState === 'error') {
    top = `<div class="cab-card cab-center"><b>Не вдалося завантажити вхід</b><p>Перевірте з'єднання з інтернетом і спробуйте ще раз.</p><button type="button" class="cab-btn" data-act="retry">Спробувати ще раз</button></div>`;
  } else if (cabState !== 'ready' || !cabKnown) {
    top = `<div class="cab-card cab-center"><p>Завантаження…</p></div>`;
  } else if (!cabUser) {
    const up = cabMode === 'up';
    top = `
      <div class="cab-hero"><span class="cab-hero-ico">${CAB_USER_ICO}</span><h2>Мій кабінет</h2>
        <p>Увійдіть, щоб подавати оголошення й керувати ними: бачити, що на модерації, і видаляти свої. Сповіщення, «Мій день» і «Обране» працюють і без входу.</p></div>
      ${cabAfter === 'problems' && typeof prLoginNoteHtml === 'function' ? prLoginNoteHtml() : ''}${cabAfter && CAB_AD_KINDS[cabAfter] ? `<div class="cab-note cab-after"><b>${CAB_AD_KINDS[cabAfter].ico} ${CAB_AD_KINDS[cabAfter].name}: подати оголошення можна лише з входом</b><span>Увійдіть через Google або e-mail — і форма оголошення відкриється сама.</span></div>` : ''}
      ${cabInApp() ? `<div class="cab-note"><b>Сайт відкрито всередині ${cabInApp()}</b><span>Вхід через Google тут не працює. Увійдіть через e‑mail або відкрийте vilnohirsk.online у Chrome чи Safari.</span></div>` : ''}
      <button type="button" class="cab-google" data-act="google">${CAB_G_LOGO}<span>Увійти через Google</span></button>
      ${!cabEmailOpen && !up ? `<button type="button" class="cab-btn cab-btn-ghost cab-wide" data-act="email-open">Увійти через e-mail</button>
      <p class="cab-fine">Входячи, ви погоджуєтеся з <a href="/privacy.html" target="_blank" rel="noopener">політикою конфіденційності</a>.</p>` : `
      <div class="cab-or"><span>або через e-mail</span></div>
      <div class="cab-tabs" role="tablist">
        <button type="button" role="tab" aria-selected="${!up}" class="${up ? '' : 'on'}" data-act="mode-in">Вхід</button>
        <button type="button" role="tab" aria-selected="${up}" class="${up ? 'on' : ''}" data-act="mode-up">Реєстрація</button>
      </div>
      <form class="cab-form" id="cab-form" novalidate>
        ${up ? `<label class="cab-field"><span>Ваше ім'я</span><input type="text" id="cab-name" autocomplete="name" maxlength="40" required placeholder="Як до вас звертатися"></label>` : ''}
        <label class="cab-field"><span>E-mail</span><input type="email" id="cab-email" autocomplete="email" inputmode="email" required placeholder="name@gmail.com"></label>
        <label class="cab-field"><span>Пароль</span><input type="password" id="cab-pass" autocomplete="${up ? 'new-password' : 'current-password'}" minlength="6" required placeholder="${up ? 'Щонайменше 6 символів' : 'Ваш пароль'}"></label>
        <button type="submit" class="cab-submit">${up ? 'Зареєструватися' : 'Увійти'}</button>
        ${up ? '' : '<button type="button" class="cab-link" data-act="forgot">Забули пароль?</button>'}
        <div class="cab-msg" id="cab-msg" role="status" aria-live="polite"></div>
      </form>
      <p class="cab-fine">Входячи, ви погоджуєтеся з <a href="/privacy.html" target="_blank" rel="noopener">політикою конфіденційності</a>.</p>`}`;
  } else {
    const u = cabUser;
    const isPassword = (u.providerData || []).some(p => p && p.providerId === 'password');
    const verify = isPassword && !u.emailVerified
      ? `<div class="cab-note"><b>Підтвердьте e-mail</b><span>Ми надіслали лист на ${escapeHTML(u.email || '')}. Відкрийте посилання з листа, потім натисніть «Я підтвердив».</span>
           <div class="cab-row"><button type="button" class="cab-btn cab-btn-sm" data-act="reload">Я підтвердив</button><button type="button" class="cab-btn cab-btn-sm cab-btn-ghost" data-act="resend">Надіслати ще раз</button></div></div>` : '';
    const del = cabConfirmDelete
      ? `<div class="cab-confirm"><b>Видалити акаунт?</b><span>Акаунт і вхід буде видалено назавжди.</span>
           <div class="cab-row"><button type="button" class="cab-btn cab-btn-sm cab-btn-danger" data-act="delete-yes">Так, видалити</button><button type="button" class="cab-btn cab-btn-sm cab-btn-ghost" data-act="delete-no">Скасувати</button></div></div>`
      : `<button type="button" class="cab-link cab-link-danger" data-act="delete">Видалити акаунт</button>`;
    top = `
      <div class="cab-profile">${cabAvatar(u, 52)}<div class="cab-profile-txt"><b>${escapeHTML(cabName(u))}</b><span>${escapeHTML(u.email || '')}</span></div></div>
      ${verify}${cabBanned ? CAB_BANNED_NOTE : ''}`;
    bottom = `
      <div class="cab-msg" id="cab-msg" role="status" aria-live="polite"></div>
      <button type="button" class="cab-btn cab-btn-ghost cab-wide" data-act="signout">Вийти</button>
      ${del}`;
  }
  // Плитки кабінету: «Сповіщення», «Обране», «Мої дані» (працюють і без входу) і, після входу, «Мої оголошення»
  const subOn = cabPushSubscribed(), perm = ('Notification' in window) ? Notification.permission : 'unsupported';
  const nOn = subOn ? getCurrentCategories().length : 0;
  const pushSt = subOn ? `Увімкнено · ${nOn} ${pluralUk(nOn, 'тема', 'теми', 'тем')}` : perm === 'denied' ? 'Заблоковано в браузері' : 'Вимкнено';
  const tiles = `<button type="button" class="th-tile ${cabUser ? 'th-w2' : 'th-w4'}${subOn ? ' th-on' : ''}" data-act="view-push" style="--c:#FFCC00;--rgb:255,204,0">${CAB_BELL_ICO}<span class="th-txt"><span class="th-l">Сповіщення</span><span class="th-d">${pushSt}</span></span></button>`
    + (cabUser ? `<button type="button" class="th-tile th-w2" data-act="view-ads" style="--c:#00FF9C;--rgb:0,255,156">${CAB_ADS_ICO}<span class="th-txt"><span class="th-l">Мої оголошення</span><span class="th-d">${cabAdsTileText()}</span></span></button>` : '')
    + (cabUser && typeof prCabTileHtml === 'function' ? prCabTileHtml() : '') // «Мої звернення» — «Проблеми міста»
    + cabMineTilesHtml()
    + `<button type="button" class="th-tile th-w4${cabUser && cabSup.unread ? ' th-on' : ''}" data-act="view-support" style="--c:#00E5FF;--rgb:0,229,255">${CAB_ICO_SUPPORT}<span class="th-txt"><span class="th-l">Техпідтримка</span><span class="th-d">${cabSupTileText()}</span></span></button>`;
  const t = document.getElementById('cab-top'), b = document.getElementById('cab-bottom'), tl = document.getElementById('cab-tiles'), dy = document.getElementById('cab-day');
  if (t.dataset.v !== top) { t.dataset.v = top; t.innerHTML = top; }
  const day = cabView === 'home' ? cabMyDayHtml() : (dy.dataset.v || '');
  if (dy.dataset.v !== day) { dy.dataset.v = day; dy.innerHTML = day; }
  if (tl.dataset.v !== tiles) { tl.dataset.v = tiles; tl.innerHTML = tiles; }
  if (b.dataset.v !== bottom) { b.dataset.v = bottom; b.innerHTML = bottom; }
  // Який екран показати
  const home = document.getElementById('cab-home'), sub = document.getElementById('cab-sub'), title = document.getElementById('section-bar-title');
  home.hidden = cabView !== 'home'; sub.hidden = cabView === 'home';
  // Кабінет перемальовується й закритим (довантажились «Мої оголошення») — тоді вгорі заголовок відкритого розділу, його не чіпаємо
  if (title && document.documentElement.classList.contains('cabinet-open')) { title.textContent = CAB_VIEW_TITLES[cabView] || 'Мій кабінет'; if (NX) nxFrame('cab-' + cabView); }
  // Інший підекран — починаємо з чистого (кожен малює свій вміст)
  if (sub.dataset.view !== cabView) { sub.dataset.view = cabView; sub.dataset.v = ''; sub.innerHTML = ''; }
  if (CAB_MINE_VIEWS.includes(cabView)) cabRenderMine(sub);
  else if (cabView === 'push') {
    if (!document.getElementById('cab-push')) { sub.innerHTML = '<div id="cab-push" class="cab-push"></div>'; sub.dataset.v = ''; }
    renderCabPush();
  } else if (cabView === 'ads') {
    const a = cabAdsHtml();
    if (sub.dataset.v !== a) { sub.dataset.v = a; sub.innerHTML = a; }
  } else if (cabView === 'support') {
    cabSupDraw(sub);
  } else if (sub.innerHTML) { sub.innerHTML = ''; sub.dataset.v = ''; }
  cabSupWatch(cabView === 'support');
}
const CAB_BELL_ICO = '<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/></svg>';
const CAB_ADS_ICO = '<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18 11v2h4v-2h-4zm-2 6.61c.96.71 2.21 1.65 3.2 2.39.4-.53.8-1.07 1.2-1.6-.99-.74-2.24-1.68-3.2-2.4-.4.54-.8 1.08-1.2 1.61zM20.4 5.6c-.4-.53-.8-1.07-1.2-1.6-.99.74-2.24 1.68-3.2 2.4.4.53.8 1.07 1.2 1.6.96-.72 2.21-1.65 3.2-2.4zM4 9c-1.1 0-2 .9-2 2v2c0 1.1.9 2 2 2h1v4h2v-4h1l5 3V6L8 9H4zm11.5 3c0-1.33-.58-2.53-1.5-3.35v6.69c.92-.81 1.5-2.01 1.5-3.34z"/></svg>';
let cabView = 'home'; // home — головний екран кабінету; push — сповіщення; ads — мої оголошення; support — техпідтримка;
                      // myhome, mytrains, fav, me — особисте («Мій дім», «Мої електрички», «Обране», «Мої дані»)
const CAB_VIEW_TITLES = { push: 'Сповіщення', ads: 'Мої оголошення', myhome: 'Мій дім', mytrains: 'Мої електрички', fav: 'Обране', me: 'Мої дані', support: 'Техпідтримка' };
const CAB_MINE_VIEWS = ['myhome', 'mytrains', 'fav', 'me'];
// === Техпідтримка в кабінеті: мої звернення й відповіді (адмін відповідає в Telegram-боті → тут) ===
const CAB_ICO_SUPPORT = '<svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor" aria-hidden="true"><path d="M21 12.22C21 6.73 16.74 3 12 3c-4.69 0-9 3.65-9 9.28-.6.34-1 .98-1 1.72v2c0 1.1.9 2 2 2h1v-6.1c0-3.87 3.13-7 7-7s7 3.13 7 7V19h-8v2h8c1.1 0 2-.9 2-2v-1.22c.59-.31 1-.92 1-1.64v-2.3c0-.7-.41-1.31-1-1.62z"/><circle cx="9" cy="13" r="1"/><circle cx="15" cy="13" r="1"/><path d="M18 11.03C17.52 8.18 15.04 6 12.05 6c-3.03 0-6.29 2.51-6.03 6.45 2.47-1.01 4.33-3.21 4.86-5.89 1.31 2.63 4 4.44 7.12 4.47z"/></svg>';
let cabSup = cabSupBlank(), cabSupBusy = false, cabSupTimer = 0;
function cabSupBlank() { return { state: 'idle', items: [], unread: 0, at: 0 }; }
const cabSupClock = new Intl.DateTimeFormat('uk-UA', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit' });
function cabSupTime(ms) {
  if (!ms) return '';
  const day = cabKyivDay(ms), now = Date.now();
  return (day === cabKyivDay(now) ? 'сьогодні' : day === cabKyivDay(now - CAB_DAY) ? 'вчора' : cabDdMm(ms)) + ', ' + cabSupClock.format(new Date(ms));
}
function cabSupTileText() {
  if (!cabUser) return 'Відповіді на ваші звернення';
  if (cabSup.unread) return `💬 ${cabSup.unread} ${pluralUk(cabSup.unread, 'нова відповідь', 'нові відповіді', 'нових відповідей')}`;
  const n = cabSup.items.length;
  return n ? `${n} ${pluralUk(n, 'звернення', 'звернення', 'звернень')}` : 'Питання, помилка чи ідея';
}
function cabSupHtml() {
  if (cabState === 'error') return '';
  if (cabState !== 'ready' || !cabKnown) return '<div class="cab-card cab-center"><p>Завантаження…</p></div>';
  if (!cabUser) return `<div class="cab-card sup-cab-in"><span class="sup-cab-ico">${CAB_ICO_SUPPORT}</span><b>Відповіді техпідтримки — тут</b>
      <p>Увійдіть, щоб отримувати відповіді на свої звернення в кабінеті й писати нам у відповідь.</p>
      <button type="button" class="cab-google" data-act="google">${CAB_G_LOGO}<span>Увійти через Google</span></button>
      <button type="button" class="cab-btn cab-btn-ghost cab-wide" data-act="sup-signin">Інші способи входу</button></div>`;
  const s = cabSup;
  const top = '<button type="button" class="cab-btn cab-wide sup-new" data-act="sup-new">' + nxI('✍️', 'chat') + ' Нове звернення</button>';
  if (!s.items.length) {
    if (s.state === 'error') return top + `<div class="cab-card cab-center"><b>Не вдалося завантажити</b><p>Перевірте з'єднання з інтернетом і спробуйте ще раз.</p><button type="button" class="cab-btn" data-act="sup-reload">Спробувати ще раз</button></div>`;
    if (s.state !== 'ready') return top + '<div class="cab-card cab-center"><p>Завантаження…</p></div>';
    return top + `<div class="cab-card cab-center sup-empty"><b>Звернень поки немає</b><p>Напишіть нам — помилка, питання чи ідея. Оберіть «У кабінеті», і відповідь з'явиться тут.</p></div>`;
  }
  return top + s.items.map(cabSupThreadHtml).join('');
}
// trim — новий кабінет: кнопку «Нове звернення» він малює сам
function cabSupDraw(box, trim) {
  if (cabUser && cabSup.state === 'idle') { cabSup.state = 'queued'; setTimeout(() => cabSupLoad(), 0); }
  const a = trim ? trim(cabSupHtml()) : cabSupHtml();
  if (box.dataset.v === a) return;
  // Перемальовуємо — не губимо недописане повідомлення й фокус
  const drafts = {}, f0 = document.activeElement && document.activeElement.closest ? document.activeElement.closest('.sup-th-form') : null;
  box.querySelectorAll('.sup-th-form').forEach(f => { const t = f.querySelector('textarea'); if (t && t.value) drafts[f.dataset.n] = t.value; });
  box.dataset.v = a; box.innerHTML = a;
  box.querySelectorAll('.sup-th-form').forEach(f => { const t = f.querySelector('textarea'); if (!t) return; if (drafts[f.dataset.n]) t.value = drafts[f.dataset.n]; if (f0 && f0.dataset.n === f.dataset.n) t.focus(); });
}
function cabSupThreadHtml(it) {
  const n = Number(it.n) || 0, msgs = Array.isArray(it.msgs) ? it.msgs : [];
  const fresh = msgs.some(m => m.fresh), answered = msgs.some(m => !m.me);
  const st = fresh ? ['new', 'Нова відповідь'] : answered ? ['ok', 'Є відповідь'] : it.mode === 'telegram' ? ['', 'Відповімо в Telegram'] : it.mode === 'none' ? ['', 'Без відповіді'] : ['wait', 'Очікує відповіді'];
  const bubble = (m) => `<div class="sup-msg ${m.me ? 'sup-me' : 'sup-them'}${m.fresh ? ' sup-fresh' : ''}">${m.me ? '' : `<span class="sup-who">Техпідтримка${m.fresh ? ' · нове' : ''}</span>`}<p>${escapeHTML(m.text || '')}</p>${Number(m.photos) > 0 ? `<span class="sup-att">${nxI('📎', 'photo')} ${Number(m.photos)} фото</span>` : ''}<time>${cabSupTime(m.when)}</time></div>`;
  return `<article class="cab-card sup-th${fresh ? ' sup-th-new' : ''}" data-n="${n}">
      <header class="sup-th-head"><b>№${n}</b><span class="sup-th-topic">${escapeHTML(it.topic || '')}</span><span class="sup-st${st[0] ? ' sup-st-' + st[0] : ''}">${st[1]}</span></header>
      ${bubble({ me: true, text: it.text, when: it.when, photos: it.photos })}${msgs.map(bubble).join('')}
      <form class="sup-th-form" data-n="${n}" novalidate><textarea rows="2" maxlength="2000" placeholder="Написати ще…" aria-label="Повідомлення до звернення №${n}"></textarea><button type="submit" class="cab-btn cab-btn-sm">Надіслати</button></form>
    </article>`;
}
// Мої звернення з відповідями. quiet — у фоні, без «Завантаження…» і без запису помилки в журнал
async function cabSupLoad(quiet) {
  const u = cabUser;
  if (!u || cabSupBusy) return;
  cabSupBusy = true;
  if (!quiet && cabSup.state !== 'ready') { cabSup.state = 'loading'; renderAccount(); }
  try {
    const payload = { formType: 'support', action: 'list', idToken: await u.getIdToken() };
    const pt = supportPushTokenNow(); if (pt) payload.pushToken = pt; // відповідь сповістимо на пристрій, де людина зараз
    const d = await cabScript(payload);
    if (cabUser !== u) return;
    if (!d || d.status !== 'ok' || !Array.isArray(d.items)) throw new Error('Apps Script: ' + (d && (d.message || d.status)));
    cabSup = { state: 'ready', items: d.items, unread: Number(d.unread) || 0, at: Date.now() };
    if (d.items.length) { try { localStorage.setItem('sup_threads', '1'); } catch (e) {} }
    if (cabSup.unread && cabView === 'support' && document.documentElement.classList.contains('cabinet-open')) cabSupSeen();
  } catch (e) {
    if (cabUser === u) { if (cabSup.state !== 'ready') cabSup.state = 'error'; cabSup.at = Date.now(); }
    if (!quiet) logSectionError('кабінет: техпідтримка', e);
  } finally { cabSupBusy = false; renderAccount(); }
}
// Відкрили листування — відповіді прочитано: значки гасимо одразу, позначка «нове» в бульбашках — до наступного відкриття
async function cabSupSeen() {
  const u = cabUser; if (!u) return;
  cabSup.unread = 0; cabSup.items.forEach(it => { it.unread = 0; });
  try { await cabScript({ formType: 'support', action: 'seen', idToken: await u.getIdToken() }); } catch (e) {}
}
// Хто вже писав у техпідтримку з цього пристрою — перевіряємо нові відповіді (значок на «Мій кабінет»)
function cabSupAuto() { try { if (cabUser && localStorage.getItem('sup_threads') === '1') cabSupLoad(true); } catch (e) {} }
async function cabSupReply(form) {
  const u = cabUser; if (!u) return;
  const ta = form.querySelector('textarea'), btn = form.querySelector('button'), n = Number(form.dataset.n), text = ta.value.trim();
  if (text.length < 2) { ta.focus(); return; }
  const label = btn.textContent; btn.disabled = true; btn.textContent = 'Надсилаємо…';
  try {
    const payload = { formType: 'support', action: 'reply', n: n, text: text, idToken: await u.getIdToken() };
    const pt = supportPushTokenNow(); if (pt) payload.pushToken = pt;
    const d = await cabScript(payload);
    if (d && d.status === 'limit') { showToast('⏳ Забагато повідомлень поспіль — спробуйте за 10 хвилин', 'error'); return; }
    if (!d || d.status !== 'ok') { showToast('❌ Не вдалося надіслати — спробуйте ще раз', 'error'); return; }
    ta.value = '';
    const it = cabSup.items.find(x => Number(x.n) === n);
    if (it) it.msgs.push({ me: true, text: text, when: Date.now(), fresh: false });
    showToast('✅ Надіслано — відповідь прийде сюди', 'success');
    renderCabinet();
  } catch (e) {
    showToast('❌ Не вдалося надіслати — перевірте інтернет і спробуйте ще раз', 'error');
  } finally { btn.disabled = false; btn.textContent = label; }
}
// Поки листування відкрите — перевіряємо нові відповіді кожні 30 с (адмін може відповісти будь-якої миті)
function cabSupWatch(on) {
  if (on && !cabSupTimer) cabSupTimer = setInterval(() => {
    if (cabView !== 'support' || !document.documentElement.classList.contains('cabinet-open')) { cabSupWatch(false); return; }
    if (!document.hidden && cabUser) cabSupLoad(true);
  }, 30000);
  if (!on && cabSupTimer) { clearInterval(cabSupTimer); cabSupTimer = 0; }
}
// Push «Відповідь техпідтримки» веде на ?cab=support — одразу відкриваємо листування
function cabDeepLink() {
  let q; try { q = new URLSearchParams(location.search); } catch (e) { return; }
  if (q.get('cab') !== 'support') return;
  q.delete('cab');
  try { history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q.toString() : '') + location.hash); } catch (e) {}
  setTimeout(() => { openCabinet(); cabShowView('support'); }, 0);
}
// Плитки «Обране» й «Мої дані» на головному екрані кабінету
function cabMineTilesHtml() {
  const favN = myFavs().length, p = myProfile();
  return `<button type="button" class="th-tile th-w2" data-act="view-fav" style="--c:#FFD54A;--rgb:255,213,74">${CAB_ICO_STAR}<span class="th-txt"><span class="th-l">Обране</span><span class="th-d">${favN ? `${favN} ${pluralUk(favN, 'номер', 'номери', 'номерів')}` : 'Номери з довідника'}</span></span></button>`
    + `<button type="button" class="th-tile th-w2" data-act="view-me" style="--c:#A18CD1;--rgb:161,140,209">${CAB_ICO_CARD}<span class="th-txt"><span class="th-l">Мої дані</span><span class="th-d">${p.phone ? escapeHTML(myPhoneFmt(p.phone)) : 'Підставляти у форми'}</span></span></button>`;
}
function cabShowView(v, fromHistory) {
  // «Мій дім» тимчасово вимкнено; екрана, якого вже немає («Назад» на колишню «Статистику»), — на головний
  const box = document.getElementById('cabinet');
  if (KB && box && cabView === 'home' && v !== 'home') kbTop = box.scrollTop; // повернуться — головний екран там, де й був
  if (KB && cabView === 'me' && v !== 'me') { cabAfter = ''; cabConfirmDelete = false; } // передумали — форма, заради якої входили, і «Видалити акаунт?» вже не чекають
  cabView = !(KB ? KB_TITLES : CAB_VIEW_TITLES)[v] || (v === 'myhome' && !CAB_BIN_ON) ? 'home' : v;
  if (cabView === 'push') { cabPushDraft = null; cabPushConfirmOff = false; }
  if (cabView === 'ads' && !fromHistory) { cabAds.confirm = ''; cabLoadAds(); }
  if (cabView === 'support' && cabUser && cabSup.state !== 'idle' && cabSup.state !== 'queued') cabSupLoad(cabSup.state === 'ready'); // свіже листування щоразу, коли відкривають
  if (!fromHistory && cabView !== 'home') {
    siteStat('cabinet_' + cabView, 'cabinet');
    try { history.pushState({ tileSection: 'cabinet', sub: cabView }, ''); } catch (e) {}
  }
  renderCabinet();
  if (box) box.scrollTop = KB && cabView === 'home' ? kbTop : 0;
}

// === Особисте в кабінеті: «Мій день», «Мій дім», «Мої електрички», «Обране», «Мої дані» ===
// Працює й без входу, як «Сповіщення»: усе лежить лише в цьому браузері (localStorage) і нікуди не надсилається —
// адреса, рейси, номери, телефон. Телефон потрапить на сервер, тільки коли людина сама подасть оголошення.
const MY_HOME_KEY = 'my_home', MY_TRAINS_KEY = 'my_trains', MY_FAV_KEY = 'my_contacts', MY_PROFILE_KEY = 'my_profile';
const MY_FAV_MAX = 60;
// Сміттєвоз у «Моєму дні» й екран «Мій дім» тимчасово вимкнено: графік вивозу ще доробляють.
// Збережена адреса лишається на пристрої — увімкнути назад: true
const CAB_BIN_ON = false;
function myGet(key, def) { try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v == null ? def : v; } catch (e) { return def; } }
function mySet(key, val) { try { if (val == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
function myHome() { const h = myGet(MY_HOME_KEY, null); return h && typeof h.address === 'string' && h.address ? h : null; }
function myTrains() { const a = myGet(MY_TRAINS_KEY, []); return Array.isArray(a) ? a.map(String).filter(Boolean) : []; }
function myFavs() { const a = myGet(MY_FAV_KEY, []); return Array.isArray(a) ? a.filter(f => f && f.k && f.t && Array.isArray(f.p)) : []; }
function myProfile() { const p = myGet(MY_PROFILE_KEY, null); return p && typeof p === 'object' ? { name: String(p.name || ''), phone: /^\+380\d{9}$/.test(p.phone || '') ? p.phone : '' } : { name: '', phone: '' }; }
function myPhoneFmt(p) { const d = String(p || '').replace(/\D/g, ''); return d.length === 12 ? `+${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8, 10)} ${d.slice(10)}` : String(p || ''); }

const CAB_SVG = (d, size) => `<svg viewBox="0 0 24 24" width="${size || 22}" height="${size || 22}" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>`;
const CAB_ICO_LIGHT = CAB_SVG('M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7z');
const CAB_ICO_BIN = CAB_SVG('M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z');
const CAB_ICO_TRAIN = CAB_SVG('M12 2c-4.42 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h12v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4zM7.5 17c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm3.5-7H6V6h5v4zm2 0V6h5v4h-5zm3.5 7c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z');
const CAB_ICO_STAR = CAB_SVG('M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z', 28);
const CAB_ICO_CARD = CAB_SVG('M3 5v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2H5c-1.11 0-2 .9-2 2zm12 4c0 1.66-1.34 3-3 3s-3-1.34-3-3 1.34-3 3-3 3 1.34 3 3zm-9 8c0-2 4-3.1 6-3.1s6 1.1 6 3.1v1H6v-1z', 28);
const CAB_ICO_PHONE = CAB_SVG('M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z', 16);
const CAB_DAY_COLORS = { light: ['#FFB547', '255,181,71'], bin: ['#FFCC00', '255,204,0'], train: ['#38BDF8', '56,189,248'] };

// Кабінет відкрито — оновити «Мій день» і особисті екрани (дані підвантажились, минула хвилина)
function cabMineRefresh() {
  if (!document.documentElement.classList.contains('cabinet-open')) return;
  if (cabView === 'home' || cabView === 'myhome' || cabView === 'mytrains' || cabView === 'fav' || cabView === 'push') renderCabinet();
}

// Рядок «Мого дня»: що (label), стан (value), подробиці (sub); тап — налаштувати чи подивитись докладно
function cabDayRow(act, kind, ico, label, value, sub, cls) {
  const c = CAB_DAY_COLORS[kind];
  return `<button type="button" class="cab-day-row" data-act="${act}" style="--c:${c[0]};--rgb:${c[1]}"><span class="cab-day-ico">${ico}</span>`
    + `<span class="cab-day-txt"><span class="cab-day-l">${label}</span><span class="cab-day-v${cls ? ' cab-day-' + cls : ''}">${value}</span>${sub ? `<span class="cab-day-s">${sub}</span>` : ''}</span>`
    + '<span class="cab-day-go" aria-hidden="true">›</span></button>';
}
function cabMyDayHtml() {
  let date = '';
  try { date = new Intl.DateTimeFormat('uk-UA', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Kyiv' }).format(new Date()); } catch (e) {}
  return `<section class="cab-day" aria-labelledby="cab-day-h"><div class="cab-day-head"><h2 id="cab-day-h">Мій день</h2>${date ? `<span>${escapeHTML(date)}</span>` : ''}</div>`
    + cabDayLight() + (CAB_BIN_ON ? cabDayBin() : '') + cabDayTrain() + '</section>';
}

// Світло: стан своєї черги — так само, як на плитці «Світло»
function cabDayLight() {
  const row = (v, s, cls, label) => cabDayRow('day-light', 'light', CAB_ICO_LIGHT, label || 'Світло', v, s, cls);
  const state = svitloTileState;
  if (!state) return row('Графік зараз не публікується', '', 'mut');
  if (!getSvitloChoice()) return row('Оберіть свою чергу', 'Покажемо, коли світло є і коли вимкнуть', 'cta');
  const live = svitloTodayData() || state, my = svitloMyQueue(live);
  if (!my) return row('Вашої черги немає в цьому графіку', 'Торкніться, щоб обрати іншу', 'cta');
  const qs = svitloQueueState(svitloWithExtra(my.id, my.slots, svitloDayOffset(live.updated)), svitloDayOffset(live.updated)), t = svitloStateText(qs, live.updated);
  const next = svitloNextData(), tmr = next ? svitloNextText(svitloNextState(next)) : '';
  const sub = qs.kind === 'off' ? `Увімкнуть ${t.left}` : qs.kind === 'on' ? `Вимкнуть ${t.left}` : (tmr && (qs.kind === 'done' || qs.kind === 'clear')) ? tmr : t.when;
  const cls = t.cls === 'off' ? 'bad' : (t.cls === 'on' || t.cls === 'ok') ? 'ok' : '';
  return row(escapeHTML(t.short), escapeHTML(sub), cls, `Світло · черга ${escapeHTML(my.queue)}`);
}

// Сміття: зупинка біля дому — шукаємо її в поточному графіку щоразу заново (за адресою, бажано в тому ж маршруті)
function myHomeStop() {
  const h = myHome(); if (!h) return null;
  let any = null;
  for (const r of allGarbageRoutes) for (const st of r.stops) {
    if (st.address !== h.address) continue;
    if (r.name === h.route) return { route: r, stop: st };
    if (!any) any = { route: r, stop: st };
  }
  return any;
}
// Коли машина біля дому: у неділю — недільний час (якщо є), в інші дні — будній
function myBinWhen(stop) {
  const n = getKyivNow(), dow = n.getDay();
  const today = dow === 0 && stop.sunday ? stop.sunday : stop.time;
  const tomorrow = dow === 6 && stop.sunday ? stop.sunday : stop.time;
  const m = smMinutes(today);
  if (m == null) return { kind: 'none', tomorrow: tomorrow };
  const left = m - (n.getHours() * 60 + n.getMinutes());
  if (left > 0) return { kind: 'soon', time: today, left: left, tomorrow: tomorrow };
  if (left >= -10) return { kind: 'now', time: today, tomorrow: tomorrow };
  return { kind: 'gone', time: today, tomorrow: tomorrow };
}
function myAddrShort(a) { return String(a || '').replace(/^(вул\.?|вулиця)\s*/i, ''); }
function cabDayBin() {
  const row = (v, s, cls, label) => cabDayRow('day-bin', 'bin', CAB_ICO_BIN, label || 'Сміттєвоз', v, s, cls);
  const h = myHome();
  if (garbageState === 'off') return row('Графік вивозу зараз не публікується', '', 'mut');
  if (!h) return row('Вкажіть свою адресу', 'Покажемо, коли машина біля вашого будинку', 'cta');
  if (garbageState !== 'ready') return row(garbageState === 'error' ? 'Графік не завантажився' : 'Графік завантажується…', '', 'mut', `Сміттєвоз · ${escapeHTML(myAddrShort(h.address))}`);
  const found = myHomeStop();
  if (!found) return row('Адреси вже немає в графіку', 'Торкніться, щоб обрати ще раз', 'cta', `Сміттєвоз · ${escapeHTML(myAddrShort(h.address))}`);
  const w = myBinWhen(found.stop), label = `Сміттєвоз · ${escapeHTML(myAddrShort(found.stop.address))}`;
  if (w.kind === 'none') return row('Час ще уточнюється', '', 'mut', label);
  if (w.kind === 'soon') return row(`Сьогодні о ${escapeHTML(w.time)}`, `Через ${svitloDur(w.left)}`, '', label);
  if (w.kind === 'now') return row('Зараз біля будинку', `За графіком о ${escapeHTML(w.time)}`, 'ok', label);
  return row(w.tomorrow ? `Завтра о ${escapeHTML(w.tomorrow)}` : 'Сьогодні вже проїхав', `Сьогодні вже проїхав о ${escapeHTML(w.time)}`, 'mut2', label);
}

// Електрички: найближчий зі своїх рейсів і його затримка
function cabDayTrain() {
  const row = (v, s, cls, label) => cabDayRow('day-trains', 'train', CAB_ICO_TRAIN, label || 'Електрички', v, s, cls);
  const pins = myTrains(), rows = trainsTileRows();
  if (!pins.length) return row('Оберіть свої рейси', 'Покажемо найближчий і чи він запізнюється', 'cta');
  if (!rows) return row('Розклад завантажується…', '', 'mut');
  const mine = rows.filter(r => pins.includes(r.num));
  if (!mine.length) return row('Сьогодні ваші рейси не курсують', 'Торкніться, щоб змінити вибір', 'mut');
  const n = getKyivNow(), nowMin = n.getHours() * 60 + n.getMinutes();
  const next = mine.find(r => r.t + r.delay >= nowMin);
  if (!next) return row('На сьогодні ваші рейси вже пішли', escapeHTML('Ваші: ' + mine.map(r => r.time).join(', ')), 'mut2');
  const left = next.t + next.delay - nowMin, label = `Електричка № ${escapeHTML(next.num)}`;
  const value = `${next.time} → ${escapeHTML(next.to)}`;
  if (next.delay) return row(value, `<span class="cab-day-late">Запізнюється на ${svitloDur(next.delay)}</span> · ≈ ${svitloClock(next.t + next.delay)}`, '', label);
  const when = left <= 0 ? 'Відправляється зараз' : `Через ${svitloDur(left)}`;
  return row(value, when + (trainsDelaysKnown ? ' · без затримки' : ''), '', label);
}

// === Підекрани ===
let cabHomeQ = '';
function cabMineSkeleton(v) {
  if (v === 'myhome') return '<div id="cab-home-now" class="cab-part"></div>'
    + `<div class="cab-card cab-find"><label class="cab-field"><span id="cab-home-ql">Ваша адреса</span><input type="search" id="cab-home-q" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder="Вулиця й номер будинку" value="${escapeHTML(cabHomeQ)}"></label><div id="cab-home-res" class="cab-find-res" aria-live="polite"></div></div>`
    + '<p class="cab-fine">Адреса зберігається лише на цьому пристрої. Графік вивозу поки тестовий — його уточнюють.</p>';
  if (v === 'me') {
    const p = myProfile(), acc = cabUser ? cabName(cabUser).split(' ')[0] : '';
    return '<div class="cab-card cab-me"><p class="cab-push-sub">Ім\'я й телефон самі підставлятимуться у форми оголошень і попуток — не треба щоразу вводити.</p>'
      + '<form class="cab-form" id="cab-me-form" novalidate>'
      + `<label class="cab-field"><span>Ім'я</span><input type="text" id="cab-me-name" autocomplete="given-name" maxlength="30" placeholder="${escapeHTML(acc || 'Як підписувати поїздки')}" value="${escapeHTML(p.name)}"></label>`
      + `<label class="cab-field"><span>Телефон</span><input type="tel" id="cab-me-phone" autocomplete="tel" inputmode="tel" maxlength="13" placeholder="+380971234567" value="${escapeHTML(p.phone || '+380')}"></label>`
      + '<button type="submit" class="cab-submit">Зберегти</button>'
      + `<button type="button" class="cab-link cab-link-danger" data-act="me-clear"${p.name || p.phone ? '' : ' hidden'}>Стерти мої дані</button>`
      + '<div class="cab-msg" id="cab-me-msg" role="status" aria-live="polite"></div></form></div>'
      + '<p class="cab-fine">Зберігається лише на цьому пристрої. На сервер телефон потрапить, тільки коли ви самі подасте оголошення.</p>';
  }
  return `<div id="cab-mine-${v}" class="cab-part"></div>`;
}
function cabRenderMine(sub) {
  const v = cabView;
  if (!sub.firstChild) sub.innerHTML = cabMineSkeleton(v); // renderCabinet щойно очистив підекран — новий екран
  const put = (id, html) => { const el = document.getElementById(id); if (el && el.dataset.v !== html) { el.dataset.v = html; el.innerHTML = html; } };
  if (v === 'myhome') { put('cab-home-now', cabMyHomeNowHtml()); cabHomeResults(); const l = document.getElementById('cab-home-ql'); if (l) l.textContent = myHome() ? 'Інша адреса' : 'Ваша адреса'; }
  else if (v === 'mytrains') put('cab-mine-mytrains', cabMyTrainsHtml());
  else if (v === 'fav') put('cab-mine-fav', cabFavHtml());
}

// «Мій дім»: обрана зупинка — великим часом сьогодні, нижче будні/неділя й маршрут
function cabMyHomeNowHtml() {
  const h = myHome();
  if (!h) return '';
  const head = (addr, route) => `<div class="cab-home-h"><span class="cab-day-ico">${CAB_ICO_BIN}</span><div class="cab-home-addr"><b>${escapeHTML(addr)}</b>${route ? `<span>${escapeHTML(route)}</span>` : ''}</div></div>`;
  const clear = '<button type="button" class="cab-link cab-link-danger" data-act="home-clear">Прибрати адресу</button>';
  if (garbageState !== 'ready') return `<div class="cab-card cab-home" style="--c:#FFCC00;--rgb:255,204,0">${head(h.address, h.route)}<p class="cab-empty">${garbageState === 'off' ? 'Графік вивозу зараз не публікується.' : garbageState === 'error' ? 'Графік не завантажився — спробуйте згодом.' : 'Графік завантажується…'}</p>${clear}</div>`;
  const f = myHomeStop();
  if (!f) return `<div class="cab-card cab-home" style="--c:#FFCC00;--rgb:255,204,0">${head(h.address, '')}<p class="cab-empty">Цієї адреси вже немає в графіку — знайдіть її ще раз нижче.</p>${clear}</div>`;
  const w = myBinWhen(f.stop);
  const big = w.kind === 'none' ? '—' : w.kind === 'gone' ? (w.tomorrow || '—') : w.time;
  const cap = w.kind === 'none' ? 'Час ще уточнюється' : w.kind === 'soon' ? `сьогодні · через ${svitloDur(w.left)}` : w.kind === 'now' ? 'сьогодні · машина вже має бути біля будинку' : `завтра · сьогодні вже проїхав о ${w.time}`;
  const sun = f.stop.sunday || f.stop.time;
  const week = !f.stop.time ? [`Нд: ${f.stop.sunday || '—'}`] : sun === f.stop.time ? [`Щодня о ${f.stop.time}`] : [`Пн–сб: ${f.stop.time}`, `Нд: ${sun}`];
  return `<div class="cab-card cab-home" style="--c:#FFCC00;--rgb:255,204,0">${head(f.stop.address, f.route.name)}`
    + `<div class="cab-home-big"><b>${escapeHTML(big)}</b><span>${escapeHTML(cap)}</span></div>`
    + `<div class="cab-home-week">${week.map(x => `<span>${escapeHTML(x)}</span>`).join('')}</div>${clear}</div>`;
}
// Пошук адреси — той самий, що в розділі «Вивіз сміття»: точний номер будинку, а як нема — схожі (16 → 16а)
function cabHomeResults() {
  const box = document.getElementById('cab-home-res'); if (!box) return;
  const q = smParseQuery(cabHomeQ), searching = q.street.length > 0 || !!q.house;
  let html = '';
  if (garbageState === 'off') html = '<p class="cab-empty">Графік вивозу зараз не публікується.</p>';
  else if (garbageState !== 'ready') html = `<p class="cab-empty">${garbageState === 'error' ? 'Графік не завантажився — спробуйте згодом.' : 'Графік завантажується…'}</p>`;
  else if (!searching) html = '<p class="cab-empty">Почніть вводити назву вулиці, напр. «Садова 30».</p>';
  else {
    const pick = (loose) => { const out = []; allGarbageRoutes.forEach((r, ri) => r.stops.forEach((st, si) => { if (smStopMatches(st, q, loose)) out.push({ r: r, st: st, ri: ri, si: si }); })); return out; };
    let found = pick(false); if (!found.length && q.house) found = pick(true);
    const mine = myHome();
    html = found.length
      ? found.slice(0, 12).map(x => {
          const on = mine && mine.address === x.st.address && mine.route === x.r.name;
          const t = [x.st.time ? 'пн–сб ' + x.st.time : '', x.st.sunday ? 'нд ' + x.st.sunday : ''].filter(Boolean).join(' · ') || 'час уточнюється';
          return `<button type="button" class="cab-find-opt${on ? ' on' : ''}" data-act="home-pick" data-i="${x.ri}:${x.si}" aria-pressed="${on ? 'true' : 'false'}"><b>${escapeHTML(x.st.address)}</b><span>${escapeHTML(x.r.name)} · ${escapeHTML(t)}</span></button>`;
        }).join('') + (found.length > 12 ? `<p class="cab-empty">І ще ${found.length - 12} — уточніть номер будинку.</p>` : '')
      : '<p class="cab-empty">Такої адреси в графіку поки немає. Спробуйте лише назву вулиці.</p>';
  }
  if (box.dataset.v !== html) { box.dataset.v = html; box.innerHTML = html; }
}

// «Мої електрички»: рейси з Вільногірська на сьогодні — зірочкою позначити свої
function cabMyTrainsHtml() {
  const rows = trainsTileRows(), pins = myTrains();
  if (!rows) return '<div class="cab-card cab-center"><p>Розклад завантажується…</p></div>';
  if (!rows.length) return '<div class="cab-card cab-center"><p>Сьогодні рейсів у розкладі немає.</p></div>';
  const n = getKyivNow(), nowMin = n.getHours() * 60 + n.getMinutes();
  const list = rows.map(r => {
    const on = pins.includes(r.num), left = r.t + r.delay - nowMin, past = left < 0;
    const st = r.delay ? `<span class="cab-tr-st cab-tr-late">+${svitloDur(r.delay)}</span>` : past ? '<span class="cab-tr-st">пішла</span>' : left < 60 ? `<span class="cab-tr-st">${left <= 0 ? 'зараз' : `через ${left} хв`}</span>` : '<span class="cab-tr-st"></span>';
    return `<button type="button" class="cab-tr${on ? ' on' : ''}${past ? ' past' : ''}" data-act="tr-pin" data-num="${escapeHTML(r.num)}" aria-pressed="${on ? 'true' : 'false'}" aria-label="${escapeHTML(`${r.time}, до ${r.to}, № ${r.num}`)}${on ? ' — ваш рейс' : ''}">`
      + `<span class="cab-tr-star" aria-hidden="true">${on ? '★' : '☆'}</span><b>${r.time}</b><span class="cab-tr-to">${escapeHTML(r.to)}</span><span class="cab-tr-num">№ ${escapeHTML(r.num)}</span>${st}</button>`;
  }).join('');
  const n2 = rows.filter(r => pins.includes(r.num)).length;
  return `<p class="cab-push-sub">Позначте зірочкою рейси, якими їздите. У «Моєму дні» буде найближчий із них — і затримка, якщо електричка запізнюється.</p>`
    + `<div class="cab-tr-head"><span>Сьогодні з Вільногірська</span><span>${n2 ? `Ваших: ${n2}` : ''}</span></div>`
    + `<div class="cab-tr-list">${list}</div><p class="cab-fine">Вибір зберігається на цьому пристрої.</p>`;
}

// «Обране»: номери з «Міського довідника». Номери беремо свіжі з довідника (якщо запис ще є), інакше — збережені
function myFavKey(cat, title) { return foldForSearch(cat) + '|' + foldForSearch(title); }
function myFavResolve(f) {
  if (!Array.isArray(phonebookRawData)) return f;
  for (const cat of phonebookRawData) {
    if (!cat || !Array.isArray(cat.items)) continue;
    for (const it of cat.items) {
      const t = it ? String(it.title || it.name || '') : '';
      if (t && myFavKey(cat.name || cat.category || 'Різне', t) === f.k) {
        const ph = pbPhones(it);
        return ph.length ? Object.assign({}, f, { p: ph.map(String) }) : f;
      }
    }
  }
  return f;
}
function cabFavHtml() {
  const list = myFavs();
  const guide = !!document.getElementById('city-guide-list-content');
  if (!list.length) return '<div class="cab-card cab-center cab-fav-empty"><span class="cab-fav-empty-ico" aria-hidden="true">☆</span><b>Тут будуть ваші номери</b>'
    + '<p>Натисніть ☆ біля номера в «Міському довіднику» — і він з’явиться тут, щоб дзвонити в один дотик.</p>'
    + (guide ? '<button type="button" class="cab-btn" data-act="fav-guide">Відкрити довідник</button>' : '') + '</div>';
  return '<div class="cab-fav-list">' + list.map(f0 => {
    const f = myFavResolve(f0);
    const phones = f.p.map(p => { const clean = String(p).replace(/[^0-9+]/g, ''); return clean ? `<a class="cab-fav-call" href="tel:${escapeHTML(clean)}">${CAB_ICO_PHONE}<span>${escapeHTML(p)}</span></a>` : ''; }).join('');
    return `<div class="cab-fav"><div class="cab-fav-top"><div class="cab-fav-txt"><b>${escapeHTML(f.t)}</b>${f.c ? `<span>${escapeHTML(f.c)}</span>` : ''}</div>`
      + `<button type="button" class="cab-fav-del" data-act="fav-del" data-k="${escapeHTML(f.k)}" aria-label="${escapeHTML('Прибрати з обраного: ' + f.t)}" title="Прибрати з обраного">★</button></div>`
      + `<div class="cab-fav-phones">${phones || '<span class="cab-empty">Номера немає</span>'}</div></div>`;
  }).join('') + '</div>'
    + (guide ? '<button type="button" class="cab-btn cab-btn-ghost cab-wide" data-act="fav-guide">Додати з довідника</button>' : '')
    + '<p class="cab-fine">Список зберігається на цьому пристрої.</p>';
}

// Зірочка «В обране» в «Міському довіднику»
let pbFavIndex = {};
function pbToggleFav(btn) {
  const it = pbFavIndex[btn.dataset.k]; if (!it) return;
  const list = myFavs(), i = list.findIndex(f => f.k === it.k);
  if (i >= 0) list.splice(i, 1);
  else {
    if (list.length >= MY_FAV_MAX) { showToast(`${KB ? 'У «Моїх номерах»' : 'В «Обраному»'} вже ${MY_FAV_MAX} номерів — приберіть зайві в кабінеті`, 'error'); return; }
    list.unshift({ k: it.k, t: it.t, p: it.p, c: it.c });
  }
  mySet(MY_FAV_KEY, list);
  const on = i < 0;
  btn.classList.toggle('on', on); btn.textContent = on ? '★' : '☆';
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.setAttribute('aria-label', (on ? 'Прибрати з обраного: ' : 'Додати в обране: ') + it.t);
  showToast(on ? (KB ? '⭐ Додано в «Мої номери» — вони в кабінеті' : '⭐ Додано в «Обране» — воно в кабінеті') : (KB ? 'Прибрано з «Моїх номерів»' : 'Прибрано з «Обраного»'), on ? 'success' : 'info');
}

// «Мої дані»: підставити ім'я й телефон у щойно відкриту форму (лише в порожні поля)
function cabFillForm(form) {
  if (!form) return;
  const p = myProfile(), name = p.name || (cabUser ? cabName(cabUser).split(' ')[0] : '');
  if (p.phone) form.querySelectorAll('input[type="tel"][name="phone"], #input-phone').forEach(i => { if (!i.value || i.value === '+380') i.value = p.phone; });
  const n = form.querySelector('#input-name, input[name="person"]');
  if (n && name && !n.value) n.value = name.slice(0, 30);
  // техпідтримка: куди відповісти (за замовчуванням) і підказка; у недописаному зверненні вибір і фото лишаються
  if (form.id === 'custom-feedback-form') { if (BB_NEW && form.dataset.draft && !supportDraft && supportMode()) supportReplyRender(false); else supportModeInit(); }
}
function cabMeSave(form) {
  const name = form.querySelector('#cab-me-name').value.trim().replace(/\s+/g, ' ').slice(0, 30);
  let phone = form.querySelector('#cab-me-phone').value.trim();
  const msg = (t, k) => { const m = document.getElementById('cab-me-msg'); if (m) { m.textContent = t; m.className = 'cab-msg' + (k ? ' cab-msg-' + k : ''); } };
  if (phone === '+380' || phone === '') phone = '';
  else if (!/^\+380\d{9}$/.test(phone)) { msg('Телефон — у форматі +380 і ще 9 цифр, напр. +380971234567.', 'err'); return; }
  mySet(MY_PROFILE_KEY, name || phone ? { name: name, phone: phone } : null);
  const del = form.querySelector('[data-act="me-clear"]'); if (del) del.hidden = !(name || phone);
  msg(name || phone ? 'Збережено. Тепер ці дані самі підставлятимуться у форми.' : 'Дані стерто.', 'ok');
  renderCabinet();
}

// Дії особистих екранів (працюють і без входу)
function cabMineAction(act, btn) {
  if (act === 'day-light') { svitloTap(); return; }
  if (act === 'day-bin') { if (CAB_BIN_ON) { cabHomeQ = ''; cabShowView('myhome'); } return; }
  if (act === 'day-trains') { cabShowView('mytrains'); return; }
  if (act === 'home-pick') {
    const [ri, si] = String(btn.dataset.i || '').split(':').map(Number);
    const r = allGarbageRoutes[ri], st = r && r.stops[si];
    if (!st) return;
    mySet(MY_HOME_KEY, { address: st.address, route: r.name });
    cabHomeQ = ''; const q = document.getElementById('cab-home-q'); if (q) q.value = '';
    showToast('🏠 Адресу збережено', 'success');
    renderCabinet();
    const c = document.getElementById('cabinet'); if (c) c.scrollTop = 0;
    return;
  }
  if (act === 'home-clear') { mySet(MY_HOME_KEY, null); showToast('Адресу прибрано', 'info'); renderCabinet(); return; }
  if (act === 'tr-pin') {
    const num = btn.dataset.num, pins = myTrains(), i = pins.indexOf(num);
    if (i >= 0) pins.splice(i, 1); else pins.push(num);
    mySet(MY_TRAINS_KEY, pins.length ? pins : null);
    renderCabinet();
    return;
  }
  if (act === 'fav-del') { mySet(MY_FAV_KEY, myFavs().filter(f => f.k !== btn.dataset.k)); showToast(KB ? 'Номер прибрано' : 'Прибрано з «Обраного»', 'info'); renderCabinet(); return; }
  if (act === 'fav-guide') { cabGoSection('city-guide-tab', 'market'); return; }
  if (act === 'me-clear') {
    mySet(MY_PROFILE_KEY, null);
    const n = document.getElementById('cab-me-name'), p = document.getElementById('cab-me-phone');
    if (n) n.value = ''; if (p) p.value = '+380'; btn.hidden = true;
    const m = document.getElementById('cab-me-msg'); if (m) { m.textContent = 'Дані стерто.'; m.className = 'cab-msg cab-msg-ok'; }
    renderCabinet();
  }
}

// З кабінету — у розділ сайту окремим кроком історії: «Назад» поверне в кабінет, на той самий екран
function cabGoSection(tabId, group) {
  const root = document.documentElement;
  root.classList.remove('cabinet-open');
  secFresh(tabId);
  openTileSection(tabId, group);
  try { history.pushState({ tileSection: tabId, fromCabinet: cabView }, ''); } catch (e) {}
}

// === Сповіщення в кабінеті: усі ті самі теми й дії, що й у вікні «Важливі сповіщення» старого дизайну ===
// Працюють і без входу: підписка, як і раніше, прив'язана до цього пристрою (браузера).
let cabPushDraft = null;        // теми, які людина зараз обирає (до збереження)
let cabPushConfirmOff = false;  // підтвердження «Вимкнути всі сповіщення»
function cabPushSubscribed() { return localStorage.getItem('push_subscribed') === '1' && ('Notification' in window) && Notification.permission === 'granted'; }
function cabPushSaved() { return (cabPushSubscribed() ? getCurrentCategories() : getDefaultCategories()).slice(); }
function cabPushDirty() { return (cabPushDraft || []).slice().sort().join(',') !== cabPushSaved().sort().join(','); }

function renderCabPush() {
  if (KB) { kbRender(); return; }
  const box = document.getElementById('cab-push');
  if (!box) return;
  if (!cabPushDraft) cabPushDraft = cabPushSaved();
  const sub = cabPushSubscribed();
  const perm = ('Notification' in window) ? Notification.permission : 'unsupported';
  const ios = isIOS() && !isPWA();
  const n = sub ? getCurrentCategories().length : 0, k = cabPushDraft.length;
  const stat = sub ? ['ok', `Увімкнено · ${n} ${pluralUk(n, 'тема', 'теми', 'тем')}`] : perm === 'denied' ? ['bad', 'Заблоковано'] : ['off', 'Вимкнено'];
  let note = '';
  if (ios) note = `<div class="cab-note"><b>На iPhone — з головного екрана</b><span>Через обмеження Apple сповіщення на iPhone працюють, лише коли сайт додано на головний екран і відкрито з іконки.</span><div class="cab-row"><button type="button" class="cab-btn cab-btn-sm" data-act="push-ios">Як додати на головний екран</button></div></div>`;
  else if (!isPushSupported()) note = `<div class="cab-note"><b>Цей браузер не підтримує сповіщення</b><span>Відкрийте сайт у Chrome на Android або встановіть його як застосунок.</span></div>`;
  else if (perm === 'denied') note = `<div class="cab-note"><b>Сповіщення заборонено для сайту</b><span>Дозвольте їх у налаштуваннях браузера: значок ${nxI('🔒', 'lock')} біля адреси → «Сповіщення» → «Дозволити». Потім поверніться сюди.</span></div>`;
  const groups = {};
  PUSH_CATEGORIES.forEach(c => { (groups[c.group] = groups[c.group] || []).push(c); });
  const grid = Object.keys(groups).map(g => `<div class="cab-pgroup"><div class="cab-pgroup-head">${escapeHTML(g)}</div><div class="cab-pgrid">${groups[g].map(c => `<label class="cab-ptile" title="${escapeHTML(c.desc)}"><input type="checkbox" data-cat="${escapeHTML(c.id)}"${cabPushDraft.includes(c.id) ? ' checked' : ''}><span class="cab-ptile-ico" aria-hidden="true">${NX && NX_PUSH[c.id] ? ogIcon(NX_PUSH[c.id]) : c.icon}</span><span class="cab-ptile-name">${escapeHTML(c.name)}</span><span class="cab-ptile-check" aria-hidden="true">✓</span></label>`).join('')}</div></div>`).join('');
  const canOn = isPushSupported() && perm !== 'denied';
  let bar = '';
  if (!sub) bar = ios ? `<button type="button" class="cab-submit" data-act="push-ios">Увімкнути сповіщення</button>`
    : `<button type="button" class="cab-submit" data-act="push-on"${canOn && k ? '' : ' disabled'}>Увімкнути сповіщення · ${k} ${pluralUk(k, 'тема', 'теми', 'тем')}</button>`;
  else if (cabPushDirty()) bar = `<button type="button" class="cab-submit" data-act="push-save">Зберегти зміни</button>`;
  const off = !sub ? '' : cabPushConfirmOff
    ? `<div class="cab-confirm"><b>Вимкнути всі сповіщення?</b><span>Ви більше не отримуватимете жодних сповіщень. Увімкнути знову можна будь-коли.</span><div class="cab-row"><button type="button" class="cab-btn cab-btn-sm cab-btn-danger" data-act="push-off-yes">Так, вимкнути</button><button type="button" class="cab-btn cab-btn-sm cab-btn-ghost" data-act="push-off-no">Скасувати</button></div></div>`
    : `<button type="button" class="cab-link cab-link-danger" data-act="push-off">Вимкнути всі сповіщення</button>`;
  // «Графік світла»: лише про свою чергу — підказати обрати її (або показати, яку обрано)
  let queue = '';
  if (cabPushDraft.includes('svitlo')) {
    const my = currentSvitloData ? svitloMyQueue(currentSvitloData) : null, id = getSvitloChoice();
    const q = my ? my.queue : id ? id.split('|').pop() : '';
    queue = q
      ? `<div class="cab-pqueue"><span>${nxI('💡', 'bulb')} Про світло — лише для <b>черги ${escapeHTML(q)}</b></span><button type="button" class="cab-link" data-act="push-queue">Змінити</button></div>`
      : `<div class="cab-note cab-pqueue-note"><b>${nxI('💡', 'bulb')} Оберіть свою чергу світла</b><span>Тоді сповіщення про графік приходитимуть лише про вашу чергу, а не про всі одразу.</span><div class="cab-row"><button type="button" class="cab-btn cab-btn-sm" data-act="push-queue">Обрати чергу</button></div></div>`;
  }
  const html = `
    <div class="cab-pstatus"><span class="cab-pstat cab-pstat-${stat[0]}">${stat[1]}</span><span class="cab-pcount">Обрано ${k} з ${PUSH_CATEGORIES.length}</span></div>
    <p class="cab-push-sub">Торкніться плитки, щоб увімкнути чи вимкнути тему.</p>
    ${note}${queue}
    ${grid}
    <div class="cab-prow"><button type="button" class="cab-btn cab-btn-sm" data-act="push-all">Обрати все</button><button type="button" class="cab-btn cab-btn-sm cab-btn-ghost" data-act="push-none">Зняти все</button></div>
    ${off}
    <div class="cab-pbar"${bar ? '' : ' hidden'}>${bar}</div>`;
  if (box.dataset.v !== html) { box.dataset.v = html; box.innerHTML = html; }
}
// Плитку теми торкнули — оновлюємо вибір і перемальовуємо (лічильник, кнопка внизу)
function cabPushToggle(input) {
  const id = input.dataset.cat;
  cabPushDraft = (cabPushDraft || []).filter(x => x !== id);
  if (input.checked) cabPushDraft.push(id);
  renderCabPush();
}
async function cabPushAction(act, btn) {
  if (act === 'push-all') { cabPushDraft = PUSH_CATEGORIES.map(c => c.id); renderCabPush(); return; }
  if (act === 'push-none') { cabPushDraft = []; renderCabPush(); return; }
  if (act === 'push-ios') { showIOSInstructions(); return; }
  if (act === 'push-queue') { svitloTap(); return; }
  if (act === 'push-off') { cabPushConfirmOff = true; renderCabPush(); return; }
  if (act === 'push-off-no') { cabPushConfirmOff = false; renderCabPush(); return; }
  // ok === false — не вдалося: у новому кабінеті вибрані теми лишаються, щоб натиснути ще раз, а не обирати заново
  const done = ok => { if (!(KB && ok === false)) cabPushDraft = null; cabPushConfirmOff = false; renderCabPush(); };
  if (act === 'push-off-yes') return cabBusy(btn, async () => { await unsubscribeFromPush(); done(); });
  if (!cabPushDraft || !cabPushDraft.length) {
    if (act === 'push-save') { cabPushConfirmOff = true; renderCabPush(); return; } // зняли всі теми — це вимкнення
    showToast('⚠️ Оберіть хоча б одну тему', 'error'); return;
  }
  if (act === 'push-on') return cabBusy(btn, async () => done(await subscribeToPush(cabPushDraft.slice())));
  if (act === 'push-save') return cabBusy(btn, async () => done(await savePushPreferences(cabPushDraft.slice())));
}
// === «Мої оголошення» в кабінеті ===
// Поїздки з «Попутників» приймає наш сервер на Railway — він пам'ятає, хто подав поїздку з кабінету.
// Барахолка, Нерухомість, Знахідки, Вакансії (і Акції) йдуть через Apps Script у таблицю, а хто що подав
// з кабінету, скрипт записує в окрему приватну таблицю (Cabinet.gs) — звідти й список нижче.
const BLABLA_API = 'https://vilnohirsk-blablacar-api-production-67d3.up.railway.app';
const CAB_AD_KINDS = {
  flea:   { name: 'Барахолка',   ico: '🛍️', i: 'box', btn: 'Барахолка',   form: ['custom-flea-form', 'flea-modal'],     cache: 'flea_csv',   reload: () => loadFleaMarketData() },
  estate: { name: 'Нерухомість', ico: '🏠', i: 'home', btn: 'Нерухомість', form: ['custom-estate-form', 'estate-modal'], cache: 'estate_csv', reload: () => loadEstateData() },
  lost:   { name: 'Знахідки',    ico: '🔍', i: 'search', btn: 'Знахідки',    form: ['custom-lost-form', 'lost-modal'],     cache: 'lost_csv',   reload: () => loadLostFoundData() },
  job:    { name: 'Вакансії',    ico: '💼', i: 'firm', btn: 'Вакансія',    form: ['custom-job-form', 'job-modal'],       cache: 'jobs_csv',   reload: () => loadJobsData() },
  promo:  { name: 'Акції',       ico: '🔥', i: 'tag', btn: '',            form: null,                                   cache: 'promos_api', reload: () => loadPromosData() }
};
// Як показати статус оголошення з таблиці: [клас, напис, пояснення]
const CAB_AD_ST = {
  published:  ['cab-ad-st-on',   'Опубліковано', ''],
  moderation: ['cab-ad-st-wait', 'На модерації', "Оголошення перевіряє адміністратор. Після перевірки воно з'явиться в розділі."],
  pending:    ['cab-ad-st-wait', 'Обробляється', 'Зберігаємо фото й перевіряємо текст. Оновіть сторінку за хвилину.'],
  rejected:   ['cab-ad-st-bad',  'Відхилено',    'Не пройшло перевірку. Виправте текст і подайте знову.'],
  removed:    ['cab-ad-st-off',  'Знято',        'Оголошення прибрано з розділу.'],
  blocked:    ['cab-ad-st-bad',  'Заблоковано',  'Оголошення заблоковано адміністратором.'],
  other:      ['cab-ad-st-off',  '',             '']
};
function cabAdsBlank() { return { state: 'idle', rides: [], adsState: 'idle', ads: [], confirm: '' }; }
let cabAds = cabAdsBlank(); // state — поїздки, adsState — оголошення: idle | loading | ready | error | noserver | auth
let cabAdsSeq = 0;

// quiet — тихе оновлення: список лишається на місці, поки вантажимо новий
async function cabLoadAds(quiet) {
  if (!cabUser) { cabAds = cabAdsBlank(); return; }
  const seq = ++cabAdsSeq;
  if (!quiet || cabAds.state !== 'ready') cabAds.state = 'loading';
  if (!quiet || cabAds.adsState !== 'ready') cabAds.adsState = 'loading';
  renderCabinet();
  let token = '';
  try { token = await cabUser.getIdToken(); } catch (e) {}
  const [rides, ads] = await Promise.all([cabFetchRides(token), cabFetchSheetAds(token)]);
  if (seq !== cabAdsSeq || !cabUser) return; // поки вантажили, людина вийшла або почалось нове завантаження
  if (typeof ads.banned === 'boolean') { cabBanned = ads.banned; cabSaveBanned(); }
  delete ads.banned;
  if (!(quiet && rides.state === 'error' && cabAds.state === 'ready')) Object.assign(cabAds, rides);
  if (!(quiet && ads.adsState === 'error' && cabAds.adsState === 'ready')) Object.assign(cabAds, ads);
  renderCabinet();
  if (BB_NEW) bbRender(); // у «Попутниках» на своїх поїздках — «Видалити»
}
async function cabFetchRides(token) {
  try {
    const r = await fetchWithTimeout(BLABLA_API + '/api/my-rides', { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' }, 15000);
    if (r.status === 404) return { state: 'noserver' }; // сервер попуток ще не оновлено
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = await r.json();
    return { state: 'ready', rides: Array.isArray(d) ? d : [] };
  } catch (e) { logSectionError('мої поїздки', e); return { state: 'error' }; }
}
async function cabFetchSheetAds(token) {
  try {
    const d = await cabScript({ formType: 'cabinet_my_ads', idToken: token });
    if (d.status === 'ok' && Array.isArray(d.ads)) return { adsState: 'ready', ads: typeof rbAds === 'function' ? rbAds(d.ads) : d.ads, banned: d.banned }; // rbAds — «Шукаю роботу» (js/robota.js)
    if (d.status === 'auth') return { adsState: 'auth' };
    throw new Error(d.message || 'status ' + d.status);
  } catch (e) { logSectionError('мої оголошення', e); return { adsState: 'error' }; }
}
// Запит до Apps Script, відповідь якого треба прочитати. text/plain — щоб браузер не слав окремий CORS-запит наперед
async function cabScript(payload, ms = 30000) {
  const r = await fetchWithTimeout(APP_SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload), cache: 'no-store' }, ms);
  const text = await r.text();
  try { return JSON.parse(text); } catch (e) { throw new Error('Apps Script відповів не JSON — скрипт ще не оновлено?'); }
}
// Токен входу для форм оголошень — коли людина увійшла в кабінет
async function cabAdsToken() {
  if (!cabUser) return '';
  try { return await cabUser.getIdToken(); } catch (e) { return ''; }
}
function cabAdsChanged() { if (KB) fmAfter(kbAdsChanged); if (cabUser) cabLoadAds(true); } // подали оголошення — оновити «Мої оголошення» і лічильник на плитці

// Попутки: коли поїздка зникає (так само рахує й сервер попуток, за київським часом).
// Час «з … до …» — через годину після кінця проміжку: «з 12:00 до 12:30» — о 13:30, «з 23:30 до 00:30» — о 01:30 наступного дня.
// Лише один час («о 12:00») — з початком нової доби, опівночі.
// Числа — київський «настінний» час (25.11.2026 13:00 у Києві → Date.UTC(2026, 10, 25, 13, 0)).
function rideEndsAtKyiv(x) {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String((x && x.date) || ''));
  if (!dm) return null; // дату не розібрати — не ховаємо (такі старі записи сервер прибирає сам)
  const day = Date.UTC(+dm[1], +dm[2] - 1, +dm[3]);
  const mins = (String(x.time || '').match(/\d{1,2}:\d{2}/g) || []).map(t => { const [h, m] = t.split(':').map(Number); return h < 24 && m < 60 ? h * 60 + m : NaN; });
  if (mins.length < 2 || mins.some(isNaN)) return day + 864e5; // один час (чи не розібрати) — до кінця доби
  let end = mins[mins.length - 1];
  if (end < mins[0]) end += 24 * 60; // кінець — уже після півночі
  return day + end * 60000 + 3600000;
}
// Дата поїздки для людей: «2026-12-07» → «7 грудня» (спершу день, потім місяць; рік не пишемо — поїздки завжди
// найближчі). Розуміє й «07.12.2026». Не вдалося розібрати — показуємо як є.
function rideDateText(v) {
  const p = parseScheduleDate(v);
  return p ? p.text.replace(/\s+\d{4}$/, '') : String(v == null ? '' : v).trim();
}
function kyivWallNow() { const n = getKyivNow(); return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate(), n.getHours(), n.getMinutes()); }
function rideExpired(x, nowWall) { const end = rideEndsAtKyiv(x); return end !== null && (nowWall === undefined ? kyivWallNow() : nowWall) >= end; }
function cabRideActive(x) { return !rideExpired(x); }
function cabSheetAdActive(a) { return a.state === 'published' || a.state === 'moderation' || a.state === 'pending'; }
function cabAdsTileText() {
  if (cabAds.state !== 'ready' && cabAds.adsState !== 'ready') return 'Ваші поїздки й оголошення';
  const n = (cabAds.state === 'ready' ? cabAds.rides.filter(cabRideActive).length : 0)
    + (cabAds.adsState === 'ready' ? cabAds.ads.filter(cabSheetAdActive).length : 0);
  return n ? `${n} ${pluralUk(n, 'активне оголошення', 'активні оголошення', 'активних оголошень')}` : 'Активних поки немає';
}
function cabAdsHtml() { return (cabBanned ? CAB_BANNED_NOTE : '') + cabRidesCardHtml() + cabSheetAdsCardHtml(); }

function cabRidesCardHtml() {
  const newBtns = `<div class="cab-row cab-ads-new"><button type="button" class="cab-btn" data-act="ride-new-driver">${nxI('🚗', 'car')} Я водій — запропоную</button><button type="button" class="cab-btn" data-act="ride-new-passenger">${nxI('🧍', 'user')} Я пасажир — шукаю</button></div>`;
  let list;
  if (cabAds.state === 'loading' || cabAds.state === 'idle') list = `<p class="cab-empty">Завантаження…</p>`;
  else if (cabAds.state === 'noserver') list = `<p class="cab-empty">Сервер попуток ще не оновлено. Щойно його оновлять, тут з'являться поїздки, які ви подасте з кабінету.</p>`;
  else if (cabAds.state === 'error') list = `<p class="cab-empty">Не вдалося завантажити поїздки. Перевірте інтернет.</p><button type="button" class="cab-btn cab-btn-sm" data-act="ads-reload">Спробувати ще раз</button>`;
  else if (!cabAds.rides.length) list = `<p class="cab-empty">Поки немає жодної поїздки. Подайте її кнопкою нижче — і вона з'явиться тут. Поїздки, подані без входу в кабінет, сюди не потрапляють.</p>`;
  else list = cabAds.rides.map(x => {
    const id = String(x._id || ''), active = cabRideActive(x), drv = x.type !== 'passenger';
    const meta = [escapeHTML(rideDateText(x.date)), x.time ? escapeHTML(String(x.time)) : '', x.seats ? `${escapeHTML(String(x.seats))} ${drv ? 'місц.' : 'потр. місц.'}` : '', drv ? (x.price > 0 ? `${escapeHTML(String(x.price))} грн` : 'ціна договірна') : ''].filter(Boolean).join(' · ');
    const act = cabAds.confirm === id
      ? `<div class="cab-confirm"><b>Видалити поїздку?</b><span>Її більше не буде видно в «Попутниках».</span><div class="cab-row"><button type="button" class="cab-btn cab-btn-sm cab-btn-danger" data-act="ride-del-yes" data-id="${escapeHTML(id)}">Так, видалити</button><button type="button" class="cab-btn cab-btn-sm cab-btn-ghost" data-act="ride-del-no">Скасувати</button></div></div>`
      : `<div class="cab-ad-actions"><button type="button" class="cab-btn cab-btn-sm cab-btn-ghost" data-act="ride-del" data-id="${escapeHTML(id)}">Видалити</button></div>`;
    return `<div class="cab-ad${active ? '' : ' cab-ad-past'}">
      <div class="cab-ad-top"><span class="cab-ad-kind">${drv ? nxI('🚗', 'car') + ' Пропозиція водія' : nxI('🧍', 'user') + ' Запит пасажира'}</span><span class="cab-ad-st ${active ? 'cab-ad-st-on' : 'cab-ad-st-off'}">${active ? 'Опубліковано' : 'Минула'}</span></div>
      <b class="cab-ad-title">${escapeHTML(String(x.from || ''))} → ${escapeHTML(String(x.to || ''))}</b>
      <span class="cab-ad-meta">${meta}</span>
      ${x.comment ? `<span class="cab-ad-note">${nxI('💬', 'chat')} ${escapeHTML(String(x.comment))}</span>` : ''}
      ${act}
    </div>`;
  }).join('');
  return `
    <div class="cab-card cab-ads">
      <div class="cab-card-head">${nxI('🚗', 'car')} Попутники</div>
      ${list}
      ${cabBanned ? '' : newBtns}
    </div>`;
}

function cabSheetAdsCardHtml() {
  const st = cabAds.adsState;
  let list;
  if (st === 'loading' || st === 'idle') list = `<p class="cab-empty">Завантаження…</p>`;
  else if (st === 'auth') list = `<p class="cab-empty">Не вдалося підтвердити вхід. Вийдіть з кабінету й увійдіть знову.</p>`;
  else if (st === 'error') list = `<p class="cab-empty">Не вдалося завантажити оголошення. Перевірте інтернет.</p><button type="button" class="cab-btn cab-btn-sm" data-act="ads-reload">Спробувати ще раз</button>`;
  else if (!cabAds.ads.length) list = `<p class="cab-empty">Поки немає жодного. Подайте оголошення кнопкою нижче — тут буде видно, чи пройшло воно модерацію. Оголошення, подані без входу в кабінет, сюди не потрапляють.</p>`;
  else list = cabAds.ads.map(cabSheetAdHtml).join('');
  const btns = Object.keys(CAB_AD_KINDS).filter(k => CAB_AD_KINDS[k].form)
    .map(k => `<button type="button" class="cab-btn" data-act="ad-new" data-kind="${k}">${nxI(CAB_AD_KINDS[k].ico, CAB_AD_KINDS[k].i)} ${CAB_AD_KINDS[k].btn}</button>`).join('');
  return `
    <div class="cab-card cab-ads">
      <div class="cab-card-head">${nxI('📦', 'box')} Оголошення</div>
      ${list}
      ${cabBanned ? '' : `<span class="cab-ads-new-l">Подати нове:</span>
      <div class="cab-row cab-ads-new cab-ads-new4">${btns}</div>`}
    </div>`;
}
function cabAdPrice(a) {
  const p = String(a.price || '').trim();
  if (!p || p === '-') return '';
  return (a.kind === 'flea' || a.kind === 'job') && /^\d[\d\s.,]*$/.test(p) ? p + ' грн' : p;
}
function cabSheetAdHtml(a) {
  const k = CAB_AD_KINDS[a.kind] || { name: 'Оголошення', ico: '📦', i: 'box' };
  const st = CAB_AD_ST[a.state] || CAB_AD_ST.other;
  const id = String(a.id || ''), removed = a.state === 'removed';
  const kind = a.kind === 'lost' && a.sub ? (a.sub === 'Втрачено' ? nxI('❗', 'alert') + ' Втрачено' : nxI('🔍', 'search') + ' Знайдено') : `${nxI(k.ico, k.i)} ${k.name}`;
  const pill = st[1] || String(a.statusText || '').slice(0, 24) || 'Невідомо';
  const d = a.date ? new Date(a.date) : null;
  const when = d && !isNaN(d) ? 'Подано ' + d.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Kyiv' }) : '';
  const meta = [when, cabAdPrice(a), a.kind === 'job' || a.kind === 'promo' ? String(a.sub || '') : ''].filter(Boolean).map(escapeHTML).join(' · ');
  const photo = a.photo ? `<img class="cab-ad-ph" src="${escapeHTML(getDriveImageUrl(a.photo))}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
  const act = cabAds.confirm === id
    ? `<div class="cab-confirm"><b>Видалити оголошення?</b><span>${a.state === 'published' ? `Його більше не буде видно в розділі «${escapeHTML(k.name)}».` : 'Воно зникне з цього списку.'}</span><div class="cab-row"><button type="button" class="cab-btn cab-btn-sm cab-btn-danger" data-act="ad-del-yes" data-id="${escapeHTML(id)}">Так, видалити</button><button type="button" class="cab-btn cab-btn-sm cab-btn-ghost" data-act="ad-del-no">Скасувати</button></div></div>`
    : `<div class="cab-ad-actions"><button type="button" class="cab-btn cab-btn-sm cab-btn-ghost" data-act="${removed ? 'ad-del-yes' : 'ad-del'}" data-id="${escapeHTML(id)}">${removed ? 'Прибрати зі списку' : 'Видалити'}</button></div>`;
  return `<div class="cab-ad${removed || a.state === 'rejected' ? ' cab-ad-past' : ''}">
      <div class="cab-ad-top"><span class="cab-ad-kind">${kind}</span><span class="cab-ad-st ${st[0]}">${escapeHTML(pill)}</span></div>
      <div class="cab-ad-main">${photo}<div class="cab-ad-txt"><b class="cab-ad-title">${escapeHTML(String(a.title || '').trim() || 'Без назви')}</b>${meta ? `<span class="cab-ad-meta">${meta}</span>` : ''}</div></div>
      ${st[2] ? `<span class="cab-ad-note">${st[2]}</span>` : ''}
      ${act}
    </div>`;
}

async function cabAdsAction(act, btn) {
  if (act === 'ads-reload') return cabLoadAds();
  if (act === 'ride-new-driver' || act === 'ride-new-passenger') {
    if (BB_NEW) { bbNew(act.slice(9)); return; }
    openModalForm('custom-blabla-form', 'blabla-modal');
    document.getElementById('input-type').value = act === 'ride-new-driver' ? 'driver' : 'passenger';
    const nm = document.getElementById('input-name'); if (nm && !nm.value && cabUser) nm.value = cabName(cabUser).slice(0, 30);
    return;
  }
  if (act === 'ad-new') { cabAdNew(btn.dataset.kind); return; }
  if (act === 'ride-del' || act === 'ad-del') { cabAds.confirm = btn.dataset.id; renderCabinet(); return; }
  if (act === 'ride-del-no' || act === 'ad-del-no') { cabAds.confirm = ''; renderCabinet(); return; }
  if (act === 'ride-del-yes') return cabBusy(btn, async () => {
    const id = btn.dataset.id;
    try {
      const token = await cabUser.getIdToken();
      const r = await fetchWithTimeout(BLABLA_API + '/api/rides/' + encodeURIComponent(id), { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } }, 15000);
      if (!r.ok) throw new Error('HTTP ' + r.status);
    } catch (e) { showToast('❌ Не вдалося видалити поїздку. Спробуйте ще раз.', 'error'); return; }
    cabAds.rides = cabAds.rides.filter(x => String(x._id) !== id); cabAds.confirm = '';
    if (BB_NEW) { bbGone.add(id); bbAsk = ''; bbRender(); }
    renderCabinet();
    delete memoryDataCache['blabla_api']; loadBlaBlaCarData(); // список у «Попутниках» — одразу без неї
    showToast('Поїздку видалено', 'info');
  });
  if (act === 'ad-del-yes') return cabBusy(btn, async () => {
    const id = btn.dataset.id, ad = cabAds.ads.find(a => String(a.id) === id);
    try {
      const d = await cabScript({ formType: 'cabinet_delete_ad', idToken: await cabUser.getIdToken(), id });
      if (d.status !== 'ok' && d.status !== 'notfound') throw new Error(d.message || 'status ' + d.status);
    } catch (e) { logSectionError('видалення оголошення', e); showToast('❌ Не вдалося видалити оголошення. Спробуйте ще раз.', 'error'); return; }
    cabAds.ads = cabAds.ads.filter(a => String(a.id) !== id); cabAds.confirm = '';
    renderCabinet();
    const k = ad && CAB_AD_KINDS[ad.kind];
    if (k && ad.state === 'published') { delete memoryDataCache[k.cache]; try { k.reload(); } catch (e) {} } // розділ — одразу без нього
    showToast(ad && ad.state === 'removed' ? 'Прибрано зі списку' : 'Оголошення видалено', 'info');
  });
}

// === Заблоковані акаунти ===
// Хто зареєструвався, картки людей і саме блокування — у застосунку «Адмінка ВО», розділ «Учасники сайту»
// (до 15.12.2026 це була «Статистика» тут, у кабінеті адміністратора).
let cabBanned = false;
let cabAdmin = false; // адміністратор сайту (CABINET_ADMINS у скрипті): у «Квартплаті» йому видно «Докладніше» (kvartplata.js)
const CAB_DAY = 864e5;
const CAB_BANNED_NOTE = '<div class="cab-confirm cab-banned"><b>' + nxI('🚫', 'alert') + ' Акаунт заблоковано</b><span>Адміністратор заблокував цей акаунт: подавати з нього оголошення й поїздки не можна. Якщо це помилка — напишіть нам у Telegram <a href="https://t.me/vilnohirsk" target="_blank" rel="noopener">@vilnohirsk</a>.</span></div>';

function cabHelloState() { try { return JSON.parse(localStorage.getItem('cab_hello') || '{}') || {}; } catch (e) { return {}; } }
function cabSaveBanned() {
  if (!cabUser) return;
  const st = cabHelloState();
  if (st.uid !== cabUser.uid) return;
  st.banned = cabBanned;
  try { localStorage.setItem('cab_hello', JSON.stringify(st)); } catch (e) {}
}
// Новий вхід або вихід: «заблоковано» й «адміністратор» — з останньої відповіді скрипта для цього акаунта
function cabResetBanned(u) {
  const st = cabHelloState(), mine = !!(u && st.uid === u.uid);
  cabBanned = mine && !!st.banned;
  cabAdmin = mine && !!st.admin;
}
function cabIsAdmin() { return !!(cabUser && cabAdmin); }
// Відмітка візиту для статистики: не частіше ніж раз на 3 години з цього пристрою.
// force — людина сама відкрила кабінет: перепитуємо одразу (не частіше ніж раз на хвилину), щоб
// щойно заблокований побачив свій стан без 3-годинного очікування.
let cabHelloAt = 0;
async function cabHello(force) {
  const u = cabUser; if (!u) return;
  const st = cabHelloState();
  if (force ? Date.now() - cabHelloAt < 60 * 1000 : (st.uid === u.uid && st.admin !== undefined && Date.now() - (st.t || 0) < 3 * 3600 * 1000)) return;
  cabHelloAt = Date.now();
  try {
    const d = await cabScript({ formType: 'cabinet_hello', idToken: await u.getIdToken() });
    if (d.status !== 'ok' || cabUser !== u) return;
    cabBanned = !!d.banned; cabAdmin = !!d.admin;
    try { localStorage.setItem('cab_hello', JSON.stringify({ uid: u.uid, t: Date.now(), banned: cabBanned, admin: cabAdmin })); } catch (e) {}
    renderAccount();
    if (typeof kvOwner === 'function') kvOwner();
  } catch (e) { logSectionError('кабінет: відмітка візиту', e); }
}
// Перед видаленням акаунта: стерти e-mail та ім'я із записів статистики
async function cabBye() {
  try { await cabScript({ formType: 'cabinet_bye', idToken: await cabUser.getIdToken() }); } catch (e) { logSectionError('кабінет: видалення з таблиці', e); }
  if (typeof prForget === 'function') await prForget(); // …і зі звернень «Проблеми міста»
  try { localStorage.removeItem('cab_hello'); } catch (e) {}
}
// === Барахолка, Нерухомість і Знахідки — лише з входом у «Мій кабінет» ===
// Без входу кнопка «Додати оголошення» відкриває кабінет із підказкою, а щойно людина ввійде — форма відкривається
// сама. Скрипт сайту (Cabinet.gs, версія 7+) теж не прийме таке оголошення без входу — якщо у Властивостях скрипта
// CABINET_LOGIN_ONLY = flea,estate,lost.
const CAB_LOGIN_ONLY = { flea: true, estate: true, lost: true };
function cabAdNew(kind, ev) {
  if (ev) ev.stopPropagation();
  const k = CAB_AD_KINDS[kind];
  if (!k || !k.form) return;
  if (!CAB_LOGIN_ONLY[kind]) { openModalForm(k.form[0], k.form[1]); return; }
  cabWhenKnown(() => { if (cabUser) openModalForm(k.form[0], k.form[1]); else cabLoginFirst(kind); });
}
// Чи людина ввійшла, стає відомо не одразу: тим, хто вже входив на цьому пристрої, чекаємо бібліотеку входу (до 5 с)
function cabWhenKnown(cb) {
  if (cabKnown || cabState === 'error' || !cabAuthUsed()) { cb(); return; }
  ensureAuth();
  const t0 = Date.now();
  (function wait() { if (cabKnown || cabState === 'error' || Date.now() - t0 > 5000) cb(); else setTimeout(wait, 100); })();
}
function cabLoginFirst(kind) {
  const root = document.documentElement, k = CAB_AD_KINDS[kind];
  if (!root.classList.contains('tiles-mode')) { showToast(`🔐 ${k.name}: подати оголошення можна лише з входом у «Мій кабінет»`, 'info'); return; }
  cabAfter = kind;
  if (KB && root.classList.contains('cabinet-open')) { cabShowView('me'); return; } // «Подати оголошення» в самому кабінеті
  const fromSection = root.classList.contains('section-open') && !root.classList.contains('cabinet-open');
  openCabinet();
  // Відкрили з розділу — окремий крок в історії: «Назад» поверне в розділ, а не на головну
  if (fromSection) { try { history.pushState({ tileSection: 'cabinet', back: 'section' }, ''); } catch (e) {} }
  if (KB) cabShowView('me', fromSection); // одразу екран «Вхід»
}
// Щойно ввійшли — повернутися в розділ і відкрити форму, заради якої входили
function cabRunAfter() {
  const after = cabAfter, k = CAB_AD_KINDS[after];
  cabAfter = '';
  if (after === 'problems') cabBackThen(() => { if (cabUser && typeof prAfterLogin === 'function') prAfterLogin(); });
  else if (k && k.form) cabBackThen(() => { if (cabUser) openModalForm(k.form[0], k.form[1]); });
}
// Спершу — з кабінету назад у розділ, далі go. Чекаємо, поки браузер справді повернеться (popstate), а не якусь паузу: на повільному
// телефоні це довше, і новий крок ліг би поверх кабінету — після входу людина бачила б кабінет, а не форму
function cabBackThen(go) {
  if (!(history.state && history.state.back === 'section')) { setTimeout(go, 150); return; }
  let done = false;
  const next = () => { if (done) return; done = true; window.removeEventListener('popstate', next); setTimeout(go, 60); };
  window.addEventListener('popstate', next);
  setTimeout(next, 2000); // раптом браузер не скаже
  try { history.back(); } catch (e) { next(); }
}

// Заблокованому не даємо подати оголошення (сервер його все одно не прийме)
function cabBlockedSubmit() {
  if (!(cabUser && cabBanned)) return false;
  showToast('🚫 Ваш акаунт заблоковано: подавати оголошення не можна', 'error');
  return true;
}

const cabDayFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' });
function cabKyivDay(ms) { const p = {}; cabDayFmt.formatToParts(new Date(ms)).forEach(x => { p[x.type] = x.value; }); return `${p.year}-${p.month}-${p.day}`; }
function cabDdMm(ms) { const d = cabKyivDay(ms).split('-'); return `${d[2]}.${d[1]}`; }

function cabMsg(text, kind) {
  const m = document.getElementById('cab-msg');
  if (m) { m.textContent = text || ''; m.className = 'cab-msg' + (kind ? ' cab-msg-' + kind : ''); }
}
function cabError(e) {
  const code = (e && e.code) || '';
  const map = {
    'auth/invalid-email': 'Невірний формат e-mail.',
    'auth/missing-email': 'Вкажіть e-mail.',
    'auth/missing-password': 'Вкажіть пароль.',
    'auth/invalid-credential': 'Невірний e-mail або пароль.',
    'auth/invalid-login-credentials': 'Невірний e-mail або пароль.',
    'auth/wrong-password': 'Невірний e-mail або пароль.',
    'auth/user-not-found': 'Невірний e-mail або пароль.',
    'auth/email-already-in-use': 'Акаунт із таким e-mail уже є. Увійдіть або відновіть пароль.',
    'auth/weak-password': 'Пароль має бути щонайменше 6 символів.',
    'auth/too-many-requests': 'Забагато спроб. Спробуйте трохи пізніше.',
    'auth/network-request-failed': "Немає з'єднання з інтернетом.",
    'auth/popup-blocked': 'Браузер заблокував вікно входу Google. Дозвольте спливаючі вікна або увійдіть через e-mail.',
    'auth/unauthorized-domain': 'Вхід з цієї адреси ще не дозволено в налаштуваннях Firebase.',
    'auth/operation-not-allowed': 'Цей спосіб входу вимкнено.',
    'auth/user-disabled': 'Цей акаунт заблоковано. Напишіть нам у Telegram @vilnohirsk.',
    'auth/account-exists-with-different-credential': 'Цей e-mail уже зареєстровано іншим способом. Увійдіть через e-mail або Google — як реєструвались.',
    'auth/requires-recent-login': 'З міркувань безпеки увійдіть ще раз і повторіть.'
  };
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return '';
  return map[code] || ('Не вдалося. ' + (code ? '(' + code + ')' : 'Спробуйте ще раз.'));
}
async function cabBusy(btn, fn) {
  if (btn) { btn.disabled = true; btn.classList.add('is-busy'); }
  try { await fn(); } catch (e) { const t = cabError(e); if (t) cabMsg(t, 'err'); }
  finally { if (btn && btn.isConnected) { btn.disabled = false; btn.classList.remove('is-busy'); } }
}

async function cabAction(act, btn) {
  if (KB && kbAction(act, btn)) return;
  if (act === 'retry') { cabState = 'idle'; ensureAuth(); return; }
  if (act === 'view-push' || act === 'view-ads' || act === 'view-fav' || act === 'view-me' || act === 'view-support') { cabShowView(act.slice(5)); return; }
  if (act === 'sup-new') { supportOpen(); return; }
  if (act === 'view-problems') { if (typeof prOpenMine === 'function') prOpenMine(); return; } // «Проблеми міста»
  if (act === 'sup-reload') { cabSupLoad(); return; }
  if (act === 'sup-signin') { try { history.back(); } catch (e) { cabShowView('home'); } return; }
  if (/^(day|home|tr|fav|me)-/.test(act)) return cabMineAction(act, btn); // особисте — і без входу
  if (act.indexOf('ride-') === 0 || act.indexOf('ad-') === 0 || act === 'ads-reload') return cabAdsAction(act, btn);
  if (act.indexOf('push-') === 0) return cabPushAction(act, btn); // сповіщення — і без входу
  if (!cabAuth) return;
  if (act === 'mode-in' || act === 'mode-up') { cabMode = act === 'mode-up' ? 'up' : 'in'; renderCabinet(); return; }
  if (act === 'email-open') { cabEmailOpen = true; renderCabinet(); const e = document.getElementById('cab-email'); if (e) e.focus(); return; }
  if (act === 'google') return cabBusy(btn, async () => {
    const p = new firebase.auth.GoogleAuthProvider();
    p.setCustomParameters({ prompt: 'select_account' });
    await cabAuth.signInWithPopup(p);
    showToast('✅ Ви увійшли', 'success');
  });
  if (act === 'forgot') return cabBusy(btn, async () => {
    const email = ((document.getElementById('cab-email') || {}).value || '').trim();
    if (!email) { cabMsg('Впишіть e-mail у поле вище — надішлемо лист для відновлення пароля.', 'err'); return; }
    await cabAuth.sendPasswordResetEmail(email);
    cabMsg(`Якщо акаунт з ${email} існує, ми надіслали на нього лист для відновлення пароля. Перевірте й «Спам».`, 'ok');
  });
  if (act === 'signout') return cabBusy(btn, async () => { await cabAuth.signOut(); showToast('Ви вийшли з кабінету', 'info'); });
  if (act === 'resend') return cabBusy(btn, async () => { await cabUser.sendEmailVerification(); cabMsg('Лист надіслано ще раз. Перевірте й «Спам».', 'ok'); });
  if (act === 'reload') return cabBusy(btn, async () => {
    await cabUser.reload(); cabUser = cabAuth.currentUser; renderCabinet();
    if (cabUser && !cabUser.emailVerified) cabMsg('Ще не підтверджено. Відкрийте посилання з листа.', 'err');
  });
  if (act === 'delete') { cabConfirmDelete = true; renderCabinet(); return; }
  if (act === 'delete-no') { cabConfirmDelete = false; renderCabinet(); return; }
  if (act === 'delete-yes') return cabBusy(btn, async () => {
    try { await cabBye(); await cabUser.delete(); showToast('Акаунт видалено', 'info'); }
    catch (e) {
      if (e && e.code === 'auth/requires-recent-login') { await cabAuth.signOut(); showToast('З міркувань безпеки увійдіть ще раз і повторіть видалення', 'error'); return; }
      throw e;
    }
  });
}

async function cabSubmit(form) {
  const up = cabMode === 'up';
  const email = form.querySelector('#cab-email').value.trim(), pass = form.querySelector('#cab-pass').value;
  const nameEl = form.querySelector('#cab-name'), name = nameEl ? nameEl.value.trim() : '';
  if (up && !name) { cabMsg("Вкажіть ім'я.", 'err'); return; }
  if (!email) { cabMsg('Вкажіть e-mail.', 'err'); return; }
  if (pass.length < 6) { cabMsg('Пароль має бути щонайменше 6 символів.', 'err'); return; }
  const btn = form.querySelector('.cab-submit');
  await cabBusy(btn, async () => {
    if (up) {
      const cred = await cabAuth.createUserWithEmailAndPassword(email, pass);
      try { await cred.user.updateProfile({ displayName: name }); } catch (e) {}
      try { await cred.user.sendEmailVerification(); } catch (e) {}
      cabUser = cabAuth.currentUser; renderAccount();
      showToast('✅ Акаунт створено. Підтвердьте e-mail з листа', 'success');
    } else {
      await cabAuth.signInWithEmailAndPassword(email, pass);
      showToast('✅ Ви увійшли', 'success');
    }
  });
}

function openCabinet(ev, focus) {
  if (ev) ev.stopPropagation();
  const root = document.documentElement;
  if (!root.classList.contains('tiles-mode')) return;
  const fresh = !root.classList.contains('cabinet-open');
  root.classList.add('cabinet-open');
  if (fresh) { siteTitle('Мій кабінет'); siteStat('cabinet', 'cabinet'); }
  cabView = focus === 'push' ? 'push' : 'home';
  if (!root.classList.contains('section-open')) {
    root.classList.add('section-open');
    try { history.pushState(cabView === 'home' ? { tileSection: 'cabinet' } : { tileSection: 'cabinet', sub: cabView }, ''); } catch (e) {}
  }
  cabPushDraft = null; cabPushConfirmOff = false; // свіжий стан підписки при кожному відкритті
  const c = document.getElementById('cabinet'); if (c) c.scrollTop = 0;
  ensureAuth(); // бібліотека входу — щойно відкрили кабінет (тим, хто вже входив, — ще під час завантаження сторінки)
  if (cabUser) cabHello(true); // свіжий стан: чи не заблоковано
  if (KB && fresh) kbShown(); else renderCabinet();
}

function initCabinet() {
  if (!document.documentElement.classList.contains('tiles-mode')) return;
  const body = document.getElementById('cabinet-body');
  if (body) {
    body.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) cabAction(b.dataset.act, b); });
    body.addEventListener('submit', (e) => { e.preventDefault(); if (KB && kbSubmit(e.target)) return; if (e.target.id === 'cab-me-form') cabMeSave(e.target); else if (e.target.classList.contains('sup-th-form')) cabSupReply(e.target); else cabSubmit(e.target); });
    body.addEventListener('change', (e) => { if (e.target.matches('input[data-cat]')) cabPushToggle(e.target); });
    let homeTimer = null;
    body.addEventListener('input', (e) => {
      if (e.target.id === 'cab-home-q') { cabHomeQ = e.target.value; clearTimeout(homeTimer); homeTimer = setTimeout(cabHomeResults, 150); }
      else if (e.target.id === 'cab-me-phone') formatUAPhone(e.target);
    });
  }
  renderAccount();
  // Хто вже входив на цьому пристрої — підтягуємо вхід трохи згодом, щоб не гальмувати першу появу головної;
  // аватар з'явиться, щойно Firebase згадає людину. Решті бібліотека входу вантажиться, лише коли відкривають кабінет
  if (cabAuthUsed()) setTimeout(ensureAuth, 800);
  cabDeepLink();
  // Повернулися на вкладку — перевірити нові відповіді техпідтримки (не частіше ніж раз на 2 хв)
  document.addEventListener('visibilitychange', () => { if (!document.hidden && cabUser && Date.now() - cabSup.at > 120000) cabSupAuto(); });
}

// === ДРАГ-СВАЙП (ГОРТАННЯ МИШКОЮ НА ПК) ===
let isMouseDragging = false;
let startMouseX, startScrollLeft, activeSliderEl, originalSnap;
let hasDragged = false;

document.addEventListener('mousedown', (e) => {
  const slider = e.target.closest('.tabs-nav, .carousel-container');
  if (!slider) return;
  isMouseDragging = true;
  hasDragged = false;
  activeSliderEl = slider;
  startMouseX = e.pageX - slider.offsetLeft;
  startScrollLeft = slider.scrollLeft;
  
  activeSliderEl.style.cursor = 'grabbing';
  originalSnap = getComputedStyle(activeSliderEl).scrollSnapType;
  activeSliderEl.style.scrollSnapType = 'none'; 
});

document.addEventListener('mousemove', (e) => {
  if (!isMouseDragging || !activeSliderEl) return;
  const x = e.pageX - activeSliderEl.offsetLeft;
  const walk = (x - startMouseX) * 1.5;
  if (Math.abs(walk) > 5) {
      hasDragged = true;
      e.preventDefault(); 
  }
  activeSliderEl.scrollLeft = startScrollLeft - walk;
});

const stopDragging = () => {
  isMouseDragging = false;
  if (activeSliderEl) {
      activeSliderEl.style.cursor = '';
      activeSliderEl.style.scrollSnapType = originalSnap || '';
      activeSliderEl = null;
  }
};

document.addEventListener('mouseup', stopDragging);
document.addEventListener('mouseleave', stopDragging);

document.addEventListener('click', (e) => {
  if (hasDragged) { e.preventDefault(); e.stopPropagation(); hasDragged = false; }
}, true);

document.addEventListener('wheel', (e) => {
  const hScrollEl = e.target.closest('.tabs-nav, .carousel-container');
  if (hScrollEl) {
    const vScrollEl = e.target.closest('.alert-item');
    if (vScrollEl && vScrollEl.scrollHeight > vScrollEl.clientHeight) { return; }
    if (e.deltaY !== 0) { e.preventDefault(); hScrollEl.scrollLeft += e.deltaY; }
  }
}, { passive: false });

function getKyivNow(){ return new Date(new Date().toLocaleString("en-US",{timeZone:"Europe/Kyiv"})); }
// addDays — зсув у добах від сьогодні (1 — завтра)
function getKyivDateISO(addDays){ const n = getKyivNow(); if (addDays) { n.setHours(12, 0, 0, 0); n.setDate(n.getDate() + addDays); } return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0'); }
function getWeatherEmoji(code){ if(code === 0) return "☀️"; if(code <= 2) return "⛅"; if(code <= 3) return "☁️"; if(code <= 48) return "🌫️"; if(code <= 67) return "🌧️"; if(code <= 77) return "🌨️"; if(code <= 99) return "⛈️"; return "🌡️"; }

async function loadWeather(){
  const coords = [{name: 'Вільногірськ', lat: 48.48, lon: 34.02}, {name: 'Дніпро', lat: 48.45, lon: 34.98}]; let results = [];
  for(let c of coords){
    try {
      const d = await fetchCachedJson(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&current=temperature_2m,weather_code,wind_speed_10m&timezone=Europe%2FKyiv`, 'weather_'+c.name, 30);
      if (d && d.current) { results.push({ name: c.name, w: { temperature: d.current.temperature_2m, weathercode: d.current.weather_code, windspeed: d.current.wind_speed_10m } }); }
      else if (d && d.current_weather) { results.push({name: c.name, w: d.current_weather}); }
    } catch(e) { logSectionError('погода', e); invalidateRender('render_weather'); }
  }
  const container = document.getElementById("weather-container");
  if (!container) return;
  if (!dataChanged('render_weather', results)) return; // погода та сама — не перезапускаємо слайдер
  // Гасимо старий слайдер до будь-якого виходу: інакше при збої погоди
  // таймер лишався крутитись по вже видалених слайдах
  if (window.weatherInterval) { clearInterval(window.weatherInterval); window.weatherInterval = null; }
  if(results.length === 0) { container.innerHTML = '<div class="empty-msg" style="font-size:11px;">Дані погоди тимчасово недоступні ☁️</div>'; return; }
  const slidesHtml = results.map((item, index) => {
    const t = Math.round(item.w.temperature);
    return `<div class="weather-content ${index === 0 ? 'active' : ''}" style="width: 100%;"><div class="weather-city">${escapeHTML(item.name)}</div><div class="weather-temp-row"><span class="weather-icon">${getWeatherEmoji(item.w.weathercode)}</span><span class="weather-temp">${t}°C</span></div><div class="weather-wind"><span style="font-size:14px;">🌬️</span> ${Math.round(item.w.windspeed)} м/с</div></div>`;
  }).join("");
  const dotsHtml = results.length > 1
    ? `<div class="weather-dots">${results.map((_, i) => `<div class="weather-dot ${i === 0 ? 'active' : ''}"></div>`).join('')}</div>`
    : '';
  container.innerHTML = slidesHtml + dotsHtml;
  let currentIndex = 0;
  window.weatherInterval = setInterval(() => {
      if (!isPageVisible) return;
      const slides = container.querySelectorAll('.weather-content'); if(slides.length < 2) return;
      const dots = container.querySelectorAll('.weather-dot');
      slides[currentIndex].classList.remove('active'); if(dots[currentIndex]) dots[currentIndex].classList.remove('active');
      currentIndex = (currentIndex + 1) % slides.length;
      slides[currentIndex].classList.add('active'); if(dots[currentIndex]) dots[currentIndex].classList.add('active');
  }, 7000);
}

// Ціни на пальне АЗС «Укрнафта» — ручні дані з data/fuel.yaml
let currentFuelData = null; // збережені дані для збільшеного перегляду

// Дата біля цін. Бот пише у fuel.yaml день, на який мінфін опублікував ціни, а
// публікує той їх лише в будні десь о 13:30, тож зранку у файлі ще вчорашня дата
// (у вихідні — п'ятнична чи суботня). Ціни при цьому найсвіжіші, які взагалі є,
// тому з 00:00 за Києвом показуємо сьогоднішню дату — якщо ціни у файлі не старші
// за останній будній день. Бот відстав (ціни старші) чи auto: false (ціни ведуться
// вручну) — показуємо дату з файлу як є.
function fuelShownDate(data) {
  const raw = data.updated != null ? String(data.updated).trim() : '';
  const auto = String(data.auto == null ? '' : data.auto).trim().toLowerCase();
  if (['false', 'no', 'off', '0', 'ні', 'нi', 'нет', 'вимк', 'вимкнено'].includes(auto)) return raw;
  const m = raw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (!m) return raw;
  const fileDay = new Date(+m[3], +m[2] - 1, +m[1]);
  if (fileDay.getDate() !== +m[1] || fileDay.getMonth() !== +m[2] - 1) return raw; // 31.02 і подібне
  const now = getKyivNow();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const lastWorkday = new Date(today); // до цього дня мінфін уже мав опублікувати ціни
  do { lastWorkday.setDate(lastWorkday.getDate() - 1); } while (lastWorkday.getDay() === 0 || lastWorkday.getDay() === 6);
  if (fileDay >= today || fileDay < lastWorkday) return raw;
  return `${String(today.getDate()).padStart(2, '0')}.${String(today.getMonth() + 1).padStart(2, '0')}.${today.getFullYear()}`;
}
async function loadFuelData() {
  const host = document.getElementById('fuel-widget');
  if (!host) return;
  const divider = document.getElementById('fuel-divider');
  const hideFuel = () => { host.style.display = 'none'; if (divider) divider.style.display = 'none'; };
  if (!yamlReady('fuel', loadFuelData, hideFuel)) return; // немає парсера — ховаємо блок цін
  try {
    const res = await fetch('./data/fuel.yaml?v=' + Date.now());
    if (!res.ok) { hideFuel(); return; }
    const data = jsyaml.load(await res.text()) || {};
    const fuels = Array.isArray(data.fuels) ? data.fuels : [];
    if (data.show === false || fuels.length === 0) { hideFuel(); return; }

    const items = fuels.map(f => {
      if (!f) return '';
      const color = /^#[0-9a-f]{3,8}$/i.test(String(f.color || '')) ? f.color : '#00ff9c';
      const name = escapeHTML(String(f.name || ''));
      // Ціну ділимо на гривні та копійки (копійки — маленьким верхнім індексом)
      const raw = f.price != null ? String(f.price) : '—';
      let priceHtml;
      const pm = raw.match(/^(\d+)[.,](\d{1,2})$/);
      // Прихована дзеркальна копія копійок зліва центрує ціле число рівно під назвою
      // (копійки лишаються у потоці й не виходять за межі клітинки на вузьких екранах)
      if (pm) priceHtml = `<sup class="fuel-kop-ghost">${pm[2]}</sup>${pm[1]}<sup>${pm[2]}</sup>`; else priceHtml = escapeHTML(raw);
      // Назва пального — у кольорі, ціна — біла
      return `<div class="fuel-item"><span class="fuel-name" style="color:${color};">${name}</span><span class="fuel-price">${priceHtml}</span></div>`;
    }).join('');

    const shownDate = fuelShownDate(data);
    const updated = shownDate ? `<span class="fuel-updated">${escapeHTML(shownDate)}</span>` : '';
    // Зберігаємо дані для збільшеного перегляду (для людей зі слабким зором)
    currentFuelData = { fuels: fuels, updated: shownDate };
    // innerHTML лише при реальній зміні: інакше кожні 2 хв даремно перезбирали DOM і рвали виділення тексту
    if (dataChanged('render_fuel', currentFuelData)) {
      host.innerHTML = `<div class="fuel-head"><span class="fuel-title">⛽ Укрнафта <span style="font-weight:600;color:rgba(255,255,255,0.5);">грн/л</span></span>${updated}</div><div class="fuel-grid">${items}</div><div class="fuel-tap-hint">🔍 Збільшити</div>`;
    }
    host.style.display = 'block';
    host.style.cursor = 'pointer';
    host.onclick = openFuelModal;
    host.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openFuelModal(); } };
    host.setAttribute('role', 'button');
    host.setAttribute('tabindex', '0');
    host.setAttribute('aria-label', 'Збільшити ціни на пальне для кращої видимості');
    if (divider) divider.style.display = 'block';
  } catch (e) { logSectionError('ціни на пальне', e); invalidateRender('render_fuel'); hideFuel(); }
}

// === ЗБІЛЬШЕНИЙ ПЕРЕГЛЯД ЦІН НА ПАЛЬНЕ (для людей зі слабким зором) ===
function buildBigFuelPrice(raw) {
  const s = raw != null ? String(raw) : '—';
  const m = s.match(/^(\d+)[.,](\d{1,2})$/);
  if (m) return `<span style="font-size:38px;font-weight:900;">${escapeHTML(m[1])}</span><span style="font-size:25px;font-weight:800;">,${escapeHTML(m[2])}</span> <span style="font-size:20px;font-weight:700;color:rgba(255,255,255,0.55);">₴</span>`;
  return `<span style="font-size:34px;font-weight:900;">${escapeHTML(s)}</span>`;
}

function openFuelModal() {
  if (!currentFuelData || !Array.isArray(currentFuelData.fuels)) return;
  const fuels = currentFuelData.fuels.filter(f => f && f.name != null && String(f.name).trim() !== '');
  if (!fuels.length) return;
  const modalId = 'fuel-zoom-modal';
  const old = document.getElementById(modalId);
  if (old) old.remove();

  const rows = fuels.map(f => {
    const color = /^#[0-9a-f]{3,8}$/i.test(String(f.color || '')) ? f.color : '#00ff9c';
    if (NX) return `<div class="nb-fuel" style="--rgb:${secTabRgb(color)}"><b>${escapeHTML(String(f.name))}</b><span>${buildBigFuelPrice(f.price)}</span></div>`;
    return `<div style="display:flex;align-items:center;justify-content:space-between;gap:14px;padding:16px 18px;border-radius:16px;background:rgba(0,0,0,0.28);border:1px solid ${color}55;margin-bottom:12px;box-shadow:0 4px 12px rgba(0,0,0,0.25);">`
      + `<span style="font-size:32px;font-weight:900;color:${color};line-height:1;letter-spacing:0.5px;">${escapeHTML(String(f.name))}</span>`
      + `<span style="color:#fff;line-height:1;font-variant-numeric:tabular-nums;white-space:nowrap;">${buildBigFuelPrice(f.price)}</span>`
      + `</div>`;
  }).join('');

  const upd = currentFuelData.updated ? `<div style="text-align:center;font-size:13px;color:rgba(255,255,255,0.55);font-weight:600;margin-bottom:16px;">на ${escapeHTML(String(currentFuelData.updated))}</div>` : '';

  const modal = document.createElement('div');
  modal.id = modalId;
  modal.className = 'custom-modal-overlay active';
  modal.onclick = (e) => { if (e.target.id === modalId) closeFuelModal(); };
  modal.innerHTML = `
    <div class="custom-modal-box" onclick="event.stopPropagation()" style="max-width:430px;">
      <div class="close-modal-btn" onclick="closeFuelModal()" style="width:42px;height:42px;font-size:28px;">&times;</div>
      <h3 class="form-title" style="color:#ffcc00;margin-bottom:4px;font-size:19px;padding-right:30px;">⛽ Ціни на пальне</h3>
      ${NX ? `<p class="nb-fuel-sub">«Укрнафта» · грн/л${currentFuelData.updated ? ' · на ' + escapeHTML(String(currentFuelData.updated)) : ''}</p>` : `<div style="text-align:center;font-size:14px;color:rgba(255,255,255,0.7);font-weight:700;margin-bottom:16px;">«Укрнафта» · грн/л</div>
      ${upd}`}
      <div>${rows}</div>
    </div>`;
  if (NX) nxWin(modal, '255,204,0', 'fuel');
  document.body.appendChild(modal);
  document.body.style.overflow = 'hidden';
  siteTitle('Ціни на пальне'); siteStat('fuel', 'window');
}

function closeFuelModal() {
  const m = document.getElementById('fuel-zoom-modal');
  if (m) { m.remove(); siteTitleBack(); }
  if (!document.querySelector('.custom-modal-overlay.active') && !document.querySelector('.image-modal.active')) {
    document.body.style.overflow = '';
  }
}

// === ГРАФІК ВІДКЛЮЧЕНЬ СВІТЛА — дані з data/svitlo.yaml ===
let currentSvitloData = null;
// Коли вийшов графік на завтра, сьогоднішній лишається до кінця доби: GitHub (робота svitlo-today)
// зберігає попередній графік у data/svitlo-prev.yaml, а сайт показує обидва дні. Опівночі
// завтрашній стає сьогоднішнім, а вчорашній зникає сам.
let svitloPrevData = null;
let svitloModalDay = null; // вкладка у вікні, коли днів два: 'today' | 'next'
function svitloParse(data) {
  if (!data || data.show === false) return null;
  const providers = (Array.isArray(data.providers) ? data.providers : []).filter(p => p && p.name != null);
  if (!providers.length) return null;
  // «Чистий» день: у жодній черзі жодного постачальника немає відключень.
  const noOutages = !providers.some(p => Array.isArray(p.queues) && p.queues.some(q => q && Array.isArray(q.slots) && q.slots.filter(Boolean).length > 0));
  return { providers: providers, updated: data.updated || '', revised: data.revised || '', noOutages: noOutages };
}
// Графік на сьогодні: сам svitlo.yaml або, якщо там уже завтрашній, — збережений сьогоднішній
function svitloTodayData() {
  const d = currentSvitloData, p = svitloPrevData;
  if (!d) return null;
  const off = svitloDayOffset(d.updated);
  if (off === 0) return d;
  if (off === 1 && p && svitloDayOffset(p.updated) === 0) return p;
  return null;
}
// Завтрашній графік — коли сьогоднішній береться зі збереженого (тобто днів два)
function svitloNextData() { const t = svitloTodayData(); return t && t !== currentSvitloData ? currentSvitloData : null; }
// Стан черги на завтра (для рядка «Завтра з 10:00»)
function svitloNextState(next) {
  const nm = next ? svitloMyQueue(next) : null;
  return nm ? svitloQueueState(svitloWithExtra(nm.id, nm.slots, svitloDayOffset(next.updated)), svitloDayOffset(next.updated)) : null;
}
function svitloNextText(nst) {
  if (!nst) return 'Є графік на завтра';
  return nst.kind === 'ahead' ? `Завтра з ${svitloClock(nst.first)}` : nst.kind === 'clear' ? 'Завтра без відключень' : 'Є графік на завтра';
}
// Коротко про сьогодні — для смуги, поки світиться «Новий графік на завтра»
function svitloTodayShort(st, dateStr) {
  if (st.kind === 'clear') return 'Сьогодні відключень немає';
  const s = svitloStateText(st, dateStr).short;
  return 'Сьогодні: ' + s.charAt(0).toLowerCase() + s.slice(1);
}
function svitloColor(p) { return /^#[0-9a-f]{3,8}$/i.test(String((p && p.color) || '')) ? p.color : '#ffcc00'; }
// Де подивитися свою чергу за адресою (кнопка «Знайти свою чергу»).
// Спершу — поле url з svitlo.yaml, інакше — за назвою (ЦЕК / ДТЕК).
// ЦЕК — наша картинка з адресами: список на сайті ЦЕК не оновлюють. Змінилися черги —
// досить замінити файл img/cherhy-cek.jpg новою картинкою з тією самою назвою.
function svitloDocUrl(p) {
  if (p && typeof p.url === 'string' && /^https?:\/\//i.test(p.url)) return p.url;
  const n = String((p && p.name) || '').toUpperCase();
  if (n.includes('ЦЕК')) return '/img/cherhy-cek.jpg';
  if (n.includes('ДТЕК')) return 'https://www.dtek-dnem.com.ua/ua/shutdowns';
  return '';
}
// Картинку показуємо тут же, на весь екран (її можна збільшити), сайт постачальника — у новій вкладці
function svitloDocAttrs(url) {
  const pic = /\.(jpe?g|png|webp)$/i.test(url);
  return `href="${escapeHTML(url)}" target="_blank" rel="noopener"${pic ? ' onclick="openImageModal(this.href, 0, event); return false"' : ''}`;
}
// Зсув дати графіка (updated, ДД.ММ.РРРР) від поточної доби за Києвом:
// 0 — сьогодні, 1 — завтра, від'ємне — графік на минулий день, null — дати немає.
function svitloDayOffset(dateStr) {
  const m = String(dateStr || '').match(/^\s*(\d{1,2})\.(\d{1,2})\.(\d{4})\s*$/);
  if (!m) return null;
  const d = new Date(+m[3], +m[2] - 1, +m[1]);
  if (isNaN(d.getTime())) return null;
  const today = getKyivNow(); today.setHours(0, 0, 0, 0); // доба — за Києвом, як і весь сайт
  return Math.round((d.getTime() - today.getTime()) / 86400000);
}
// «Сьогодні» / «Завтра» / '' — залежно від дати графіка щодо поточної доби.
function svitloDayWord(dateStr) {
  const off = svitloDayOffset(dateStr);
  return off === 0 ? 'Сьогодні' : off === 1 ? 'Завтра' : '';
}
// «ДД.ММ» з дати графіка
function svitloDdMm(dateStr) {
  const m = String(dateStr || '').match(/(\d{1,2})\.(\d{1,2})/);
  return m ? m[1].padStart(2, '0') + '.' + m[2].padStart(2, '0') : '';
}
// Заголовок «чистого» дня: «✅ Сьогодні/Завтра відключень немає» або «✅ Відключень немає».
function svitloOkTitle(dateStr) {
  const w = svitloDayWord(dateStr);
  return w ? `✅ ${w} відключень немає` : '✅ Відключень немає';
}

// «Оновлено о …» на згорнутій плашці: якщо дата в revised та сама, що й у графіку
// (updated), лишаємо тільки час — щоб рядок не переносився у вузькій колонці.
// Повністю (з датою) — у вікні графіка.
function svitloRevShort(revised, updated) {
  const r = String(revised || '').trim();
  const m = r.match(/^(\d{1,2}:\d{2})\s+(\d{1,2}\.\d{1,2}\.\d{4})$/);
  return (m && m[2] === String(updated || '').trim()) ? m[1] : r;
}

// === «Розумний» графік: своя черга ===
// Людина обирає свою чергу серед тих, що є в svitlo.yaml (тобто лише черги Вільногірська),
// і сайт сам рахує за київським часом, чи є зараз світло, до котрої години і скільки лишилось.
// Вибір пам'ятає браузер (localStorage) — нікуди не надсилається.
const SVITLO_QUEUE_KEY = 'svitlo_queue';
function svitloQueueId(p, q) { return String(p.name) + '|' + String(q.queue); }
function getSvitloChoice() { try { return localStorage.getItem(SVITLO_QUEUE_KEY) || ''; } catch (e) { return ''; } }
function setSvitloChoice(id) { try { if (id) localStorage.setItem(SVITLO_QUEUE_KEY, id); else localStorage.removeItem(SVITLO_QUEUE_KEY); } catch (e) {} pushQueueSync(); }

// Обрана черга (чи інша — за id), якщо вона є в поточному графіку: { id, queue, slots }
function svitloMyQueue(data, id = getSvitloChoice()) {
  if (!id || !data || !Array.isArray(data.providers)) return null;
  for (const p of data.providers) {
    for (const q of (Array.isArray(p.queues) ? p.queues : [])) {
      if (q && q.queue != null && svitloQueueId(p, q) === id) {
        return { id: id, queue: String(q.queue), slots: (Array.isArray(q.slots) ? q.slots : []).filter(Boolean) };
      }
    }
  }
  return null;
}

// «08:00-11:00» → [480, 660] (хвилини доби). Між часами може бути будь-що: «-», «–», « до ».
// «…-24:00» і перехід через північ («22:00-02:00») — до кінця доби.
function svitloSlotRange(s) {
  const m = String(s).match(/(\d{1,2})[:.](\d{2})\D+?(\d{1,2})[:.](\d{2})/);
  if (!m || +m[2] > 59 || +m[4] > 59) return null;
  const a = +m[1] * 60 + +m[2];
  let b = +m[3] * 60 + +m[4];
  if (a >= 1440 || b > 1440) return null;
  if (b <= a) b = 1440;
  return [a, b];
}
function svitloClock(min) { return min >= 1440 ? '24:00' : String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0'); }
function svitloDur(min) {
  min = Math.max(1, Math.round(min));
  const h = Math.floor(min / 60), m = min % 60;
  return h ? (m ? `${h} год ${m} хв` : `${h} год`) : `${m} хв`;
}
function svitloNowMin() { const n = getKyivNow(); return n.getHours() * 60 + n.getMinutes() + n.getSeconds() / 60; }

// === Екстрені відключення ===
// Поки вони діють, графіки не діють — і сайт їх не показує. Хто й відколи — каже сервер «Адмінки ВО» (після допису
// «Екстрені» в каналі), у тій самій відповіді, що й затримки електричок (loadServerDelays, раз на 2 хв):
// { cek: { since, until }, dtek: {…} }. Скасували — поля вже немає. Сервер не відповів — лишається останнє відоме,
// але не довше until; невідомо нічого — графік, як завжди.
let svitloEmergency = null;
function svitloEmergencySet(e) {
  e = e && typeof e === 'object' ? e : null;
  if (JSON.stringify(e) === JSON.stringify(svitloEmergency)) return;
  svitloEmergency = e; renderSvitloAll();
}
// Екстрені в цього постачальника просто зараз: { since } або null
function svitloEmergencyOf(name) {
  const n = String(name || '').toUpperCase(), k = n.includes('ДТЕК') ? 'dtek' : n.includes('ЦЕК') ? 'cek' : '';
  const e = k && svitloEmergency ? svitloEmergency[k] : null;
  return e && e.until > Date.now() ? e : null;
}
// Для своєї черги (id «ЦЕК|2.2») — лише її постачальник; черги не обрано — будь-який: { who: 'ЦЕК і ДТЕК', since: 'з 20:02' } або null
function svitloEmergencyNow(id = getSvitloChoice()) {
  const names = id ? [id.split('|')[0]] : ['ЦЕК', 'ДТЕК'];
  const on = names.filter(svitloEmergencyOf);
  if (!on.length) return null;
  const first = Math.min.apply(null, on.map(n => svitloEmergencyOf(n).since));
  const at = new Date(new Date(first).toLocaleString('en-US', { timeZone: 'Europe/Kyiv' })), today = getKyivNow();
  const two = v => String(v).padStart(2, '0');
  return { who: on.join(' і '), since: `з ${at.toDateString() === today.toDateString() ? '' : `${two(at.getDate())}.${two(at.getMonth() + 1)}, `}${two(at.getHours())}:${two(at.getMinutes())}` };
}

// === Додаткові відключення ===
// ЦЕК додає їх понад графік. На сайті вони окремо — оранжевою плашкою під лампочкою, а графік, список і шкала доби лишаються,
// як опубліковано. Лампочка ж, лінії під чергами, плитка й кабінет знають і про них: інакше о 20:40 горіло б «Світло є».
// Каже сервер «Адмінки ВО» (після допису «Додаткові» в каналі) — у тій самій відповіді, що й екстрені:
// [{ queue: '2.2', day: 'ДД.ММ.РРРР', from, to — хвилини того дня, at — коли вийшло, longer — «подовжена до», over — уже минуло }].
// Вийшов новий графік ЦЕК чи допис видалили — їх уже немає.
let svitloExtra = [];
function svitloExtraSet(list) {
  list = Array.isArray(list) ? list.filter(x => x && x.queue && x.day) : [];
  if (JSON.stringify(list) === JSON.stringify(svitloExtra)) return;
  svitloExtra = list; renderSvitloAll();
}
// Додаткове для черги id на добу off (0 — сьогодні), у хвилинах цієї доби (понад 1440 — уже наступна); slots — її графік,
// nextSlots — на наступну добу, якщо він є: [{ a, b, open, longer, since, sure, over }]
//   open   — «з 07:15», а до котрої — не сказано. Майже завжди це означає, що планове відключення почнеться раніше (8.12.2026:
//            «з 07:15», а за графіком — з 08:00), тож b — його початок; планового найближчі 4 години немає — b невідомо (null);
//   longer — «подовжена до 22:00»: від кінця того відключення, яке подовжили (sure), а такого не видно — відколи написали;
//   since  — сказано лише, до котрої; over — уже минуло (для підпису під шкалою).
// Те, що вже є в самому графіку, — не додаткове
function svitloExtraOn(id, slots, off, nextSlots) {
  const own = String(id || '').split('|'), day = off > 0 ? off : 0;
  if (!svitloExtra.length || off < 0 || !own[0].toUpperCase().includes('ЦЕК')) return [];
  const plan = svitloQueueState(slots || [], 1).merged.slice();
  if (nextSlots) svitloQueueState(nextSlots, 1).merged.forEach(r => plan.push([r[0] + 1440, r[1] + 1440]));
  const start = getKyivNow(), now = svitloNowMin(), longer = [];
  start.setHours(0, 0, 0, 0);
  let out = [];
  svitloExtra.forEach(x => {
    const n = svitloDayOffset(x.day), k = (n - day) * 1440;
    if (n == null || String(x.queue) !== own[1]) return;
    const said = Math.max(k, Math.round((new Date(new Date(x.at).toLocaleString('en-US', { timeZone: 'Europe/Kyiv' })) - start) / 60000) - day * 1440);
    const e = { a: x.from == null ? said : x.from + k, b: x.to == null ? null : x.to + k, over: !!x.over };
    if (x.longer) { e.longer = true; longer.push(e); } else { if (x.from == null) e.since = true; out.push(e); }
  });
  longer.forEach(e => {
    const open = out.find(o => o.b == null && o.a < e.b);
    if (open) { open.b = e.b; open.over = e.over; return; }
    if (plan.some(r => r[0] < e.b && e.b <= r[1])) return;
    const ends = plan.map(r => r[1]).concat(out.map(o => o.b)).filter(v => v != null && v <= e.b && v > e.a - 60);
    if (ends.length) { e.a = Math.max.apply(null, ends); e.sure = true; }
    const same = out.find(o => o.b === e.a); // подовжили саме додаткове — одна плашка на обидва
    if (same) { same.b = e.b; same.over = e.over; } else out.push(e);
  });
  out.forEach(e => {
    if (e.b != null) return;
    const r = plan.find(r => r[0] >= e.a && r[0] - e.a <= 240);
    e.open = true; if (r) e.b = r[0];
  });
  out = out.filter(e => e.a < (day ? 1440 : 2880) && (e.b == null ? e.a >= 0 : e.b > 0)
    && !plan.some(r => r[0] <= e.a && (e.b == null ? e.a < r[1] : e.b <= r[1]))).sort((x, y) => x.a - y.a);
  out.forEach(e => { if (!day && e.b != null && now >= e.b) e.over = true; });
  return out.reduce((list, e) => {
    const p = list[list.length - 1];
    if (p && p.b != null && e.b != null && e.a <= p.b && p.over === e.over && !p.open && !e.open && !p.longer && !e.longer) p.b = Math.max(p.b, e.b); else list.push(e);
    return list;
  }, []);
}
// Графіка на сьогодні на сайті немає (ще вчорашній чи вже лише завтрашній), а додаткове на сьогодні є — теж показуємо, зі словом «сьогодні»
function svitloExtraBlind(id) {
  if (!currentSvitloData || !svitloDayOffset(currentSvitloData.updated) || svitloTodayData()) return [];
  return svitloExtraOn(id, [], 0).filter(e => e.a < 1440 && !e.over).map(e => Object.assign(e, { word: ' сьогодні' }));
}
// Плитка, коли своєї черги не обрано: у яких чергах є додаткове
function svitloExtraNames(d, off) {
  const out = [];
  (d.providers || []).forEach(p => (Array.isArray(p.queues) ? p.queues : []).forEach(q => {
    if (!q || q.queue == null) return;
    const id = svitloQueueId(p, q), slots = (Array.isArray(q.slots) ? q.slots : []).filter(Boolean);
    if (svitloExtraBlind(id).concat(svitloExtraOn(id, slots, off)).some(e => !e.over)) out.push(escapeHTML(String(q.queue)));
  }));
  return out.length ? `<b class="th-bd-ex">додатково — ${out.length > 2 ? `${out.length} ${pluralUk(out.length, 'черга', 'черги', 'черг')}` : out.join(', ')}</b>` : '';
}
// Години черги на добу off разом із додатковими — для лампочки, плитки й кабінету. Графік не розібрати чи він учорашній — як є
function svitloWithExtra(id, slots, off, nextSlots) {
  if (off < 0 || (slots.length && !slots.some(svitloSlotRange))) return slots;
  return slots.concat(svitloExtraOn(id, slots, off, nextSlots).filter(e => e.b > 0 && e.a < 1440)
    .map(e => svitloClock(Math.max(0, e.a)) + '-' + svitloClock(Math.min(1440, e.b))));
}
// Години «20:00 – 23:00», «з 07:15», «до 22:00»; dash — що між годинами
function svitloExtraTime(e, dash) {
  const a = svitloClock((e.a + 1440) % 1440), b = e.b == null ? '' : svitloClock((e.b - 1) % 1440 + 1);
  return e.open ? `з\u00a0${a}` : e.longer || e.since || e.a < 0 ? `до\u00a0${b}` : a + dash + b;
}
// «Буде світло» зі списку «що далі» — без годин додаткового: про нього вже каже плашка, а світла тоді не буде
function svitloExtraCut(list, ex) {
  return ex.reduce((ps, e) => ps.reduce((out, p) => {
    const b = e.b != null ? e.b : e.a >= p.a && e.a < p.b ? p.b : e.a; // до котрої, невідомо — до наступного планового
    if (!p.on || b <= p.a || e.a >= p.b) return out.concat(p);
    if (e.a > p.a) out.push({ a: p.a, b: e.a, on: true });
    if (b < p.b) out.push({ a: b, b: p.b, on: true });
    return out;
  }, []), list);
}
// Плашка. who — чия вона («черга 2.2»), коли своєї черги не обрано; інакше праворуч — скільки ще без світла, а вимкнули — «зараз»
function svitloExtraHtml(e, now, who) {
  const on = !who && now != null && e.b != null && now >= e.a && now < e.b;
  const dur = e.b == null || e.open || e.since || e.a < 0 || (e.longer && !e.sure) ? '' : `${e.longer ? '+' : ''}${svitloDur(e.b - e.a)}<br>без світла`;
  const side = who || (on ? 'зараз' : dur);
  return `<div class="svb-ex${on ? ' svb-ex-now' : ''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M13.2 2.8 5 13.6h5.6L9.4 21.2l8.6-11.4h-5.8z"/></svg>`
    + `<div><small>${e.longer ? 'Відключення подовжено' : 'Додаткове відключення'}${e.word || (e.a >= 1440 ? ' завтра' : '')}</small><b>${svitloExtraTime(e, '&nbsp;–&nbsp;')}</b></div>${side ? `<span>${side}</span>` : ''}</div>`;
}

// Стан черги зараз:
//   off   — світла немає до until;   on — світло є, вимкнуть о next;   done — сьогодні відключень більше не буде;
//   clear — відключень немає;   ahead — графік на завтра (first — перше відключення);
//   stale — графік на минулий день;   unknown — час записано так, що його не розібрати (показуємо як є).
function svitloQueueState(slots, dayOffset) {
  const iv = slots.map(svitloSlotRange).filter(Boolean).sort((x, y) => x[0] - y[0]);
  const merged = []; // суміжні й накладені інтервали — одне відключення
  iv.forEach(r => { const last = merged[merged.length - 1]; if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]); else merged.push([r[0], r[1]]); });
  const total = merged.reduce((s, r) => s + r[1] - r[0], 0);
  const base = { merged: merged, total: total, dayOffset: dayOffset };
  if (dayOffset != null && dayOffset < 0) return Object.assign({ kind: 'stale' }, base);
  if (slots.length && !iv.length) return Object.assign({ kind: 'unknown' }, base);
  if (dayOffset != null && dayOffset > 0) return Object.assign(merged.length ? { kind: 'ahead', first: merged[0][0] } : { kind: 'clear' }, base);
  if (!merged.length) return Object.assign({ kind: 'clear' }, base);
  const now = svitloNowMin();
  for (const r of merged) {
    if (now >= r[0] && now < r[1]) return Object.assign({ kind: 'off', until: r[1], left: r[1] - now, now: now }, base);
    if (now < r[0]) return Object.assign({ kind: 'on', next: r[0], left: r[0] - now, now: now }, base);
  }
  return Object.assign({ kind: 'done', now: now }, base);
}

// Тексти стану: title; when + left (коли й через скільки) — у вікні двома рядками, на смузі — sub одним;
// short — на плитці; cls — колір
function svitloStateText(st, dateStr) {
  const ddmm = svitloDdMm(dateStr);
  const later = st.dayOffset === 1 ? 'завтра' : `на ${ddmm}`;
  let t;
  switch (st.kind) {
    case 'off': t = { cls: 'off', ico: '🕯️', title: 'Світла немає', when: `Увімкнуть о ${svitloClock(st.until)}`, left: `через ${svitloDur(st.left)}`, short: `Світла немає до ${svitloClock(st.until)}` }; break;
    case 'on': t = { cls: 'on', ico: '💡', title: 'Світло є', when: `Вимкнуть о ${svitloClock(st.next)}`, left: `через ${svitloDur(st.left)}`, short: `Світло є до ${svitloClock(st.next)}` }; break;
    case 'done': t = { cls: 'on', ico: '💡', title: 'Світло є', when: 'Сьогодні відключень більше немає', short: 'Світло є до кінця дня' }; break;
    case 'clear': {
      const w = st.dayOffset > 0 ? (st.dayOffset === 1 ? 'Завтра' : `На ${ddmm}`) : 'Сьогодні';
      t = { cls: 'ok', ico: '✅', title: 'Відключень немає', when: `${w} світло має бути цілий день`, short: `${w} без відключень` }; break;
    }
    case 'ahead': t = { cls: 'next', ico: '🗓️', title: st.dayOffset === 1 ? 'Графік на завтра' : `Графік на ${ddmm}`, when: `Перше відключення ${later} о ${svitloClock(st.first)}`, short: `${later === 'завтра' ? 'Завтра' : 'На ' + ddmm} з ${svitloClock(st.first)}` }; break;
    case 'unknown': t = { cls: 'next', ico: '💡', title: 'Є відключення', when: 'Час — у списку нижче', short: 'Є відключення' }; break;
    default: t = { cls: 'stale', ico: '⏳', title: `Графік на ${ddmm}`, when: 'Новий графік ще не опублікували', short: `Графік на ${ddmm}` };
  }
  t.left = t.left || '';
  t.sub = t.left ? `${t.when} · ${t.left}` : t.when;
  return t;
}

// Графік відключень — смуга на всю ширину під датою й погодою: показується завжди,
// коли у svitlo.yaml show: true — і з відключеннями, і без них (тоді смуга зелена:
// «✅ Відключень немає»).
// Якщо людина обрала свою чергу — смуга пише стан саме її черги з відліком часу.
// === Оновлений графік має бути помітним ===
// Браузер пам'ятає, який графік людина вже переглядала (відкривала вікно). Якщо графік змінили
// (інший час у чергах) або вийшов графік на нову дату — смуга й плитка світяться
// «Графік змінено о …» / «Новий графік на …», доки людина не відкриє вікно. У вікні — що саме змінилось.
const SVITLO_SEEN_KEY = 'svitlo_seen';
let svitloModalBase = null; // що людина бачила до відкриття вікна (для позначок «змінено»)
function svitloSnapshot(d) {
  const slots = {};
  d.providers.forEach(p => (Array.isArray(p.queues) ? p.queues : []).forEach(q => {
    if (q && q.queue != null) slots[svitloQueueId(p, q)] = (Array.isArray(q.slots) ? q.slots : []).filter(Boolean).map(String).join(', ');
  }));
  return { updated: String(d.updated || ''), slots: slots };
}
function svitloSnapSig(snap) { return snap.updated + '#' + JSON.stringify(snap.slots); }
function getSvitloSeen() { try { const v = JSON.parse(localStorage.getItem(SVITLO_SEEN_KEY) || 'null'); return v && typeof v.slots === 'object' ? v : null; } catch (e) { return null; } }
// opened — людина справді відкривала вікно з цим графіком (а не просто зайшла на сайт уперше)
function setSvitloSeen(snap, opened) { try { localStorage.setItem(SVITLO_SEEN_KEY, JSON.stringify(Object.assign({}, snap, { opened: !!opened }))); } catch (e) {} }
// Чого людина ще не бачила: null — нічого; { kind: 'changed' | 'new', changed: { id: як було }, unknown? }
// Графік із позначкою revised («змінено о …») підсвічується й тоді, коли людина його ще не відкривала —
// навіть якщо зайшла вперше вже після зміни (тоді невідомо, що саме змінилось: unknown).
function svitloUnseen(d, base) {
  if (!d) return null;
  const own = SV_NEW ? svitloOwnId(base) : '';
  if (own) return svitloUnseenOwn(d, base, own);
  const revisedNotOpened = !!d.revised && !(base && base.opened);
  if (!base) return revisedNotOpened ? { kind: 'changed', changed: {}, unknown: true } : null;
  const cur = svitloSnapshot(d);
  if (svitloSnapSig(base) === svitloSnapSig(cur)) return revisedNotOpened ? { kind: 'changed', changed: {}, unknown: true } : null;
  if (base.updated !== cur.updated) return { kind: 'new', changed: {} };
  const changed = {};
  Object.keys(cur.slots).forEach(id => { if (base.slots[id] !== cur.slots[id]) changed[id] = base.slots[id] === undefined ? null : base.slots[id]; });
  return { kind: 'changed', changed: changed };
}
// Обрана черга, якщо вона справді є в котромусь із графіків ('' — не обрано, «Усі черги» чи такої вже немає)
function svitloOwnId(base) {
  const id = getSvitloChoice();
  return id && (svitloMyQueue(currentSvitloData, id) || svitloMyQueue(svitloPrevData, id) || (base && base.slots[id] !== undefined)) ? id : '';
}
// Своя черга обрана — новина лише про неї, як і в сповіщеннях (Notify.gs): інші черги змінились — мовчимо; її графіка
// ще немає (ДТЕК викладає пізніше за ЦЕК) — теж, а щойно з'явиться — для неї це новий графік, а не «змінено»
function svitloUnseenOwn(d, base, id) {
  const now = svitloSnapshot(d).slots[id];
  if (now === undefined || !base) return null;
  if (base.updated !== String(d.updated || '') || base.slots[id] === undefined) return { kind: 'new', changed: {} };
  return base.slots[id] === now ? null : { kind: 'changed', changed: { [id]: base.slots[id] } };
}
// «Усі черги» — свідомий вибір (так само в кабінеті, js/kabinet.js), а не «ще не обрано»
function svitloAllQ() { try { return !getSvitloChoice() && localStorage.getItem('svitlo_all') === '1'; } catch (e) { return false; } }
// Коли графік оновили: «о 13:05», учора — «вчора о 22:49», раніше — «26.12 о 22:49»; запис інший — як є
function svitloRevWhen(revised) {
  const r = String(revised || '').trim(), m = r.match(/^(\d{1,2}:\d{2})\s+(\d{1,2}\.\d{1,2}\.\d{4})$/);
  if (!m) return r ? 'о ' + r : '';
  const off = svitloDayOffset(m[2]);
  return (off === 0 ? '' : off === -1 ? 'вчора ' : svitloDdMm(m[2]) + ' ') + 'о ' + m[1];
}
function svitloUnseenTitle(d, u) {
  if (SV_NEW) return u.kind === 'new' ? `Новий графік на ${svitloDdMm(d.updated)}` : 'Графік змінено' + (d.revised ? ' ' + escapeHTML(svitloRevWhen(d.revised)) : '');
  if (u.kind === 'new') return `🆕 Новий графік на ${svitloDdMm(d.updated)}`;
  const t = d.revised ? svitloRevShort(d.revised, d.updated) : '';
  return '🔄 Графік змінено' + (t ? ` о ${escapeHTML(t)}` : '');
}

// Спливаюче повідомлення вгорі — один раз на кожну зміну графіка (далі лишається підсвічена смуга)
let svitloToast = null; // відкрили сам графік — повідомлення про нього прибираємо
function svitloUpdateToast() {
  const d = currentSvitloData, u = svitloUnseen(d, getSvitloSeen());
  if (!u || pushWait === 'svitlo') return; // прийшли зі сповіщення про графік — зараз відкриється саме він
  const snap = svitloSnapshot(d), own = SV_NEW ? svitloOwnId(null) : ''; // своя черга — раз на зміну саме її годин
  const key = own ? `${snap.updated}#${own}#${snap.slots[own]}` : svitloSnapSig(snap) + '|' + (d.revised || '');
  try { if (localStorage.getItem('svitlo_toast') === key) return; localStorage.setItem('svitlo_toast', key); } catch (e) { return; }
  if (SV_NEW) {
    svitloToast = showToast(u.kind === 'new' ? `Вийшов новий графік світла на ${svitloDdMm(d.updated)}` : 'Графік світла змінено' + (d.revised ? ' ' + svitloRevWhen(d.revised) : ''), 'info');
    svitloToast.insertAdjacentHTML('afterbegin', svitloLampIco(u.kind === 'new' ? 'day' : 'upd'));
    svitloToast.classList.add('sv-toast');
    return;
  }
  const t = d.revised ? svitloRevShort(d.revised, d.updated) : '';
  showToast(u.kind === 'new' ? `🆕 Вийшов новий графік світла на ${svitloDdMm(d.updated)}` : `🔄 Графік світла змінено${t ? ' о ' + t : ''}`, 'info');
}

// Завантажений графік лишається на екрані, доки не прийде новіший: зв'язок пропав на мить — людина бачить останній, а не «--:--».
// Прибираємо його, лише коли у svitlo.yaml справді вимкнено показ. Ще нічого не завантажили — пробуємо за 5, 10, 20… с,
// далі — раз на 2 хв, разом з усіма даними; з'явився інтернет — одразу
let svitloAsked = 0, svitloGot = 0, svitloAgainT = 0, svitloAgainN = 0;
function svitloAgain() {
  if (svitloKnown) return;
  const lib = typeof jsyaml === 'undefined' && document.querySelector('script[src*="js-yaml"]'); // не дійшла й бібліотека, що читає файл, — просимо і її
  if (lib) { const s = document.createElement('script'); s.src = lib.src; s.integrity = lib.integrity; s.crossOrigin = 'anonymous'; document.head.appendChild(s); }
  clearTimeout(svitloAgainT);
  svitloAgainT = setTimeout(loadSvitloData, Math.min(60, 5 * Math.pow(2, svitloAgainN++)) * 1000);
}
// Файл графіка: { data } або null — не відповів за 20 с, помилка чи не розібрати
function svitloFile(name) {
  return Promise.race([
    fetch(`./data/${name}?v=${Date.now()}`).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }),
    sleep(20000).then(() => { throw new Error('немає відповіді'); })
  ]).then(text => ({ data: jsyaml.load(text) })).catch(e => { logSectionError('відключення світла', e); return null; });
}
async function svitloLoad() {
  if (!svitloKnown && !currentSvitloData) tileBoardSet('svitlo', svitloBoard(null)); // «завантажується…»
  if (!yamlReady('svitlo', loadSvitloData, svitloAgain)) return;
  const n = ++svitloAsked, [main, prev] = await Promise.all([svitloFile('svitlo.yaml'), svitloFile('svitlo-prev.yaml')]);
  if (n < svitloGot) return; // новіший запит відповів раніше
  const raw = main && main.data;
  if (!raw || typeof raw !== 'object' || (raw.show !== false && !Array.isArray(raw.providers))) { svitloAgain(); return; }
  svitloGot = n; svitloAgainN = 0; clearTimeout(svitloAgainT);
  const fresh = svitloParse(raw), was = currentSvitloData;
  if (!fresh) { currentSvitloData = null; svitloPrevData = null; closeSvitloModal(true); renderSvitloTile(null); return; }
  if (prev) svitloPrevData = svitloParse(prev.data);
  else if (was && svitloDayOffset(was.updated) === 0 && svitloDayOffset(fresh.updated) === 1) svitloPrevData = was; // сьогоднішній не відповів, але він у нас уже є
  currentSvitloData = fresh;
  if (!getSvitloSeen()) setSvitloSeen(svitloSnapshot(fresh), false); // перший візит: звідси рахуємо зміни
  renderSvitloAll();
  svitloUpdateToast();
}
window.addEventListener('online', () => { if (SV_NEW) loadSvitloData(); });

async function loadSvitloData() {
  if (SV_NEW) return svitloLoad();
  const host = document.getElementById('svitlo-widget');
  if (!host) return;
  // Графік вимкнено (show: false) чи не завантажився — смугу просто ховаємо
  const hide = () => { currentSvitloData = null; svitloPrevData = null; host.style.display = 'none'; renderSvitloTile(null); };
  if (!yamlReady('svitlo', loadSvitloData, hide)) return; // немає парсера — смуги не буде
  try {
    // Разом зі свіжим графіком — збережений сьогоднішній (знадобиться, якщо свіжий уже на завтра)
    const [res, prevText] = await Promise.all([
      fetch('./data/svitlo.yaml?v=' + Date.now()),
      fetch('./data/svitlo-prev.yaml?v=' + Date.now()).then(r => (r.ok ? r.text() : '')).catch(() => '')
    ]);
    if (!res.ok) { hide(); return; }
    const parsed = svitloParse(jsyaml.load(await res.text()) || {});
    if (!parsed) { hide(); return; }
    currentSvitloData = parsed;
    try { svitloPrevData = prevText ? svitloParse(jsyaml.load(prevText)) : null; } catch (e) { svitloPrevData = null; }
    if (!getSvitloSeen()) setSvitloSeen(svitloSnapshot(currentSvitloData), false); // перший візит: звідси рахуємо зміни
    renderSvitloAll();
    svitloUpdateToast();
    host.style.display = 'block';
    host.style.cursor = 'pointer';
    host.onclick = openSvitloModal;
    host.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSvitloModal(); } };
    host.setAttribute('role', 'button');
    host.setAttribute('tabindex', '0');
    host.setAttribute('aria-label', 'Графік відключень світла — натисніть, щоб побачити час');
  } catch (e) { logSectionError('відключення світла', e); invalidateRender('render_svitlo'); hide(); }
}

// Смуга, плитка й відкрите вікно — з тих самих даних. Викликається після завантаження
// графіка, при виборі черги і щопівхвилини (svitloTick), щоб відлік «через …» був живим.
function renderSvitloAll() {
  if (!currentSvitloData) return;
  if (document.getElementById('svitlo-modal')) renderSvitloModal(); // вікно відкрите — графік переглянуто
  if (!SV_NEW) renderSvitloStrip(); // стара смуга над плитками: її давно ніхто не бачить
  renderSvitloTile(currentSvitloData);
}
function svitloTick() { if (!document.hidden) renderSvitloAll(); }

function renderSvitloStrip() {
  const host = document.getElementById('svitlo-widget'), main = currentSvitloData;
  if (!host || !main) return;
  // Живий стан — за сьогоднішнім графіком (навіть коли вже вийшов завтрашній); «новий/змінений» — за свіжим
  const d = svitloTodayData() || main, next = svitloNextData();
  // Є відключення — «💡 Відключення світла», немає — зелена «✅ Сьогодні/Завтра відключень немає»
  // Згорнута плашка: назва + дата (+ «Оновлено о…», якщо графік змінювали протягом дня). Повний графік — у вікні по тапу.
  const dateLine = d.updated ? `<span class="svitlo-date">на ${escapeHTML(String(d.updated))}</span>` : '';
  const revLine = d.revised ? `<span class="svitlo-rev">🔄 Оновлено о ${escapeHTML(svitloRevShort(d.revised, d.updated))}</span>` : '';
  // Вийшов графік на завтра — третій рядок про завтра замість «Оновлено о…»
  const extraLine = next ? `<span class="svitlo-rev">🗓️ ${svitloNextText(svitloNextState(next))}</span>` : revLine;
  const my = svitloMyQueue(d), myMain = svitloMyQueue(main);
  const st = my ? svitloQueueState(svitloWithExtra(my.id, my.slots, svitloDayOffset(d.updated)), svitloDayOffset(d.updated)) : null;
  const unseen = svitloUnseen(main, getSvitloSeen());
  host.classList.toggle('svitlo-strip-new', !!unseen);
  let html;
  if (unseen) {
    let sub = 'Натисніть, щоб переглянути';
    if (myMain && unseen.kind === 'changed') sub = unseen.unknown ? `Перевірте час черги ${escapeHTML(myMain.queue)}` : myMain.id in unseen.changed ? `Ваша черга ${escapeHTML(myMain.queue)} змінилась` : `Черга ${escapeHTML(myMain.queue)} без змін`;
    else if (next && st && st.kind !== 'stale') sub = svitloTodayShort(st, d.updated);
    html = `<div class="svitlo-box svitlo-box-upd"><span class="svitlo-name">${svitloUnseenTitle(main, unseen)}</span><span class="svitlo-when">${sub}</span></div>`;
  } else if (st && st.kind !== 'stale') {
    const t = svitloStateText(st, d.updated);
    html = `<div class="svitlo-box svitlo-box-${t.cls}"><span class="svitlo-name">${t.ico} Черга ${escapeHTML(my.queue)} · ${t.title}</span><span class="svitlo-when">${t.sub}</span>${extraLine}</div>`;
  } else if (d.noOutages) {
    html = `<div class="svitlo-box svitlo-box-ok"><span class="svitlo-name">${svitloOkTitle(d.updated)}</span>${dateLine}${extraLine}</div>`;
  } else {
    html = `<div class="svitlo-box"><span class="svitlo-name">💡 Відключення світла</span>${dateLine}${extraLine}</div>`;
  }
  // innerHTML лише коли текст справді змінився (відлік «через …» міняється раз на хвилину)
  if (dataChanged('render_svitlo', html)) host.innerHTML = html;
}

// Відкрити графік: плитка, кабінет, «Сповіщення». Ще вантажиться (чи немає зв'язку) — так і кажемо, а не «не публікується»
function svitloTap() {
  if (svitloTileState) openSvitloModal();
  else if (!SV_NEW) showToast('Графік відключень зараз не публікується', 'info');
  else if (svitloKnown) showToast('Графік світла зараз не публікується', 'info');
  else { showToast('Графік світла завантажується…', 'info'); if (svitloAgainN) loadSvitloData(); } // попередня спроба не вдалась — ще раз, не чекаючи
}

// ---- Вікно «Графік світла» (після ревізії 28.12.2026) ----
const SV_STEP = Date.now(); // наш крок в історії; з іншим числом — лишився від сторінки до оновлення
let svitloPop = 0;          // вікно закрили хрестиком — його крок саме знімається
let svitloFrom = null;      // звідки відкрили — туди повертається клавіатура
// Окремий крок в історії: «Назад» телефону закриває вікно, а не сайт чи кабінет під ним
function svitloStep() {
  try { if (!history.state || history.state.svitlo !== SV_STEP) history.pushState(Object.assign({}, history.state, { svitlo: SV_STEP }), ''); } catch (e) {}
}
function svitloShow() {
  if (svitloToast) { svitloToast.remove(); svitloToast = null; }
  const old = document.getElementById('svitlo-modal'); if (old) old.remove(); else svitloFrom = document.activeElement;
  const modal = document.createElement('div');
  modal.id = 'svitlo-modal';
  modal.className = 'custom-modal-overlay active sv-n';
  modal.innerHTML = `
    <div class="custom-modal-box" role="dialog" aria-modal="true" aria-labelledby="sv-title" tabindex="-1" style="max-width:430px;">
      <button type="button" class="close-modal-btn" aria-label="Закрити">&times;</button>
      <h3 class="form-title sv-head" id="sv-title">${svitloLampIco('bulb')}Графік світла</h3>
      <div id="sv-body"></div>
    </div>`;
  modal.addEventListener('click', (e) => {
    e.stopPropagation(); // інакше загальний обробник кліків закрив би кабінет чи розділ під вікном
    if (e.target === modal || e.target.closest('.close-modal-btn')) { closeSvitloModal(); return; }
    const tab = e.target.closest('.sv2-tab[data-day]'), q = e.target.closest('.sv-q');
    if (tab) { svitloModalDay = tab.dataset.day; renderSvitloModal(); return; } // «Сьогодні» / «Завтра»
    if (!q) return;
    // Своя черга або «Усі»; ще раз по обраній — нічого: раніше це мовчки скидало вибір, і сповіщення йшли про всі черги
    if (!q.dataset.id) { try { localStorage.setItem('svitlo_all', '1'); } catch (err) {} }
    if (q.dataset.id !== getSvitloChoice()) setSvitloChoice(q.dataset.id);
    renderSvitloAll();
  });
  document.body.appendChild(modal);
  document.body.style.overflow = 'hidden';
  siteTitle('Графік світла'); siteStat('svitlo', 'window');
  svitloModalBase = getSvitloSeen();
  svitloModalDay = null; // яку добу показати — вирішить renderSvitloModal
  renderSvitloAll(); // вікно позначить графік переглянутим — плитка вже без підсвітки
  modal.firstElementChild.focus({ preventScroll: true });
}
function svitloHide() {
  const m = document.getElementById('svitlo-modal');
  if (!m) return;
  m.remove(); siteTitleBack(); svitloModalBase = null;
  if (!document.querySelector('.custom-modal-overlay.active') && !document.querySelector('.image-modal.active')) document.body.style.overflow = '';
  if (svitloFrom && svitloFrom.isConnected && svitloFrom !== document.body) svitloFrom.focus({ preventScroll: true });
  svitloFrom = null;
}
// silent — закриваємо самі, бо одразу відкриваємо інше: крок назад не робимо, лише стираємо свою позначку
function svitloClose(silent) {
  const own = history.state && history.state.svitlo === SV_STEP, open = !!document.getElementById('svitlo-modal');
  svitloHide();
  if (!own) return;
  if (open && silent !== true) { svitloPop = setTimeout(() => { svitloPop = 0; }, 1000); history.back(); return; }
  try { const s = Object.assign({}, history.state); delete s.svitlo; history.replaceState(s, ''); } catch (e) {}
}
// Крок по історії, який стосується вікна (викликає popstate): true — далі нічого не робити
function svitloOwnsPop(st) {
  if (svitloPop) { // уже закрили — лише знявся його крок; а встигли відкрити знову — крок потрібен новий
    clearTimeout(svitloPop); svitloPop = 0;
    if (document.getElementById('svitlo-modal')) svitloStep();
    return true;
  }
  if (document.getElementById('svitlo-modal')) { if (st.svitlo !== SV_STEP) svitloHide(); return true; }
  if (st.svitlo === SV_STEP && currentSvitloData) { svitloShow(); return true; } // «Вперед» — знову вікно
  return false;
}
// Клавіатура: Esc закриває вікно, Tab ходить лише по ньому. Картинка з чергами ЦЕК поверх вікна — спершу вона
if (SV_NEW) document.addEventListener('keydown', (e) => {
  const m = document.getElementById('svitlo-modal'), photo = document.querySelector('.image-modal.active');
  if (!m || alarmTorch || (e.key !== 'Escape' && (photo || e.key !== 'Tab'))) return;
  if (e.key === 'Escape') { e.stopPropagation(); if (photo) closeImageModal(); else closeSvitloModal(); return; }
  const all = [...m.querySelectorAll('button,a[href]')], first = all[0], last = all[all.length - 1], cur = document.activeElement;
  if (!m.contains(cur) || cur === (e.shiftKey ? first : last) || (e.shiftKey && cur === m.firstElementChild)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
}, true);

function openSvitloModal() {
  if (SV_NEW) { if (currentSvitloData) { svitloShow(); svitloStep(); } return; }
  if (!currentSvitloData || !Array.isArray(currentSvitloData.providers)) return;
  const modalId = 'svitlo-modal';
  const old = document.getElementById(modalId); if (old) old.remove();
  const modal = document.createElement('div');
  modal.id = modalId;
  modal.className = 'custom-modal-overlay active';
  modal.onclick = (e) => { if (e.target.id === modalId) closeSvitloModal(); };
  modal.innerHTML = `
    <div class="custom-modal-box" onclick="event.stopPropagation()" style="max-width:430px;">
      <div class="close-modal-btn" onclick="closeSvitloModal()" style="width:36px;height:36px;font-size:24px;">&times;</div>
      <h3 class="form-title sv-head">💡 Графік відключень</h3>
      <div id="sv-body"></div>
    </div>`;
  // Вибір черги: повторний тап по обраній — скасувати вибір
  const body = modal.querySelector('#sv-body');
  body.addEventListener('click', (e) => {
    const tab = e.target.closest('.sv2-tab[data-day]');
    if (tab) { svitloModalDay = tab.dataset.day; renderSvitloModal(); return; } // «Сьогодні» / «Завтра»
    const b = e.target.closest('.sv-q');
    if (b) { setSvitloChoice(getSvitloChoice() === b.dataset.id ? '' : b.dataset.id); renderSvitloAll(); }
  });
  document.body.appendChild(modal);
  document.body.style.overflow = 'hidden';
  siteTitle('Графік світла'); siteStat('svitlo', 'window');
  svitloModalBase = getSvitloSeen();
  svitloModalDay = null; // яку добу показати — вирішить renderSvitloModal
  renderSvitloAll(); // вікно позначить графік переглянутим — смуга й плитка вже без підсвітки
}

// Вміст вікна: котру добу показати і чию чергу; саме вікно малює svitloLampHtml
function renderSvitloModal() {
  const body = document.getElementById('sv-body'), main = currentSvitloData;
  if (!body || !main) return;
  // Два дні (сьогоднішній збережений + свіжий на завтра) — вкладки. Спершу відкриваємо «Завтра»,
  // якщо людина ще не бачила цей новий графік, інакше (і поки діють екстрені) «Сьогодні». Її черги в новому ще немає
  // (увечері ЦЕК зазвичай перший, ДТЕК — пізніше) — теж «Сьогодні».
  let today = svitloTodayData(), next = svitloNextData(), single = main;
  // Екстрені діють, а графіка саме на сьогодні немає (є лише вчорашній чи вже завтрашній): «Сьогодні» — про екстрені
  if (!today && svitloEmergencyNow()) {
    const n = getKyivNow(), two = v => String(v).padStart(2, '0'), off = svitloDayOffset(main.updated);
    const blank = { updated: `${two(n.getDate())}.${two(n.getMonth() + 1)}.${n.getFullYear()}`, revised: '', providers: [], noOutages: false };
    if (off === 1) { today = blank; next = main; } else if (off < 0) single = blank;
  }
  if (!next) svitloModalDay = null;
  else if (!svitloModalDay) svitloModalDay = svitloUnseen(main, svitloModalBase) && (svitloMyQueue(next) || !svitloMyQueue(today)) && !svitloEmergencyNow() ? 'next' : 'today';
  const d = next ? (svitloModalDay === 'today' ? today : main) : single;
  setSvitloSeen(svitloSnapshot(main), true); // людина дивиться свіжий графік
  const tabs = next ? svitloDayTabsLive(today, next, svitloModalDay) : '';
  const diff = d === main ? svitloUnseen(main, svitloModalBase) : null;
  const html = svitloLampHtml(d, svitloMyQueue(d), diff, tabs, d === main ? null : next);
  if (body.dataset.v !== html) {
    const cur = SV_NEW && body.contains(document.activeElement) ? document.activeElement.dataset : null; // з клавіатури — лишаємось на тій самій кнопці
    body.dataset.v = html; body.innerHTML = html;
    if (cur) ([...body.querySelectorAll('button')].find(b => b.dataset.id === cur.id && b.dataset.day === cur.day) || body.parentElement).focus({ preventScroll: true });
  }
}
// Вкладки «Сьогодні / Завтра», коли є обидва графіки: обидві натискаються
function svitloDayTabsLive(todayD, nextD, day) {
  const tab = (key, label, d) => {
    const m = String(d.updated || '').match(/^\s*(\d{1,2})\.(\d{1,2})\.(\d{4})\s*$/), on = key === day;
    return `<button type="button" class="sv2-tab${on ? ' sv2-tab-on' : ''}" data-day="${key}" aria-pressed="${on}"><b>${label}</b><span>${m ? svitloDayName(new Date(+m[3], +m[2] - 1, +m[1])) : ''}</span></button>`;
  };
  return `<div class="sv2-tabs sv2-tabs-live">${tab('today', 'Сьогодні', todayD)}${tab('next', 'Завтра', nextD)}</div>`;
}

// Періоди доби: від 00:00 до 24:00 (або до end) чергуються «є світло» й «немає світла»
function svitloPeriods(merged, end = 1440) {
  const out = []; let cur = 0;
  merged.forEach(r => { if (r[0] > cur) out.push({ a: cur, b: r[0], on: true }); out.push({ a: r[0], b: r[1], on: false }); cur = r[1]; });
  if (cur < end) out.push({ a: cur, b: end, on: true });
  return out;
}
const SV_WD = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
function svitloDayName(dt) { return `${SV_WD[dt.getDay()]} ${String(dt.getDate()).padStart(2, '0')}.${String(dt.getMonth() + 1).padStart(2, '0')}`; }

// Вкладки «Сьогодні / Завтра»: активна — та доба, на яку опубліковано графік, інша приглушена
function svitloDayTabs(dateStr, off) {
  const today = getKyivNow(); today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today.getTime()); tomorrow.setDate(tomorrow.getDate() + 1);
  const tab = (label, dt, on) => `<div class="sv2-tab${on ? ' sv2-tab-on' : ''}"${on ? '' : ' aria-disabled="true"'}><b>${label}</b><span>${dt ? svitloDayName(dt) : ''}</span></div>`;
  if (off === 0 || off === 1) return `<div class="sv2-tabs">${tab('Сьогодні', today, off === 0)}${tab('Завтра', tomorrow, off === 1)}</div>`;
  const m = String(dateStr || '').match(/^\s*(\d{1,2})\.(\d{1,2})\.(\d{4})\s*$/);
  const dt = m ? new Date(+m[3], +m[2] - 1, +m[1]) : null;
  return `<div class="sv2-tabs">${tab(off != null && off < 0 ? 'Останній графік' : 'Графік', dt, true)}</div>`;
}

// Міні-шкала доби для плитки на головній
function svitloMiniBar(merged, now) {
  const pc = (min) => (min / 14.4).toFixed(3) + '%';
  const segs = svitloPeriods(merged).map(p => `<span class="sv2-seg ${p.on ? 'sv2-on' : 'sv2-off'}" style="left:${pc(p.a)};width:${pc(p.b - p.a)}"></span>`).join('');
  return `<div class="sv2-mini" aria-hidden="true">${segs}${now != null ? `<span class="sv2-mini-now" style="left:${pc(now)}"></span>` : ''}</div>`;
}

// Банер про зміни з часу, коли людина дивилась графік востаннє
function svitloDiffBanner(d, my, diff) {
  if (!diff) return '';
  const chg = diff.changed || {};
  let sub = SV_NEW && (my || svitloAllQ()) ? '' : 'Подивіться час своєї черги';
  if (diff.kind === 'changed') {
    const names = Object.keys(chg).map(id => id.split('|').slice(1).join('|'));
    sub = my && my.id in chg ? `Змінилась ваша черга ${escapeHTML(my.queue)}` : names.length ? 'Змінились черги: ' + names.map(escapeHTML).join(', ') : sub;
    if (my && !(my.id in chg) && names.length) sub += ` · ваша ${escapeHTML(my.queue)} без змін`;
  }
  if (SV_NEW) return `<div class="sv-upd"><b>${svitloLampIco(diff.kind === 'new' ? 'day' : 'upd')}${svitloUnseenTitle(d, diff)}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
  return `<div class="sv-upd"><b>${svitloUnseenTitle(d, diff)}</b><span>${sub}</span></div>`;
}

// === «Лампочка» (для всіх з 21.12.2026) — одна велика лампочка замість таблиць ===
// Неонова: зелена — світло є, червона перекреслена — немає; під нею — до котрої й скільки ще. Нижче — що буде далі
// та шкала доби тими самими кольорами, біла риска — зараз. Поки черга не обрана — маленькі лампочки, по одній на чергу.
const SV_LAMP = {
  on: '<path d="M3 12h1m8 -9v1m8 8h1m-15.4 -6.4l.7 .7m12.1 -.7l-.7 .7"/><path d="M9 16a5 5 0 1 1 6 0a3.5 3.5 0 0 0 -1 3a2 2 0 0 1 -4 0a3.5 3.5 0 0 0 -1 -3"/><path d="M9.7 17h4.6"/>',
  off: '<path d="M3 12h1m8 -9v1m8 8h1m-15.4 -6.4l.7 .7m12.1 -.7l-.7 .7"/><path d="M11.089 7.083a5 5 0 0 1 5.826 5.84m-1.378 2.611a5.012 5.012 0 0 1 -.537 .466a3.5 3.5 0 0 0 -1 3a2 2 0 1 1 -4 0a3.5 3.5 0 0 0 -1 -3a5 5 0 0 1 -.528 -7.544"/><path d="M9.7 17h4.6M3 3l18 18"/>',
  em: '<path d="M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0z"/><path d="M12.6 8.4l-2.3 3.8h3.4l-2.3 3.8"/>',
  day: '<path d="M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2zM16 3v4M8 3v4M4 11h16"/>',
  bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5M9 18h6M10 22h4"/>',
  upd: '<path d="M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4"/>',
  wait: '<path d="M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0 -18zM12 7v5l3 2"/>'
};
// neon — велика лампочка: усередині кольорової трубки ще світла серцевина
function svitloLampIco(k, neon) { return `<svg class="svb-i-${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SV_LAMP[k]}${neon ? `<g class="svb-core">${SV_LAMP[k]}</g>` : ''}</svg>`; }

// Що показати для черги: ico — лампочка (on / off) чи календар (day — графік не на сьогодні);
// title, big, sub — три рядки під нею; next — періоди далі. Сьогоднішнє й завтрашнє відключення через північ — одне.
function svitloLampView(slots, nextSlots, dateStr, off) {
  const st = svitloQueueState(slots, off);
  if (st.kind === 'unknown') return { ico: 'day', title: 'Є відключення', big: '', sub: '', next: [] };
  if (off != null && off !== 0) {
    if (off > 0 && !st.merged.length) return { ico: 'on', title: svitloOkTitle(dateStr).replace('✅ ', ''), big: '', sub: 'світло має бути цілий день', next: [] };
    return { ico: 'day', title: svitloStateText(st, dateStr).title, big: st.merged.length ? svitloDur(st.total) : '', sub: st.merged.length ? 'без світла' : 'без відключень', next: svitloPeriods(st.merged).filter(p => off > 0 || !p.on) };
  }
  const now = svitloNowMin(), nst = nextSlots ? svitloQueueState(nextSlots, 1) : null, known = !!nst && nst.kind !== 'unknown';
  const all = st.merged.map(r => r.slice());
  if (known) nst.merged.forEach(r => {
    const last = all[all.length - 1];
    if (r[0] === 0 && last && last[1] === 1440) last[1] += r[1]; else all.push([1440 + r[0], 1440 + r[1]]);
  });
  const end = known ? 2880 : 1440, ps = svitloPeriods(all, end), i = ps.findIndex(p => now >= p.a && now < p.b), cur = ps[i];
  let next = ps.slice(i + 1).filter(p => p.a < 1440);
  if (!next.length) next = ps.slice(i + 1, i + 2); // далі — уже завтра
  const v = { ico: cur.on ? 'on' : 'off', title: cur.on ? 'Світло є' : 'Світла немає', next: next, tomorrow: known || next.length > 0 };
  if (cur.on && cur.b === end) { // відключень попереду немає — «до 24:00» збило б з пантелику
    v.big = st.merged.length ? 'до кінця дня' : 'цілий день';
    v.sub = !st.merged.length ? 'Сьогодні відключень немає' : known ? 'Завтра без відключень' : 'Сьогодні відключень більше немає';
  } else {
    v.big = `до ${svitloClock(cur.b > 1440 ? cur.b - 1440 : cur.b)}`;
    v.sub = `${cur.b > 1440 ? 'завтра · ' : ''}ще ${svitloDur(cur.b - now)}`;
  }
  return v;
}

function svitloLampHtml(d, my, diff, dayTabs, nextD) {
  const chg = (diff && diff.changed) || {};
  const off = svitloDayOffset(d.updated), stale = off != null && off < 0;
  // Дата — на вкладці дня: у шапці її не повторюємо, а біля «Оновлено» — лише час (учора — «вчора о 22:49»)
  const upd = d.updated && !SV_NEW ? `<div class="sv-meta">на ${escapeHTML(String(d.updated))}</div>` : '';
  const rev = d.revised && !(diff && diff.kind === 'changed') ? `<div class="sv-rev">${SV_NEW ? `${svitloLampIco('upd')}Оновлено ${escapeHTML(svitloRevWhen(d.revised))}` : `🔄 Оновлено о ${escapeHTML(String(d.revised))}`}</div>` : '';
  // Один графік — на сьогодні: друга вкладка чесно каже, що завтрашнього ще немає
  const m = off === 0 ? String(d.updated).match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/) : null;
  const tabs = dayTabs || (m
    ? `<div class="sv2-tabs"><div class="sv2-tab sv2-tab-on"><b>Сьогодні</b><span>${svitloDayName(new Date(+m[3], +m[2] - 1, +m[1]))}</span></div><div class="sv2-tab" aria-disabled="true"><b>Завтра</b><span>ще немає</span></div></div>`
    : svitloDayTabs(d.updated, off));
  const note = !stale ? '' : SV_NEW ? `<div class="sv2-note">${svitloLampIco('wait')}Новий графік ще не опублікували</div>`
    : `<div class="sv2-note">⏳ Новий графік ще не опублікували — показано останній, на ${svitloDdMm(d.updated)}</div>`;

  const list = (data) => {
    const out = [];
    (data ? data.providers : []).forEach(p => (Array.isArray(p.queues) ? p.queues : []).forEach(q => {
      if (q && q.queue != null) out.push({ id: svitloQueueId(p, q), p: p, name: String(q.queue), slots: (Array.isArray(q.slots) ? q.slots : []).filter(Boolean) });
    }));
    return out;
  };
  const own = list(d), later = list(nextD);
  // Черги, на які графіка на цю добу ще немає (увечері ЦЕК зазвичай перший, ДТЕК — пізніше): знаємо їх із сусіднього
  // графіка, лишаємо на своїх місцях і так і пишемо, а не просимо обрати чергу заново
  const near = list(d === currentSvitloData ? svitloPrevData : currentSvitloData);
  if (!own.length) list(svitloPrevData).forEach(q => { if (!near.some(x => x.id === q.id)) near.push(q); });
  const none = near.filter(q => !own.some(x => x.id === q.id)).map(q => Object.assign(q, { none: true }));
  const place = (q) => near.findIndex(x => x.id === q.id) + 1 || 99;
  const queues = none.length ? own.concat(none).sort((a, b) => place(a) - place(b)) : own;
  const myNone = my ? null : none.find(q => q.id === getSvitloChoice());
  // Додаткові відключення — окремою плашкою: лампочка їх рахує, а графік (plan) лишається, як опубліковано.
  // На «Завтра» лампочка каже, скільки без світла за графіком, тож і вона — за ним, якщо відключення в ньому є
  const nextOf = (q) => { const n = later.find(x => x.id === q.id); return n ? n.slots : null; };
  const extraOf = (q) => svitloExtraBlind(q.id).concat(svitloExtraOn(q.id, q.none ? [] : q.slots, off, nextOf(q)));
  const view = (q, plan) => {
    const n = nextOf(q);
    return svitloLampView(plan || (off > 0 && q.slots.length) ? q.slots : svitloWithExtra(q.id, q.slots, off, n), n && !plan ? svitloWithExtra(q.id, n, 1) : n, d.updated, off);
  };
  // Екстрені відключення — про зараз: на вкладці «Завтра» графік, як завжди. em — у своєї черги (чи в усіх, коли своєї не обрано)
  const emOf = (id) => off == null || off <= 0 ? svitloEmergencyNow(id) : null;
  const em = my || myNone ? emOf() : queues.every(q => emOf(q.id)) ? emOf('') : null;

  // Черги: обрана — у білій рамці, знизу в кожної — неонова лінія її кольору (зелена — світло є, червона — немає);
  // не обрана жодна — картки з маленькими лампочками, щоб і так було видно всі
  // ex — додаткові своєї черги; не обрано — плашки під картками, однакові години кількох черг — разом
  const ex = !em && (my || myNone) ? extraOf(my || myNone) : [], exs = ex.filter(e => !e.over), exCards = [];
  if (!em && !my && !myNone) queues.forEach(q => { if (!emOf(q.id)) extraOf(q).forEach(e => {
    if (e.over) return;
    const key = svitloExtraTime(e, '-') + (e.word || '') + (e.a >= 1440) + !!e.longer, same = exCards.find(x => x.key === key);
    if (same) same.names.push(q.name); else exCards.push({ key: key, e: e, names: [q.name] });
  }); });
  const cards = !my && !myNone && !em && (!d.noOutages || none.length > 0 || exCards.length > 0 || queues.some(q => emOf(q.id)));
  const btn = (q, cards) => {
    const on = (my || myNone || {}).id === q.id, ch = q.id in chg;
    const emq = emOf(q.id), v = q.none || emq ? { ico: 'day' } : view(q), lit = q.none || emq ? 'none' : v.ico === 'on' ? 'on' : 'off';
    let inner = escapeHTML(q.name);
    if (cards) {
      const today = off == null || off === 0;
      const word = emq ? 'екстрені' : q.none ? 'графіка' : v.ico === 'on' ? 'є світло' : v.ico === 'off' ? 'немає' : v.big ? 'без світла' : v.title.toLowerCase();
      inner = `<small style="color:${svitloColor(q.p)}">${escapeHTML(String(q.p.name))}</small>${inner}${svitloLampIco(emq ? 'em' : q.none ? 'day' : lit)}<em>${word}</em><b>${emq ? 'графік не&nbsp;діє' : q.none ? 'ще немає' : v.big || (v.ico === 'on' && !today ? 'цілий день' : '')}</b>`;
    }
    return `<button type="button" class="sv-q svb-q svb-${lit}${on ? ' sv-q-on' : ''}${ch ? ' sv-q-chg' : ''}" data-id="${escapeHTML(q.id)}" aria-pressed="${on}"${ch ? ' title="Змінено"' : ''}><span class="th-bd-sr">Черга </span>${inner}</button>`;
  };
  const row = (cards, more) => `<div class="svb-qs${cards ? ' svb-cards' : ''}" style="--n:${queues.length + (more ? 1 : 0)}">${queues.map(q => btn(q, cards)).join('')}${more || ''}</div>`;
  // «Усі» — окрема кнопка, як у кабінеті: вибір видно, і випадково його не скинути
  const all = SV_NEW && !my && !myNone && svitloAllQ();
  const allBtn = (cls, text) => `<button type="button" class="sv-q svb-q ${cls}${all ? ' sv-q-on' : ''}" data-id="" aria-pressed="${all}">${text}</button>`;
  const pick = `${my || myNone || all ? '' : '<div class="svb-ask">Оберіть свою чергу</div>'}`
    + (!SV_NEW || !queues.length ? row(cards) : cards ? row(true) + allBtn('svb-q-wide', 'Усі черги') : row(false, allBtn('svb-q-all', '<span class="th-bd-sr">Черги: </span>Усі')));

  // Лампочка обраної черги, що буде далі й шкала доби
  let body = '';
  if (em) {
    body = `<div class="svb svb-em">${svitloLampIco('em', true)}<b>Екстрені відключення</b><strong>Графік не діє</strong><span>${em.who} · ${em.since}</span></div>`;
  } else if (myNone) {
    const day = svitloDayWord(d.updated).toLowerCase();
    body = `<div class="svb svb-day">${svitloLampIco('day')}<b>Графіка ${day ? `на ${day} ` : ''}ще немає</b></div>${exs.map(e => svitloExtraHtml(e, null)).join('')}`;
  } else if (cards) {
    body = exCards.map(x => svitloExtraHtml(x.e, null, `${x.names.length > 1 ? 'черги' : 'черга'}<br>${x.names.map(escapeHTML).join(', ')}`)).join('');
  } else {
    const v = my ? view(my) : { ico: 'on', title: svitloOkTitle(d.updated).replace('✅ ', ''), big: '', sub: 'світло має бути цілий день', next: [] };
    const lamp = `<div class="svb svb-${v.ico}">${svitloLampIco(v.ico, v.ico !== 'day')}<b>${v.title}</b>${v.big ? `<strong>${v.big}</strong>` : ''}${v.sub ? `<span>${v.sub}</span>` : ''}</div>`;
    const plan = ex.length ? view(my, true) : v, plaques = exs.map(e => svitloExtraHtml(e, off > 0 && !e.word ? null : svitloNowMin())).join('');
    const rows = svitloExtraCut(plan.next, exs.filter(e => !e.word)).map(p => `<li>${svitloLampIco(p.on ? 'on' : 'off')}<b>${svitloClock(p.a % 1440)}&nbsp;–&nbsp;${svitloClock(p.b > 1440 ? p.b - 1440 : p.b)}${p.b > 1440 ? ' <small>завтра</small>' : ''}</b><span>${p.on ? 'буде світло' : 'без світла'}</span></li>`);
    let was = '', bar = '';
    if (my) {
      // Час, записаний так, що його не розібрати, — показуємо як є
      my.slots.filter(s => !svitloSlotRange(s)).forEach(s => rows.push(`<li>${svitloLampIco('off')}<b>${escapeHTML(String(s))}</b><span>без світла</span></li>`));
      if (!rows.length && off === 0 && !plan.tomorrow) rows.push(`<li>${svitloLampIco('day')}<b>Завтра</b><span>графіка ще немає</span></li>`);
      if (typeof chg[my.id] === 'string') was = `<div class="svb-was">Було: <s>${chg[my.id] ? escapeHTML(chg[my.id]).replace(/-/g, '–') : 'без відключень'}</s></div>`;
      const st = svitloQueueState(my.slots, off), now = off == null || off === 0 ? Math.floor(svitloNowMin()) : null;
      const pc = (min) => (min / 14.4).toFixed(2) + '%';
      // Скільки всього без світла за сьогодні; на «Завтра» це вже написано великим. Є час, який не розібрати, — мовчимо, щоб не применшити
      const byPlan = ex.some(e => !e.word && e.a < 1440); // є додаткове — під шкалою лише те, що за графіком
      const sum = now != null && st.total && my.slots.every(s => svitloSlotRange(s)) ? `<div class="svb-sum${byPlan ? ' svb-sum-plan' : ''}">${byPlan ? 'За графіком' : 'Усього'} без світла<b>${svitloDur(st.total)}</b></div>` : '';
      if (st.kind !== 'unknown') bar = `<div class="svb-scale"><div class="svb-bar svb-${plan.ico}" role="img" aria-label="Немає світла: ${st.merged.map(r => svitloClock(r[0]) + '–' + svitloClock(r[1])).join(', ') || 'відключень немає'}">${st.merged.map(r => `<i style="left:${pc(r[0])};width:${pc(r[1] - r[0])}"></i>`).join('')}${now == null ? '' : `<u style="width:${pc(now)}"></u><s style="left:${pc(now)}"></s>`}</div><div class="svb-ax" aria-hidden="true"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>${sum}</div>`;
    }
    body = `${lamp}${plaques}${rows.length ? `<ul class="svb-list${rows.length > 2 ? ' svb-many' : ''}">${rows.join('')}</ul>` : ''}${was}${bar}`;
  }

  const find = [...new Map(queues.map(q => q.p).concat(d.providers).map(p => [String(p.name), p])).values()].map(p => {
    const url = svitloDocUrl(p);
    return url ? `<a ${svitloDocAttrs(url)} style="color:${svitloColor(p)}">${escapeHTML(String(p.name))} ↗</a>` : '';
  }).join('');
  return `<div class="svb-body">${upd}${em ? '' : rev}${tabs}${myNone || em ? '' : svitloDiffBanner(d, my, diff)}${em ? '' : note}${pick}${body}${find ? `<div class="svb-find">Знайти свою чергу${find}</div>` : ''}</div>`;
}

function closeSvitloModal(silent) {
  if (SV_NEW) { svitloClose(silent); return; }
  const m = document.getElementById('svitlo-modal');
  if (m) { m.remove(); siteTitleBack(); }
  svitloModalBase = null;
  if (!document.querySelector('.custom-modal-overlay.active') && !document.querySelector('.image-modal.active')) {
    document.body.style.overflow = '';
  }
}

// Затримку в data/delays.yaml можна писати і хвилинами, і годинами з хвилинами —
// щоб не переводити «година двадцять» у 80 в умі. Приймаємо:
//   delay: 45             — хвилини (як було раніше)
//   delay: "1:15"         — години й хвилини, так само як показано на сайті
//   hours: 1 + delay: 15  — окремими полями
//   delay: "1 год 15 хв"  — словами
// ЦІЛЕ число без лапок завжди читаємо як хвилини. Число з крапкою (1.15) —
// як години.хвилини: хвилин із дробом не буває, а от «1.15» людина напише за
// зразком того, що бачить на сайті. Для рівних годин потрібні лапки: "2:00",
// бо YAML перетворив би 2.00 на звичайну двійку й вийшло б дві хвилини.
function parseDelayMinutes(d) {
  const src = (d && typeof d === 'object') ? d : { delay: d };
  const num = (v) => {
    const n = parseFloat(String(v == null ? '' : v).replace(',', '.').trim());
    return isFinite(n) && n > 0 ? n : 0;
  };
  const fromHM = (h, m) => Number(h) * 60 + Number(m);
  let total = Math.round(num(src.hours) * 60) + Math.round(num(src.minutes));
  const raw = src.delay;
  if (raw != null && String(raw).trim() !== '') {
    if (typeof raw === 'number') {
      const n = num(raw);
      total += Number.isInteger(n) ? n : fromHM(Math.floor(n), n.toFixed(2).split('.')[1]);
    } else {
      const s = String(raw).trim().toLowerCase();
      const hm = s.match(/^(\d{1,2})\s*[:.,]\s*(\d{1,2})$/); // «1:15», «1.15», «1,15»
      const hw = s.match(/(\d+)\s*(?:год|г)/);              // «1 год», «1г»
      const mw = s.match(/(\d+)\s*(?:хв|мин)/);             // «15 хв»
      if (hm) total += fromHM(hm[1], hm[2]);
      else if (hw || mw) total += (hw ? Number(hw[1]) * 60 : 0) + (mw ? Number(mw[1]) : 0);
      else total += Math.round(num(s));
    }
  }
  return total > 0 ? total : 0;
}

// Затримка для показу: до години — просто хвилини, від години — «1.15» (годин.хвилин),
// бо «+83 хв» доводиться переводити в голові вже читачеві.
function formatDelay(min) {
  const m = Math.max(0, Math.round(min || 0));
  if (m < 60) return { value: String(m), unit: 'хв' };
  const rest = m % 60;
  return { value: Math.floor(m / 60) + '.' + (rest < 10 ? '0' + rest : String(rest)), unit: 'год' };
}

// Бейдж затримок на вкладці «Електрички» — аналогічний бейджу «зміни розкладу»,
// але в кольорах затримок: видно з головного екрана, що електрички запізнюються.
function updateTrainsDelayBadge(delays) {
  trainsDelaysKnown = true;
  const tab = document.querySelector('.tab-btn[onclick*="\'trains\'"]');
  if (!tab) return;
  tab.style.position = 'relative';
  const maxMin = (delays && delays.length)
    ? Math.max.apply(null, delays.map(parseDelayMinutes))
    : 0;
  // На бейджі — КІЛЬКІСТЬ затриманих електричок (як на бейджі змін у розкладі).
  // Хвилини у кожного рейсу свої, тому вони лишаються в самому банері, а не на вкладці.
  const count = (delays && delays.length) ? delays.length : 0;
  const wanted = count ? count + '|' + maxMin : ''; // maxMin — щоб оновився і підпис при наведенні
  const max = formatDelay(maxMin);
  setTabBadge(tab, 'delays-live-badge',
    wanted ? '<span class="dl-dot"></span>' + tabSeg('clock', count) : '',
    count === 1
      ? `Затримується 1 електричка (~${max.value} ${max.unit})`
      : `Затримується електричок: ${count} (до +${max.value} ${max.unit})`);
}

// Затримки, які застосунок «Адмінка ВО» сам знаходить у каналі Укрзалізниці
// або які опублікували з нього: кожна тримається годину від останнього
// оновлення, потім сервер прибирає її сам. Сервер не відповів — null.
// Без cache: 'no-store' — сервер дозволяє браузеру хвилину не перепитувати,
// щоб часті перемикання вкладок не множили запити.
const SERVER_DELAYS_URL = 'https://dopysy-scheduler.dopysy-scheduler.workers.dev/public/delays';
async function loadServerDelays() {
  try {
    const res = await fetchWithTimeout(SERVER_DELAYS_URL, {}, 6000);
    if (!res.ok) return null;
    const data = await res.json();
    return data && Array.isArray(data.delays) ? data : null;
  } catch (e) { return null; }
}

// Затримки електричок — з сервера застосунку (автоматично) і ручні з
// data/delays.yaml (яскравий банер угорі вкладки «Електрички»). Незалежний від API розкладу.
// Останні дані з ручного файлу й «Адмінки ВО» (оновлюються раз на 2 хв). Затримки Укрзалізниці (uz-vezemo) —
// частіше: поки розділ «Електрички» відкритий, раз на 5 с, і банер перезбирається з тими самими файлом і сервером.
let delaysSrc = null; // { yamlOk, data, server }

// Затримки електричок — від Укрзалізниці (uz-vezemo, автоматично), з сервера «Адмінки ВО» (автоматично) і ручні
// з data/delays.yaml: яскравий банер угорі вкладки «Електрички». Незалежний від API розкладу.
async function loadDelaysData() {
  const host = document.getElementById('trains-delays-banner');
  if (!host) return;
  if (TR_NEW) return trDelays();
  const hide = () => { host.style.display = 'none'; host.innerHTML = ''; invalidateRender('render_delays'); updateTrainsDelayBadge([]); trainsTileDelays = {}; renderTrainsTile(); };
  if (!yamlReady('delays', loadDelaysData, hide)) return; // немає парсера — банер затримок ховаємо
  try {
    const [res, server] = await Promise.all([
      fetch('./data/delays.yaml?v=' + Date.now()).catch(() => null),
      loadServerDelays(),
      ltdFetch()
    ]);
    let data = {};
    const yamlOk = !!(res && res.ok);
    if (yamlOk) {
      // Помилка у ручному файлі не ховає автоматичні затримки.
      try { const parsed = jsyaml.load(await res.text()); if (parsed && typeof parsed === 'object') data = parsed; }
      catch (e) { logSectionError('затримки електричок (data/delays.yaml)', e); }
    }
    delaysSrc = { yamlOk, data, server };
    if (server) { svitloEmergencySet(server.emergency); svitloExtraSet(server.extra); }
    renderDelaysBanner();
    // Сервер щойно «прокинувся» й віддав давні дані УЗ — за кілька секунд перепитаємо: він уже оновлює
    const d = ltdData, sub = d && d.pages && d.pages.suburban;
    if (sub && sub.at && Date.parse(d.serverTime) - sub.at > 60 * 1000) setTimeout(() => ltdFetch().then(renderDelaysBanner), 4000);
  } catch (e) { logSectionError('затримки електричок', e); invalidateRender('render_delays'); hide(); }
}

// Електрички з даних Укрзалізниці (/api/uz-delays, kind: suburban) — для карток банера. Лише ті, що
// запізнюються й ще не проїхали Вільногірськ: прогноз прибуття — до Вільногірська, затримка — на цій зупинці,
// «прямує зі ст.» — остання пройдена станція; train — увесь поїзд (зупинки, кінцева) для картки.
// Скасовані й ті, що вже проїхали, у банер не потрапляють. Дані несвіжі (ltdPageOk) — жодної: зникла електричка
// зі сторінки УЗ — зникає й тут
function ltdSuburbanDelays() {
  const d = ltdData;
  if (!d || !d.ok || !Array.isArray(d.trains) || !ltdPageOk('suburban')) return [];
  const upd = ltdHm(d.pages && d.pages.suburban && d.pages.suburban.updated);
  const devMin = (v) => { const m = /^\+\s*(\d{1,2}):(\d{2})$/.exec(String(v || '').trim()); return m ? +m[1] * 60 + +m[2] : 0; };
  return d.trains.filter(t => t && t.kind === 'suburban' && !t.cancelled && t.vil && !t.vil.passed && (t.vil.fc || t.vil.sched)).map(t => {
    const here = (Array.isArray(t.stops) ? t.stops : []).find(x => x && x.here);
    return {
      number: t.number, route: `${ltdShort(t.from)} → ${ltdShort(t.to)}`, station: here ? here.name : '',
      forecast: t.vil.fc || t.vil.sched, delay: devMin(t.vil.dev) || t.delayMin || 0,
      updated: upd ? `${upd} · дані Укрзалізниці` : 'дані Укрзалізниці', note: t.reason || '', uz: true, train: t
    };
  });
}

function renderDelaysBanner() {
  if (TR_NEW) return trRender();
  const host = document.getElementById('trains-delays-banner');
  if (!host || !delaysSrc) return;
  const hide = () => { host.style.display = 'none'; host.innerHTML = ''; invalidateRender('render_delays'); updateTrainsDelayBadge([]); trainsTileDelays = {}; renderTrainsTile(); };
  try {
    const { yamlOk, data, server } = delaysSrc;
    // Лишаємо тільки валідні затримки: увімкнена (show !== false), є номер і додатній час.
    // show: false у рядку ховає саме цю затримку, не видаляючи її з файлу.
    const valid = d => d && d.show !== false && d.number != null && String(d.number).trim() !== '' && parseDelayMinutes(d) > 0;
    const uz = ltdSuburbanDelays().filter(valid);
    const auto = server ? server.delays.filter(valid) : [];
    if (!yamlOk && auto.length === 0 && uz.length === 0) { hide(); return; }
    if (data.show === false) { hide(); return; } // весь блок затримок вимкнено вручну — і автоматичні теж
    const list = Array.isArray(data.delays) ? data.delays : [];
    // Згори — Укрзалізниця (найточніше: прогноз по зупинках), далі «Адмінка ВО», далі ручні;
    // той самий рейс з іншого джерела не повторюємо. Номери звіряємо за цифрами («6037» = «6037/6038»).
    const nums = (n) => String(n == null ? '' : n).split('/').map(x => x.replace(/\D/g, '')).filter(Boolean);
    const seen = new Set();
    const take = (d) => { const ns = nums(d.number); if (ns.some(n => seen.has(n))) return false; ns.forEach(n => seen.add(n)); return true; };
    const uzPicked = uz.filter(take);
    const autoPicked = auto.filter(take);
    const delays = uzPicked.concat(autoPicked, list.filter(d => valid(d) && take(d)));
    const autoNumbers = new Set(autoPicked.map(d => String(d.number).trim()));
    // Час публікації — свій у кожної затримки: Укрзалізниця — час оновлення її таблиці, «Адмінка ВО» — власне updated
    // (або загальне серверне), ручні — updated із файлу.
    const serverUpdated = autoPicked.length ? server.updated : null;
    const stampOf = d => String((d.updated != null && d.updated !== '') ? d.updated
      : (autoNumbers.has(String(d.number).trim()) ? serverUpdated : data.updated) || '').trim();
    updateTrainsDelayBadge(delays); // бейдж на вкладці: є затримки — видно одразу, немає — знімаємо
    trainsTileDelays = {};
    delays.forEach(d => { const k = String(d.number).replace(/\D/g, ''); if (k) trainsTileDelays[k] = parseDelayMinutes(d); });
    renderTrainsTile();

    // Дані УЗ є (сервер їх віддає), але несвіжі — її електричок не показуємо, доки не надійдуть нові: замість
    // «усі за розкладом» — «перевіряємо», а біля інших карток — примітка
    const lost = ltdFails >= 2 && (!ltdOkAt || Date.now() - ltdOkAt > 60 * 1000);
    const uzWait = !!ltdData && !ltdData.off && !ltdPageOk('suburban');
    const subPg = (ltdData && ltdData.pages && ltdData.pages.suburban) || {};
    const uzDown = uzWait && !lost && !!(ltdData.ok && subPg.error);
    const waitTxt = lost ? 'Немає зв\'язку із сервером — спробуємо ще' : uzDown ? 'Укрзалізниця не відповідає — спробуємо ще' : 'Оновлюємо дані Укрзалізниці';
    if (delays.length === 0) {
      // Затримок немає — спокійний зелений статус замість порожнечі; дані УЗ ще оновлюються — нейтральне «перевіряємо»
      if (dataChanged('render_delays', uzWait ? 'wait:' + waitTxt : 'ok')) {
        host.className = 'trains-status-ok' + (uzWait ? ' wait' : '');
        host.innerHTML = uzWait
          ? `<span class="ok-ico">${nxI('🔄', 'refresh')}</span><span class="ok-txt"><span class="ok-title">Перевіряємо затримки електричок…</span><span class="ok-sub">${escapeHTML(waitTxt)}</span></span>`
          : `<span class="ok-ico">${nxI('🚆', 'train')}</span><span class="ok-txt"><span class="ok-title">Усі електрички — за розкладом</span><span class="ok-sub">Затримок зараз немає, гарної дороги!</span></span>`;
      }
      host.style.display = 'flex'; // .trains-status-ok — flex; block тут ламав вирівнювання іконки
      return;
    }
    // Банер затримок — у форматі «Застосунок»: картка на кожну електричку, затримки червоним.
    // Перезбираємо лише коли щось змінилось; розгорнуті зупинки лишаються розгорнутими
    const sub = (uzPicked.length && ltdData.pages && ltdData.pages.suburban) || {};
    const subHm = ltdHm(sub.updated), subAt = +sub.at || Date.parse(sub.at) || 0;
    const foot = uzPicked.length ? `Дані Укрзалізниці${subHm ? ` · оновлено о ${subHm}` : ''}${subAt ? ` · перевірено о ${alarmKyiv(subAt).hms}` : ''}` : '';
    if (!dataChanged('render_delays', { cards: delays.map(d => ({ d: d, at: stampOf(d) })), foot, uzWait: uzWait ? waitTxt : '' })) { host.style.display = 'block'; return; }
    host.className = 'uzc-panel';
    const cards = delays.map((d, i) => d.train ? uzcTrainHtml(d, i, subHm) : uzcPlainHtml(d, stampOf(d))).join('');
    host.innerHTML = `<div class="uzc-head"><span class="uzc-title"><span class="delay-live-dot"></span>Затримки електричок</span><span class="uzc-cnt">${delays.length}</span></div>` +
      `<div class="uzc-sub">Дніпро — Кам'янське — Вільногірськ — П'ятихатки</div>` +
      (uzWait ? `<div class="uzc-note">${nxI('⚠️', 'alert')} ${escapeHTML(waitTxt)} — затримки з її сайту покажемо, щойно надійдуть</div>` : '') +
      cards + (foot ? `<div class="uzc-foot">${escapeHTML(foot)}</div>` : '');
    host.style.display = 'block';
  } catch (e) { logSectionError('затримки електричок', e); invalidateRender('render_delays'); hide(); }
}

// Коли змінилась затримка, яку показує картка (у Вільногірську, а без неї — затримка поїзда). Сторінки УЗ часу зміни
// не дають — його записує наш сервер в історію поїзда t.hist: t — час оновлення таблиці УЗ, де значення побачили
// вперше; d — затримка поїзда; v — у Вільногірську; s — відтоді сервер бачить поїзд (це не зміна); g — зміна сталася
// між оновленнями УЗ g і t. cur — затримка з картки, хв. Відповідь: { at, gap, was, cur } — змінилась;
// { since } — без змін, відколи бачимо; null — історії немає або вона не про ту затримку, що в картці
function uzcChange(t, cur) {
  const h = (Array.isArray(t.hist) ? t.hist : []).filter(e => e && typeof e === 'object' && typeof e.t === 'string' && e.t);
  if (!h.length) return null;
  const shown = (e) => (e.v > 0 ? e.v : e.d > 0 ? e.d : 0);
  if (shown(h[h.length - 1]) !== cur) return null;
  let i = h.length - 1;
  while (i > 0 && shown(h[i - 1]) === cur) i--;
  if (i === 0 && h[0].s) return { since: h[0].t };
  return { at: h[i].t, gap: typeof h[i].g === 'string' ? h[i].g : '', was: i > 0 ? shown(h[i - 1]) : null, cur };
}
// 8 → «8 хв», 63 → «1 год 3 хв», 120 → «2 год»
const uzcMinText = (n) => (n < 60 ? `${n} хв` : `${Math.floor(n / 60)} год${n % 60 ? ` ${n % 60} хв` : ''}`);
// Графа під плитками: коли оновили дані про затримку й коли вона змінилась. Дрібним приглушеним текстом і цілими
// реченнями — щоб цей час не сплутали з розкладом (час поїзда — великий і білий у плитках):
// «↻ Дані про затримку оновлено о 17:08», «▲ Затримка зросла на 3 хв о 17:05 · була +0:10» (▲ — червоним;
// зменшилась — ▼ зеленим), «• Затримка не змінювалась з 16:50»
function uzcLogHtml(t, cur, upd) {
  const c = uzcChange(t, cur), rows = [];
  const row = (ico, cls, html) => `<div class="uzc-lg"><span class="i${cls ? ' ' + cls : ''}" aria-hidden="true">${ico}</span><span>${html}</span></div>`;
  const tm = (s) => `<b>${escapeHTML(s)}</b>`;
  if (upd) rows.push(row('↻', '', `Дані про затримку оновлено о ${tm(upd)}`));
  if (c && c.since) rows.push(row('•', '', `Затримка не змінювалась з ${tm(c.since)}`));
  else if (c) {
    // Сервер довше не бачив поїзд — зміна сталася десь між двома оновленнями
    const when = c.gap ? `між ${tm(c.gap)} і ${tm(c.at)}` : `о ${tm(c.at)}`;
    if (c.was == null || c.was === c.cur) rows.push(row('•', '', `Затримка змінилась ${when}`));
    else {
      const up = c.cur > c.was, cls = up ? 'up' : 'down';
      rows.push(row(up ? '▲' : '▼', cls, `Затримка <em class="${cls}">${up ? 'зросла' : 'зменшилась'} на ${uzcMinText(Math.abs(c.cur - c.was))}</em> ${when}` +
        ` · ${c.was > 0 ? `була ${ltdHmm(c.was)}` : 'до того — вчасно'}`));
    }
  }
  return rows.length ? `<div class="uzc-log">${rows.join('')}</div>` : '';
}

// Картка електрички за даними Укрзалізниці (формат «Застосунок»): № і статус, затримка у Вільногірську — червоним,
// звідки — куди, лінія з електричкою, де вона зараз, плитки «Вільногірськ» і кінцева (прогноз і закреслений розклад),
// графа «коли оновили дані про затримку й коли вона змінилась», причина й розклад по зупинках (розгортається).
// upd — час оновлення даних УЗ
function uzcTrainHtml(d, i, upd) {
  const t = d.train, stops = Array.isArray(t.stops) ? t.stops.filter(Boolean) : [], n = stops.length;
  const hi = stops.findIndex(x => x.here), vi = stops.findIndex(x => /^вільногірськ/i.test(x.name || ''));
  const nm = (x) => escapeHTML(x.name || '');
  const pos = hi >= 0 && hi < n - 1 ? `Зараз між <b>${nm(stops[hi])}</b> і <b>${nm(stops[hi + 1])}</b>`
    : hi >= 0 ? `Прибула до <b>${nm(stops[hi])}</b>` : n ? `Ще не відправилась з <b>${nm(stops[0])}</b>` : '';
  const to = ltdShort(t.to);
  const toTm = t.fc && t.sched && t.fc !== t.sched ? `${escapeHTML(t.fc)} замість ${escapeHTML(t.sched)}` : escapeHTML(t.fc || t.sched || 'куди');
  // Лінія: від першої до останньої зупинки, електричка — посередині між останньою пройденою й наступною
  const at = n > 1 ? Math.max(0, Math.min(100, (hi < 0 ? 0 : (hi + 0.5) / (n - 1)) * 100)).toFixed(1) : 0;
  const track = n > 1 ? `<div class="uzc-track" aria-hidden="true"><div class="uzc-fill" style="width:${at}%"></div><span class="uzc-dot s"></span>` +
    (vi >= 0 ? `<span class="uzc-dot v" style="left:${(vi / (n - 1) * 100).toFixed(1)}%"></span>` : '') +
    `<span class="uzc-dot e"></span><span class="uzc-train" style="left:${at}%">${nxI('🚆', 'train')}</span></div>` : '';
  const tile = (lbl, x, hl) => `<div class="uzc-tile${hl ? ' hl' : ''}"><div class="l">${lbl}</div><div class="t">${ltdTimeHtml(x.sched, x.fc)}</div></div>`;
  const rel = t.reliability && !/висок/i.test(t.reliability) ? `Прогноз: ${escapeHTML(String(t.reliability).toLowerCase())} надійність` : '';
  const why = [t.reason ? escapeHTML(t.reason) : '', rel].filter(Boolean).join(' · ');
  const key = ltdKey(t), open = ltdOpenKeys.has(key), id = `uzc-st-${i}`;
  return `<div class="uzc-card">` +
    `<div class="uzc-top"><span class="uzc-num">№ ${escapeHTML(t.number || '')}</span><span class="uzc-chip"><i></i>${escapeHTML(t.status || 'В дорозі')}</span>` +
      `<span class="uzc-delay"><b>${ltdHmm(parseDelayMinutes(d))}</b><span>затримка</span></span></div>` +
    `<div class="uzc-ends"><span>${escapeHTML(ltdShort(t.from))}<small>звідки</small></span><span>${escapeHTML(to)}<small>${toTm}</small></span></div>` +
    track + (pos ? `<div class="uzc-pos">${pos}</div>` : '') +
    `<div class="uzc-tiles">${tile(nxI('🚉', 'pin') + ' Вільногірськ', t.vil || {}, true)}${tile(nxI('🏁', 'flag') + ' ' + escapeHTML(to), { fc: t.fc, sched: t.sched }, false)}</div>` +
    uzcLogHtml(t, parseDelayMinutes(d), upd) +
    (why ? `<div class="uzc-why">${nxI('ⓘ', 'info')} ${why}</div>` : '') +
    (n ? `<button type="button" class="ltd-stops-btn uzc-btn" aria-expanded="${open}" aria-controls="${id}" data-ltd-key="${escapeHTML(key)}">` +
      `<span class="ltk-closed">Розклад по зупинках · ${n}</span><span class="ltk-opened">Сховати зупинки</span><span class="ltd-caret" aria-hidden="true">⌄</span></button>` +
      `<div class="uzs-list uzc-stops" id="${id}"${open ? '' : ' hidden'}>${ltdStopsHtml(stops, 'електричка тут')}</div>` : '') +
  `</div>`;
}

// Картка затримки з «Адмінки ВО» чи з ручного файлу — даних менше: №, затримка, маршрут, звідки прямує,
// прогноз прибуття до Вільногірська, примітка й коли опублікували
function uzcPlainHtml(d, at) {
  const route = String(d.route == null ? '' : d.route).trim();
  const ends = route.split(/\s+-\s+|\s*(?:→|->|—|–)\s*/).filter(Boolean); // «П'ятихатки → Дніпро» → звідки й куди
  const st = String(d.station == null ? '' : d.station).trim();
  const fc = String(d.forecast == null ? '' : d.forecast).trim();
  const note = String(d.note == null ? '' : d.note).trim();
  return `<div class="uzc-card">` +
    `<div class="uzc-top"><span class="uzc-num">№ ${escapeHTML(String(d.number).trim())}</span>` +
      `<span class="uzc-delay"><b>${ltdHmm(parseDelayMinutes(d))}</b><span>затримка</span></span></div>` +
    (ends.length === 2 ? `<div class="uzc-ends"><span>${escapeHTML(ends[0])}<small>звідки</small></span><span>${escapeHTML(ends[1])}<small>куди</small></span></div>`
      : route ? `<div class="uzc-route">${escapeHTML(route)}</div>` : '') +
    `<div class="uzc-pos">${st ? `Прямує зі ст. <b>${escapeHTML(st)}</b>` : 'Прямує з <b>початкової станції</b>'}</div>` +
    (fc ? `<div class="uzc-tiles one"><div class="uzc-tile hl"><div class="l">${nxI('🚉', 'pin')} Вільногірськ · прогноз прибуття</div><div class="t"><b>${escapeHTML(fc)}</b></div></div></div>` : '') +
    (note ? `<div class="uzc-why">${nxI('ⓘ', 'info')} ${escapeHTML(note)}</div>` : '') +
    (at ? `<div class="uzc-stamp">${nxI('🕐', 'time')} оновлено ${escapeHTML(at)}</div>` : '') +
  `</div>`;
}

async function loadExchangeRates() {
  try {
    const pb = await fetchCachedJson('https://api.privatbank.ua/p24api/pubinfo?exchange&json&coursid=5', 'pb_rates', 30);
    if (Array.isArray(pb)) {
        const usd = pb.find(c => c.ccy === 'USD'); const eur = pb.find(c => c.ccy === 'EUR');
        if (usd && eur) { document.getElementById('usd-buy').textContent = Number(usd.buy).toFixed(2); document.getElementById('usd-sell').textContent = Number(usd.sale).toFixed(2); document.getElementById('eur-buy').textContent = Number(eur.buy).toFixed(2); document.getElementById('eur-sell').textContent = Number(eur.sale).toFixed(2); return; }
    }
  } catch (e) {}
  try {
      const dataMono = await fetchCachedJson('https://api.monobank.ua/bank/currency', 'mono_rates', 60);
      if (Array.isArray(dataMono)) {
          const usd = dataMono.find(c => c.currencyCodeA === 840 && c.currencyCodeB === 980); const eur = dataMono.find(c => c.currencyCodeA === 978 && c.currencyCodeB === 980);
          if (usd && eur) { document.getElementById('usd-buy').textContent = Number(usd.rateBuy).toFixed(2); document.getElementById('usd-sell').textContent = Number(usd.rateSell).toFixed(2); document.getElementById('eur-buy').textContent = Number(eur.rateBuy).toFixed(2); document.getElementById('eur-sell').textContent = Number(eur.rateSell).toFixed(2); return; }
      }
  } catch(e2) {}
  try {
      const dataNbu = await fetchCachedJson('https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json', 'nbu_rates', 60);
      if (Array.isArray(dataNbu)) {
          const usd = dataNbu.find(c => c.cc === 'USD'); const eur = dataNbu.find(c => c.cc === 'EUR');
          if (usd && eur) { document.getElementById('usd-buy').textContent = Number(usd.rate).toFixed(2); document.getElementById('usd-sell').textContent = Number(usd.rate).toFixed(2); document.getElementById('eur-buy').textContent = Number(eur.rate).toFixed(2); document.getElementById('eur-sell').textContent = Number(eur.rate).toFixed(2); }
      }
  } catch(e3) { logSectionError('курс валют', e3); }
}

const UA_MONTHS = ['СІЧНЯ','ЛЮТОГО','БЕРЕЗНЯ','КВІТНЯ','ТРАВНЯ','ЧЕРВНЯ','ЛИПНЯ','СЕРПНЯ','ВЕРЕСНЯ','ЖОВТНЯ','ЛИСТОПАДА','ГРУДНЯ'];

function updateDateTime(){
  try {
    const now = getKyivNow();
    document.getElementById("date").textContent = `${now.getDate()} ${UA_MONTHS[now.getMonth()]} ${now.getFullYear()}`;
    document.getElementById("time-hh").textContent = String(now.getHours()).padStart(2,"0");
    document.getElementById("time-mm").textContent = String(now.getMinutes()).padStart(2,"0");
    document.getElementById("time-ss").textContent = String(now.getSeconds()).padStart(2,"0");
    const days=document.querySelectorAll(".day"); days.forEach(d=>d.classList.remove("active")); let i=now.getDay(); i=i===0?6:i-1; if(days[i]) days[i].classList.add("active");
  } catch(e) {}
}

function buildCarouselHtml(items, typeColor, typeId, isEvent = false) {
  if (NX) return isEvent ? nxEventsHtml(items || []) : nxFeedHtml(items || []);
  if (!items || items.length === 0) { if (isEvent) return `<div class="alert-empty" style="margin-bottom:15px;">Афіш поки немає</div>`; return `<div class="alert-empty">Актуальних повідомлень немає</div>`; }
  const slidesHtml = items.map((item, index) => {
    if(!item) return '';
    if (isEvent) { 
        const photoUrl = item.photo || item.image || item.url; if(!photoUrl) return ''; 
        const dotHtml = item.isNewItem ? '<div style="position:absolute; top:10px; right:10px; width:12px; height:12px; border-radius:50%; background:#ff3366; box-shadow:0 0 10px #ff3366; animation:pulseAlert 2s infinite; z-index:10;" title="Нове"></div>' : '';
        return `<div class="alert-item" style="padding:0; background:transparent; border:none; display:flex; justify-content:center; align-items:center; position:relative;"><img src="${escapeHTML(getDriveImageUrl(photoUrl))}" loading="lazy" decoding="async" style="max-width:100%; max-height:350px; object-fit:contain; border-radius:12px; box-shadow: 0 4px 15px rgba(224, 86, 253, 0.4); cursor:pointer;" alt="Афіша" onclick="openImageModal(windowEventImages, ${index}, event)">${dotHtml}</div>`; 
    } 
    else {
        const dot = item.isNewItem ? NEW_BADGE_HTML : '';
        const textHtml = item.text ? nl2brWithBold(String(item.text)) : '';
        let kindBadge = '';
        if (item._kind === 'communal') kindBadge = '<span class="alert-kind-badge communal" title="Комунальне">🔧</span>';
        else if (item._kind === 'news') kindBadge = '<span class="alert-kind-badge news" title="Новина">📰</span>';
        const titleColor = item._kind === 'news' ? '#00ff9c' : (item._kind === 'communal' ? '#ffcc00' : typeColor);
        const titlePad = kindBadge ? 'padding-right:30px;' : '';
        return `<div class="alert-item">${kindBadge}${item.title ? `<div class="alert-card-title" style="color: ${titleColor}; ${titlePad}">${escapeHTML(item.title)}${dot}</div>` : ''}<div class="alert-card-text">${textHtml}</div></div>`;
    }
  }).join("");
  if (items.length === 1) return `<div class="carousel-wrapper"><div class="carousel-container">${slidesHtml}</div></div>`;
  const dotsHtml = items.map((_, i) => `<div class="carousel-dot ${i === 0 ? 'active' : ''}" style="background: ${i === 0 ? typeColor : 'rgba(255,255,255,0.3)'};"></div>`).join("");
  return `<div class="carousel-wrapper"><div class="carousel-container" id="carousel-${typeId}" onscroll="updateCarouselDots('carousel-${typeId}', 'dots-${typeId}', '${typeColor}')">${slidesHtml}</div><div class="carousel-dots" id="dots-${typeId}">${dotsHtml}</div></div>`;
}

function updateCarouselDots(containerId, dotsId, activeColor) {
  const container = document.getElementById(containerId); const dotsContainer = document.getElementById(dotsId); if (!container || !dotsContainer) return;
  const dots = dotsContainer.children;
  // Крок прокрутки = ширина слайда + gap між слайдами; без gap точка з'їжджала від ~12 слайдів
  const gap = parseFloat(getComputedStyle(container).columnGap) || 0;
  let index = Math.round(container.scrollLeft / (container.clientWidth + gap));
  if (index >= dots.length) index = dots.length - 1;
  if (index < 0) index = 0;
  for (let i = 0; i < dots.length; i++) { if (i === index) { dots[i].classList.add('active'); if(activeColor) dots[i].style.background = activeColor; } else { dots[i].classList.remove('active'); dots[i].style.background = 'rgba(255,255,255,0.3)'; } }
}

function shuffleArray(array) { for (let i = array.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [array[i], array[j]] = [array[j], array[i]]; } return array; }

// Стабильное перемешивание: один раз перемешиваем, потом показываем в том же порядке
function getStableShuffled(array, cacheKey) {
  if (!shuffleCache[cacheKey] || shuffleCache[cacheKey].length !== array.length) {
    // Если кэша нет или количество элементов поменялось — перемешиваем заново
    const indices = array.map((_, i) => i);
    shuffleArray(indices);
    shuffleCache[cacheKey] = indices;
  }
  // Применяем сохранённый порядок (кэш выше уже пересоздан, если размер поменялся)
  const result = [];
  shuffleCache[cacheKey].forEach(i => { if (array[i] !== undefined) result.push(array[i]); });
  return result;
}

function isVilnohirsk(str) { if (!str) return false; const lower = String(str).toLowerCase(); return lower.includes('вільногірськ') || lower.includes('вильногорск') || lower.includes('вільно') || lower.includes('вильно') || lower.includes('vilnohirsk'); }

async function loadAlerts() {
  try {
    const d = await fetchCachedJson('https://vilnohirsk-alerts-production.up.railway.app/api/alert', 'alerts_api', 5);
    const communalAlerts = (d && Array.isArray(d.communal)) ? d.communal.filter(i => i && i.show) : [];
    const newsAlerts = (d && Array.isArray(d.news)) ? d.news.filter(i => i && i.show) : [];

    markNewItems(communalAlerts, 'communal');
    markNewItems(newsAlerts, 'news');

    // Об'єднана стрічка: спочатку комунальні, потім новини; кожному проставляємо тип для іконки-мітки
    communalAlerts.forEach(i => i._kind = 'communal');
    newsAlerts.forEach(i => i._kind = 'news');
    const feedAlerts = [...communalAlerts, ...newsAlerts];

    checkNotification('communal', communalAlerts);
    checkNotification('news', newsAlerts);
    updateCommunalTabBadge(feedAlerts.length);

    if (dataChanged('render_feed', feedAlerts)) {
      document.getElementById("alert-feed-content").innerHTML = buildCarouselHtml(feedAlerts, '#ffcc00', 'feed');
    }
  } catch(e) { logSectionError('новини', e); invalidateRender('render_feed'); const fc = document.getElementById("alert-feed-content"); if (fc) fc.innerHTML = `<div class="empty-msg">Помилка завантаження</div>`; }
}

async function loadEventsData() {
  try {
    const API_URL = atob('aHR0cHM6Ly9yYXcuZ2l0aHVidXNlcmNvbnRlbnQuY29tL2RlbnJpczg3L3ZpbG5vaGlyc2stZXZlbnRzL21haW4vZXZlbnRzLmpzb24=');
    const eventAlerts = await fetchCachedJson(API_URL, 'events_api', 5);
    const activeEvents = Array.isArray(eventAlerts) ? eventAlerts.filter(i => i && i.show !== false) : [];
    // Афіша без фото не рендерить слайд — працюємо лише з тими, де є зображення,
    // інакше індекси модалки та точки каруселі з'їжджають відносно слайдів
    const eventsWithPhotos = activeEvents.filter(ev => ev && (ev.photo || ev.image || ev.url));

    markNewItems(eventsWithPhotos, 'events');
    checkNotification('events', eventsWithPhotos);
    updateEventsTabBadge(eventsWithPhotos.length);

    windowEventImages = eventsWithPhotos.map(ev => getDriveImageUrl(ev.photo || ev.image || ev.url));
    if (dataChanged('render_events', eventsWithPhotos)) {
      document.getElementById("alert-events-content").innerHTML = buildCarouselHtml(eventsWithPhotos, '#FF3366', 'events', true);
    }
  } catch(e) { logSectionError('афіші', e); invalidateRender('render_events'); document.getElementById("alert-events-content").innerHTML = `<div class="empty-msg" style="margin-bottom:15px;">Афіш поки немає</div>`; }
}

async function loadPhonebookData() {
  const container = document.getElementById('city-guide-list-content');
  if (!container) return; // розділ тимчасово вимкнено — блока може не бути в розмітці
  if (MAINTENANCE_TABS['city-guide-tab']) return; // довідник на технічному обслуговуванні — не вантажимо
  try {
    const data = await fetchCachedJson('https://vilnohirsk-phonebook-production.up.railway.app/api/phonebook', 'phonebook_api', 30);
    const categoriesData = data.categories || data; if (!categoriesData || !Array.isArray(categoriesData)) throw new Error('Invalid format');
    phonebookRawData = categoriesData; 
    checkNotification('guide', phonebookRawData);
    renderPhonebook(phonebookRawData);
  } catch (e) { logSectionError('довідник', e); container.innerHTML = '<div class="empty-msg" style="color:#ff4d4d;">Помилка завантаження довідника</div>'; }
}

// Українські закінчення при числі: 1 номер, 2 номери, 5 номерів.
// Окремо винесено 11-14 — вони завжди "багато" (11 номерів, а не 11 номер).
function pluralUk(n, one, few, many) {
  const abs = Math.abs(Math.round(n) || 0), d = abs % 10, h = abs % 100;
  if (d === 1 && h !== 11) return one;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return few;
  return many;
}

// ── Стан номера ──────────────────────────────────────────────────────────────
// База довідника тримає в кожного запису поле verified: true — передзвонили
// й підтвердили, false — номер є, але ніхто не перевіряв. Третього стану нема.
// Пізніше апі почне віддавати ще й готовий об'єкт status із підписами; тоді
// беремо підпис звідти, а поки малюємо своїми. Якщо полів нема взагалі
// (стара відповідь апі) — позначки й фільтр просто не показуємо.
let phonebookFilter = 'all';   // all | verified | unverified

function pbHasMark(item) {
  if (!item) return false;
  if (item.status && typeof item.status.verified === 'boolean') return true;
  return item.verified === true || item.verified === false;
}
function pbIsVerified(item) {
  if (!item) return false;
  if (item.status && typeof item.status.verified === 'boolean') return item.status.verified;
  return item.verified === true;
}
function pbMarkHtml(item) {
  if (!pbHasMark(item)) return '';
  const ok = pbIsVerified(item);
  const st = item.status || {};
  const label = st.label || (ok ? 'Перевірено' : 'Не перевірено');
  const hint = st.hint || (ok ? 'Ми передзвонили: людина справді цим займається'
                              : 'Номер ще ніхто не підтверджував');
  const icon = ok ? '\u2713' : '\u25cb';
  return `<span class="pb-mark ${ok ? 'pb-mark-ok' : 'pb-mark-no'}" title="${escapeHTML(hint)}">`
       + `<i aria-hidden="true">${icon}</i>${escapeHTML(label)}</span>`;
}

// Перемикач фільтра. event.stopPropagation() у кнопці НЕ прикраса: перемальовка
// списку виносить натиснуту кнопку з документа, і глобальний обробник кліку,
// перевіряючи closest('.market-group') уже у від'єднаного вузла, отримав би
// null і згорнув усю шухляду розділу.
function pbSetFilter(value) {
  phonebookFilter = value;
  const input = document.getElementById('pb-search');
  renderPhonebook(phonebookRawData, input ? input.value : '');
}

function renderPhonebook(categories, searchQuery = '') {
  const container = document.getElementById('city-guide-list-content'); if (!container) return;
  let html = ''; let hasResults = false; const query = searchQuery.toLowerCase().trim();
  if (!Array.isArray(categories)) return;
  // Лічильники рахуємо тут-таки, з тих самих даних, які малюємо. Тому додали
  // чи прибрали номер у базі — цифра поїде за ним сама, руками правити нічого.
  let allPhones = 0, allItems = 0, allCats = 0, foundPhones = 0, foundItems = 0;
  let marked = 0, allOk = 0;
  // Зірочка «В обране» (кабінет)
  const favKeys = new Set(myFavs().map(f => f.k));
  pbFavIndex = {};
  categories.forEach((cat) => {
     if (!cat || !cat.items || !Array.isArray(cat.items)) return;
     let itemsHtml = ''; let categoryHasMatch = false; let catItems = 0;
     const catName = cat.name || cat.category || 'Різне';
     cat.items.forEach(item => {
        if (!item) return; const safeTitle = (item.title || item.name || '').toString(); const titleMatch = safeTitle.toLowerCase().includes(query);
        const phonesArray = pbPhones(item);
        catItems++; allItems++; allPhones += phonesArray.length;
        const hasMark = pbHasMark(item), isOk = pbIsVerified(item);
        if (hasMark) { marked++; if (isOk) allOk++; }
        const phoneMatch = phonesArray.some(p => p.toString().includes(query));
        const passFilter = phonebookFilter === 'all' || (phonebookFilter === 'verified') === isOk;
        if (passFilter && (query === '' || titleMatch || phoneMatch)) {
            categoryHasMatch = true; hasResults = true; foundItems++; foundPhones += phonesArray.length;
            let phonesHtml = phonesArray.map(p => { let clean = p.toString().replace(/[^0-9+]/g, ''); return `<a href="tel:${clean}" class="pb-phone-btn" onclick="event.stopPropagation();">${escapeHTML(p)}</a>`; }).join('');
            let markHtml = pbMarkHtml(item);
            if (safeTitle) {
              const k = myFavKey(catName, safeTitle), on = favKeys.has(k);
              pbFavIndex[k] = { k: k, t: safeTitle, p: phonesArray.map(String), c: String(catName) };
              markHtml = `<div class="pb-tile-tags">${markHtml}<button type="button" class="pb-fav${on ? ' on' : ''}" data-k="${escapeHTML(k)}" aria-pressed="${on ? 'true' : 'false'}" aria-label="${escapeHTML((on ? 'Прибрати з обраного: ' : 'Додати в обране: ') + safeTitle)}" onclick="event.stopPropagation(); pbToggleFav(this)">${on ? '★' : '☆'}</button></div>`;
            }
            itemsHtml += `<div class="pb-tile${isOk ? ' pb-tile-ok' : ''}"><div class="pb-tile-main"><div class="pb-tile-title">${escapeHTML(safeTitle)}</div>${markHtml}</div><div class="pb-tile-phones">${phonesHtml}</div></div>`;
        }
     });
     if (catItems) allCats++;
     if (categoryHasMatch) { const safeCatName = catName; const safeCatIcon = cat.icon || '📌'; html += `<div class="pb-category-section"><div class="pb-category-header"><span>${escapeHTML(safeCatIcon)}</span> ${escapeHTML(safeCatName)}</div><div class="pb-grid">${itemsHtml}</div></div>`; }
  });
  // Рядок підсумку над списком: без пошуку — скільки всього в базі,
  // під час пошуку — скільки збіглось. Обидва числа з одного проходу вище.
  const big = (v) => `<b class="pb-stats-num">${v}</b>`;
  const plain = query === '' && phonebookFilter === 'all';
  const statsHtml = plain
    ? `<div class="pb-stats"><span class="pb-stats-main"><span class="pb-stats-ico" aria-hidden="true">${nxI('\u{1F4C7}', 'phone')}</span>${big(allPhones)} ${pluralUk(allPhones, 'номер', 'номери', 'номерів')}</span><span class="pb-stats-sub">${allItems} ${pluralUk(allItems, 'запис', 'записи', 'записів')}</span><span class="pb-stats-sub">${allCats} ${pluralUk(allCats, 'категорія', 'категорії', 'категорій')}</span></div>`
    : `<div class="pb-stats"><span class="pb-stats-main"><span class="pb-stats-ico" aria-hidden="true">${nxI('\u{1F50D}', 'search')}</span>Знайдено ${big(foundItems)} ${pluralUk(foundItems, 'запис', 'записи', 'записів')}</span><span class="pb-stats-sub">${foundPhones} ${pluralUk(foundPhones, 'номер', 'номери', 'номерів')}</span></div>`;

  // Фільтр за станом показуємо, лише коли база взагалі несе позначки: на старій
  // відповіді апі (без verified) розділ має лишитись точно таким, як був.
  // Запис без поля вважаємо неперевіреним — це те саме, що «ніхто не підтверджував».
  const chip = (value, text) => `<button type="button" class="pb-chip${phonebookFilter === value ? ' pb-chip-on' : ''}" aria-pressed="${phonebookFilter === value}" onclick="event.stopPropagation(); pbSetFilter('${value}')">${text}</button>`;
  const chipsHtml = marked
    ? `<div class="pb-chips">${chip('all', 'Усі \u00b7 ' + allItems)}${chip('verified', '\u2713 Перевірені \u00b7 ' + allOk)}${chip('unverified', 'Не перевірені \u00b7 ' + (allItems - allOk))}</div>`
      + `<div class="pb-mark-note"><b>\u2713 Перевірено</b> означає, що ми передзвонили і людина справді цим займається.</div>`
    : '';

  const emptyHtml = query !== ''
    ? '<div class="empty-msg" style="font-size: 14px;">За вашим запитом нічого не знайдено \u{1F614}</div>'
    : '<div class="empty-msg" style="font-size: 14px;">У цьому фільтрі поки порожньо</div>';
  // Чіпи малюємо навіть на порожньому результаті: інакше з фільтра, який нічого
  // не знайшов, не буде як вийти — кнопки «Усі» просто не лишиться на екрані.
  container.innerHTML = (hasResults ? statsHtml : '') + chipsHtml + (hasResults ? html : emptyHtml);
}

// Номери запису довідника: масив, рядок через кому чи одне поле phone
function pbPhones(item) {
  if (!item) return [];
  if (Array.isArray(item.phones)) return item.phones;
  if (typeof item.phones === 'string') return item.phones.split(',').map(p => p.trim()).filter(Boolean);
  return item.phone ? [item.phone] : [];
}

// Debounce поиска по справочнику
function filterPhonebook() { 
    const input = document.getElementById('pb-search'); 
    if (!phonebookRawData || !input) return;
    clearTimeout(phonebookSearchTimer);
    phonebookSearchTimer = setTimeout(() => {
        renderPhonebook(phonebookRawData, input.value);
    }, 200);
}

// =========================================================================
// === ВИВІЗ СМІТТЯ: графік сміттєвоза з data/smittya.yaml ===
// =========================================================================
// show: false у файлі ховає вкладку цілком. Час у будні — поле time,
// у неділю — sunday; якщо sunday нема, у неділю діє той самий час.
let allGarbageRoutes = [];
let garbageUpdated = '';
let garbageState = 'loading'; // loading | ready | off (show: false) | error — для «Мого дня» в кабінеті
let garbageSearchTimer = null;

// Пошукова нормалізація поверх спільної foldForSearch: ще й латинські a/b/v
// одразу після цифри стають кириличними а/б/в — «55a» з англійської
// розкладки має знайти «55а».
function smFold(value) {
  return foldForSearch(value)
    .replace(/(\d)([abv])/g, (m, d, c) => d + ({ a: 'а', b: 'б', v: 'в' })[c]);
}
const SM_STREET_PREFIX = /^(вул\.?|вулиця|б\.?|бульвар|бул\.?)\s*/;

// "вул. Центральна 53, 55, 55а" → { street: "центральна", houses: ["53","55","55а"] }
// Зупинка без номерів («вул. Степова») означає всю вулицю.
function smParseAddress(address) {
  const clean = smFold(address).replace(SM_STREET_PREFIX, '');
  const m = clean.match(/^(.*?)\s+(\d.*)$/);
  if (!m) return { street: clean.trim(), houses: [] };
  return { street: m[1].trim(), houses: m[2].split(',').map(h => h.trim()).filter(Boolean) };
}

// Запит «Центральна 55» ділимо на вулицю й номер будинку. Номер звіряємо
// ЦІЛИМ, а не підрядком: інакше «Центральна 5» знаходило б і 55, і 57, і
// людина бачила б чужий час. Якщо точних збігів нема зовсім — пробуємо той
// самий номер із дробом чи літерою («Молодіжна 16» → 16/1, 16а), але не інший
// будинок: «Садова 3» не повинна знаходити 30/21 — це чужий дім і чужий час.
function smParseQuery(raw) {
  const tokens = smFold(raw).replace(/([a-zа-я])(\d)/g, '$1 $2').replace(/,/g, ' ')
    .split(/\s+/).filter(t => t && !/^(вул\.?|вулиця|б\.?|бульвар|бул\.?)$/.test(t));
  return {
    street: tokens.filter(t => !/^\d/.test(t)),
    house: tokens.find(t => /^\d/.test(t)) || null,
  };
}
function smStopMatches(stop, q, loose) {
  const a = smParseAddress(stop.address);
  if (q.street.length && !q.street.every(t => a.street.includes(t))) return false;
  if (!q.house) return q.street.length > 0;
  if (!a.houses.length) return q.street.length > 0; // уся вулиця — лише коли вулицю назвали
  return a.houses.some(h => h === q.house
    || (loose && h.startsWith(q.house) && !/\d/.test(h.charAt(q.house.length))));
}

function smMinutes(t) { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '')); return m ? (+m[1]) * 60 + (+m[2]) : null; }
function smSpan(times) {
  const ok = times.filter(t => smMinutes(t) != null).sort((a, b) => smMinutes(a) - smMinutes(b));
  return ok.length ? (ok.length > 1 && ok[0] !== ok[ok.length - 1] ? ok[0] + '–' + ok[ok.length - 1] : ok[0]) : '';
}

function renderGarbage(query) {
  const box = document.getElementById('garbage-list-content'); if (!box) return;
  const isSunday = getKyivNow().getDay() === 0;
  const q = smParseQuery(query || '');
  const searching = q.street.length > 0 || !!q.house;

  // Точний пошук, а якщо порожньо — за початком номера
  let loose = false;
  const pick = (lz) => allGarbageRoutes.map(r => ({ route: r, stops: r.stops.filter(st => smStopMatches(st, q, lz)) }))
                                       .filter(x => x.stops.length);
  let groups = searching ? pick(false) : allGarbageRoutes.map(r => ({ route: r, stops: r.stops }));
  if (searching && !groups.length && q.house) { groups = pick(true); loose = groups.length > 0; }

  const found = groups.reduce((n, g) => n + g.stops.length, 0);
  // У неділю великим стоїть недільний час — кажемо про це прямо, щоб
  // ніхто не сплутав його з буднім.
  const sundayNote = isSunday ? '<div class="sm-sunday">Сьогодні неділя — великим показано недільний час</div>' : '';
  let html = (garbageUpdated ? `<div class="sm-updated">Графік станом на ${escapeHTML(garbageUpdated)}</div>` : '') + sundayNote;
  if (searching) {
    html += found
      ? `<div class="sm-found">Знайдено ${found} ${pluralUk(found, 'зупинку', 'зупинки', 'зупинок')}${loose ? ' <span>(точного номера нема — показуємо схожі)</span>' : ''}</div>`
      : `<div class="empty-msg" style="font-size: 13px; line-height: 1.5;">Такої адреси в графіку поки нема${NX ? '' : ' \u{1F614}'}<br><span style="font-size: 11px; opacity: 0.7;">Спробуйте лише назву вулиці. Графік ще доповнюється — якщо вашого будинку нема, напишіть нам.</span></div>`;
  }

  groups.forEach(({ route, stops }) => {
    const all = route.stops;
    const weekSpan = smSpan(all.map(s => s.time));
    const sunSpan = smSpan(all.map(s => s.sunday));
    // Шапка поводиться так само, як рядки зупинок: великим — час, що діє
    // сьогодні, дрібним — інший. Інакше в неділю вони суперечили б одне одному.
    const sunNow = isSunday && !!sunSpan;
    const bigSpan = sunNow ? sunSpan : weekSpan;
    const smallSpan = sunNow ? 'пн–сб ' + weekSpan : (sunSpan ? 'нд ' + sunSpan : '');
    const spanHtml = !weekSpan
      ? '<span class="sm-span sm-span-none">час уточнюється</span>'
      : `<span class="sm-span">${escapeHTML(bigSpan)}${smallSpan ? `<small>${escapeHTML(smallSpan)}</small>` : ''}</span>`;

    const rows = stops.map(st => {
      const main = isSunday && st.sunday ? st.sunday : st.time;
      const second = isSunday && st.sunday ? (st.time ? 'пн–сб ' + st.time : '') : (st.sunday ? 'нд ' + st.sunday : '');
      const timeHtml = main
        ? `<b>${escapeHTML(main)}</b>${second ? `<small>${escapeHTML(second)}</small>` : ''}`
        : '<b class="sm-notime">—</b>';
      return `<div class="sm-stop"><div class="sm-time">${timeHtml}</div><div class="sm-addr">${escapeHTML(st.address)}</div></div>`;
    }).join('');

    html += `<div class="sm-route"><div class="sm-route-head"><span class="sm-route-name">${escapeHTML(route.name)}</span>${spanHtml}</div>`
          + `<div class="sm-stops">${rows}</div></div>`;
  });

  if (!searching && !groups.length) html += '<div class="empty-msg">Графік поки порожній</div>';
  box.innerHTML = html;
}

function filterGarbage() {
  const input = document.getElementById('sm-search'); if (!input) return;
  clearTimeout(garbageSearchTimer);
  garbageSearchTimer = setTimeout(() => renderGarbage(input.value), 200);
}

async function loadGarbageData() {
  const box = document.getElementById('garbage-list-content'); if (!box) return;
  if (!yamlReady('smittya', loadGarbageData, () => showSectionFailure('garbage-list-content', 'loadGarbageData', 'smittya'))) return;
  try {
    const res = await fetch('./data/smittya.yaml?v=' + Date.now());
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = jsyaml.load(await res.text()) || {};

    // show: false — ховаємо саму вкладку. Через style, а не атрибут hidden:
    // так вкладку не «воскресить» чиєсь правило display у стилях.
    const tabBtn = document.querySelector('#market-tabs .tab-btn[onclick*="garbage-tab"]');
    if (tabBtn) tabBtn.style.display = data.show === false ? 'none' : '';
    if (data.show === false) { garbageState = 'off'; cabMineRefresh(); return; }

    const routes = (Array.isArray(data.routes) ? data.routes : [])
      .filter(r => r && Array.isArray(r.stops))
      .map(r => ({
        name: String(r.name || 'Маршрут'),
        stops: r.stops.filter(st => st && String(st.address || '').trim() !== '').map(st => ({
          address: String(st.address).trim(),
          time: st.time != null ? String(st.time).trim() : '',
          sunday: st.sunday != null ? String(st.sunday).trim() : '',
        })),
      }))
      .filter(r => r.stops.length);
    allGarbageRoutes = routes;
    garbageUpdated = data.updated ? String(data.updated) : '';
    garbageState = 'ready'; cabMineRefresh();
    if (dataChanged('render_garbage', { routes, updated: garbageUpdated })) {
      const input = document.getElementById('sm-search');
      renderGarbage(input ? input.value : '');
    }
  } catch (e) {
    logSectionError('вивіз сміття', e); invalidateRender('render_garbage');
    if (!allGarbageRoutes.length) { garbageState = 'error'; cabMineRefresh(); }
    box.innerHTML = '<div class="empty-msg" style="color: #ff6b6b;">Не вдалося завантажити графік</div>';
  }
}

function buildDropdown(id, photosHtml, details) {
  const items = details.map(d => `<div class="shop-inner-item"><span class="detail-icon">${d.icon}</span><div style="width: 100%;"><b>${escapeHTML(d.label)}:</b><br>${d.value}</div></div>`).join('');
  return `<div class="shop-details-dropdown" id="${id}" onclick="event.stopPropagation()"><div class="shop-inner-list">${photosHtml}${items}</div></div>`;
}

function toggleShop(detailsId, tileElement) {
  const dropdown = document.getElementById(detailsId); if (!dropdown) return;
  const isOpen = dropdown.classList.contains('open'); closeAllShopDropdowns();
  if (!isOpen) { dropdown.classList.add('open'); tileElement.classList.add('tile-active'); const grid = tileElement.closest('.shops-tile-grid'); if (grid) { setTimeout(() => { grid.style.paddingBottom = (dropdown.scrollHeight + 15) + 'px'; }, 50); } }
}

// «Магазини» й «Акції»: неонові картки й вікно для читання замість шторки (js/ogoloshennya.js)
function renderShops(shopsData) {
  const container = document.getElementById('shopping-list-content');
  if (NX) {
    container.innerHTML = `<div class="og-note og-mid">Якщо бажаєте додати свій магазин, пишіть у Telegram <a href="https://t.me/vilnohirsk" target="_blank" rel="noopener">@vilnohirsk</a></div><div class="og-g og-gf">${shopsData.map((shop, i) => ogShopCard(shop, 'shop-detail-' + i)).join('')}</div>`;
    return;
  }
  let html = '<div style="text-align: center; margin-bottom: 12px; font-size: 11px; color:rgba(255,255,255,0.7); font-weight: 600;">Якщо бажаєте додати свій магазин, пишіть у Telegram <a href="https://t.me/vilnohirsk" target="_blank" rel="noopener" style="color: var(--time-green); text-decoration: none; font-weight: 800;">@vilnohirsk</a></div><div class="shops-tile-grid">';
  if (!shopsData || !Array.isArray(shopsData) || shopsData.length === 0) { container.innerHTML = html + '<div class="empty-msg">Оголошень поки немає</div>'; return; }
  shopsData.forEach((shop, index) => {
    if(!shop) return;
    const safeName = shop.name != null ? String(shop.name).trim() : ""; const displayName = safeName !== "" ? safeName : "Оголошення " + (index + 1);
    const detailsId = 'shop-detail-' + index; const isVip = isVipFlag(shop.vip); const vipClass = isVip ? 'vip-tile' : ''; const vipBadge = isVip ? '<div class="vip-badge">VIP</div>' : '';
    
    let rawPhoto = Array.isArray(shop.photos) && shop.photos.length > 0 ? shop.photos[0] : (shop.photo || shop.image || '');
    let photoUrl = getDriveImageUrl(rawPhoto);
    const photoHtml = photoUrl ? `<img src="${escapeHTML(photoUrl)}" alt="Фото" loading="lazy" decoding="async" onload="this.style.opacity='1'" style="opacity:0; transition:opacity 0.3s ease;">` : `<span style="font-size:28px;">🛍️</span>`;
    
    const shopLink = safeHttpUrl(shop.instagram, true); // лише http(s): javascript: тощо — просто текстом
    const titleHtml = shopLink ? `<a href="${escapeHTML(shopLink)}" target="_blank" rel="noopener" style="color:inherit; text-decoration:none;" onclick="event.stopPropagation();">${escapeHTML(displayName)} 🔗</a>` : escapeHTML(displayName);
    let phoneHtml = 'Не вказано';
    if (shop.phone && String(shop.phone).trim() !== "") { phoneHtml = String(shop.phone).split(',').map(p => `<a href="tel:${p.replace(/[^0-9+]/g, '')}" class="shop-phone-link" onclick="event.stopPropagation();">${escapeHTML(p.trim())}</a>`).join('<br>'); }
    
    const isContactless = shop.contactless === true || shop.contactless === 'true' || shop.contactless === '✅';
    let photosHtml = ''; let photosArray = Array.isArray(shop.photos) ? shop.photos : (photoUrl ? [photoUrl] : []);
    if (photosArray.length > 0) { photosHtml = `<div class="gallery-preview" onclick="openImageModal(JSON.parse(decodeURIComponent('${packForAttr(photosArray.map(getDriveImageUrl))}')), 0, event)"><img alt="Фото магазину" src="${escapeHTML(getDriveImageUrl(photosArray[0]))}" loading="lazy" decoding="async" onload="if(recalcDropdownHeight) recalcDropdownHeight(this); this.style.opacity='1'" style="opacity:0; transition:opacity 0.3s ease;"><div class="gallery-text">🔍 Збільшити фото</div></div>`; }
    
    const dot = shop.isNewItem ? NEW_BADGE_HTML : '';
    const dropdownHtml = buildDropdown(detailsId, photosHtml, [ {icon: '📍', label: 'Адреса', value: escapeHTML(shop.address) || "Не вказано"}, {icon: '🕒', label: 'Графік роботи', value: shop.schedule ? nl2br(String(shop.schedule)) : 'Не вказано'}, {icon: '💳', label: 'Термінал', value: isContactless ? '✅' : '❌'}, {icon: '📞', label: 'Телефон(и)', value: phoneHtml} ]);
    html += `<div class="shop-tile ${vipClass}" onclick="toggleShop('${detailsId}', this)">${vipBadge}<div class="shop-tile-photo">${photoHtml}</div><div class="shop-tile-cat">${escapeHTML(shop.category) || "Магазин"}</div><div class="shop-tile-name">${titleHtml}${dot}</div><div class="shop-tile-chevron">Деталі ▾</div>${dropdownHtml}</div>`;
  });
  container.innerHTML = html + '</div>';
}

async function loadShopsData() {
  try {
    const d = await fetchCachedJson('https://vilnohirsk-shops-production.up.railway.app/api/shops', 'shops_api', 5);
    let itemsArray = d.shops || d.items || (Array.isArray(d) ? d : []);
    const activeShops = itemsArray.filter(shop => shop && shop.name && String(shop.name).trim() !== ""); 
    markNewItems(activeShops, 'shopping');
    checkNotification('shopping', activeShops);
    
    if (!activeShops || activeShops.length === 0) { document.getElementById('shopping-list-content').innerHTML = '<div class="empty-msg">Оголошень поки немає</div>'; return; }
    const vipShops = activeShops.filter(shop => isVipFlag(shop.vip));
    const regularShops = activeShops.filter(shop => !isVipFlag(shop.vip));
    // Стабильное перемешивание — не прыгает при автообновлении
    const finalShops = [...vipShops, ...getStableShuffled(regularShops, 'shops')];
    if (dataChanged('render_shops', finalShops)) renderShops(finalShops);
  } catch(e) { logSectionError('магазини', e); invalidateRender('render_shops'); document.getElementById('shopping-list-content').innerHTML = `<div class="empty-msg" style="color: #ff6b6b;">Помилка завантаження магазинів</div>`; }
}

function renderPromosList(items) {
  const cont = document.getElementById('promos-list-content');
  if (!items || !items.length) { cont.innerHTML = NX ? nxEmpty('tag', 'Активних пропозицій немає') : '<div class="empty-msg">Активних пропозицій немає</div>'; return; }
  if (NX) { cont.innerHTML = `<div class="og-g og-gf">${items.map((item, i) => ogPromoCard(item, 'promo-detail-' + i)).join('')}</div>`; return; }
  let html = '<div class="shops-tile-grid">';
  items.forEach((item, i) => {
    const id = 'promo-detail-' + i; 
    let thumbUrl = item.photos && item.photos.length > 0 ? getDriveImageUrl(item.photos[0]) : '';
    const thumb = thumbUrl ? `<img alt="Фото акції" src="${escapeHTML(thumbUrl)}" loading="lazy" decoding="async" onload="this.style.opacity='1'" style="object-fit: contain; width: 100%; height: 100%; opacity:0; transition:opacity 0.3s ease;">` : `<span style="font-size:28px;">🔥</span>`;
    let photosHtml = '';
    if (item.photos && item.photos.length > 0) { photosHtml = `<div class="gallery-preview" onclick="openImageModal(JSON.parse(decodeURIComponent('${packForAttr(item.photos.map(getDriveImageUrl))}')), 0, event)"><img alt="Фото акції" src="${escapeHTML(getDriveImageUrl(item.photos[0]))}" loading="lazy" decoding="async" onload="if(recalcDropdownHeight) recalcDropdownHeight(this); this.style.opacity='1'" style="opacity:0; transition:opacity 0.3s ease;"><div class="gallery-text">🔍 Збільшити фото</div></div>`; }
    
    // Посилання виймаємо з сирого тексту ДО екранування: інакше & в URL
    // перетворювався на &amp; і адреса з параметрами ламалась подвійним екрануванням
    let extractedLink = '';
    const rawText = String(item.description || '').replace(/(https?:\/\/[^\s<]+)/g, function(match) {
        if (!extractedLink) extractedLink = match; // у кнопку йде ПЕРШЕ посилання з опису
        return '';
    });
    let finalDesc = nl2br(rawText).replace(/^(<br>|\s)+/, '').replace(/(<br>|\s)+$/, '').trim();

    let buttonHtml = '';
    if (extractedLink) {
        buttonHtml = `<a href="${escapeHTML(extractedLink)}" target="_blank" rel="noopener" onclick="event.stopPropagation();" style="display: flex; justify-content: center; align-items: center; gap: 8px; width: 100%; box-sizing: border-box; margin-top: 8px; margin-bottom: 12px; padding: 12px 10px; background: linear-gradient(135deg, #00ff9c, #00b8ff); color: #0b1d3a; font-weight: 800; font-size: 14px; text-decoration: none; border-radius: 12px; box-shadow: 0 4px 15px rgba(0, 255, 156, 0.3); text-transform: uppercase; letter-spacing: 0.5px;"><span style="font-size: 18px;">🚀</span><span>Перейти на сайт</span></a>`;
    }

    let descBlockHtml = finalDesc ? `<div class="shop-inner-item" style="margin-bottom: 10px;"><span class="detail-icon">📋</span><div style="width: 100%; font-size: 12px; color: rgba(255,255,255,0.95); line-height: 1.5; text-align: left;">${finalDesc}</div></div>` : '';

    let phoneVal = escapeHTML(item.phone || '').trim();
    let phoneBlockHtml = '';
    if (phoneVal) {
        let phoneHtml = '';
        if (/\d/.test(phoneVal)) {
            phoneHtml = `<a href="tel:${phoneVal.replace(/[^0-9+]/g, '')}" class="shop-phone-link">${phoneVal}</a>`;
        } else {
            phoneHtml = `<span style="color:#00ff9c; font-weight:700;">${phoneVal}</span>`;
        }
        phoneBlockHtml = `<div class="shop-inner-item" style="margin-bottom: 0;"><span class="detail-icon">📞</span><div style="width: 100%;"><b>Зв'язок:</b><br>${phoneHtml}</div></div>`;
    }

    let dropdownInnerHtml = descBlockHtml + photosHtml + phoneBlockHtml + buttonHtml;
    let dropdownHtml = '';
    let chevronHtml = '';
    
    if (dropdownInnerHtml) {
        dropdownHtml = `<div class="shop-details-dropdown" id="${id}" onclick="event.stopPropagation()">
            <div class="shop-inner-list" style="padding: 10px; text-align: left;">
                ${dropdownInnerHtml}
            </div>
        </div>`;
        chevronHtml = `<div class="shop-tile-chevron" style="color: #ff9f43; background: rgba(255,159,67,0.1);">Детальніше ▾</div>`;
    }
    
    const isVip = isVipFlag(item.vip);
    const tileClass = isVip ? 'shop-tile promo-tile vip-tile' : 'shop-tile promo-tile';
    const badgeHtml = isVip ? '<div class="vip-badge" style="background: linear-gradient(135deg, #ffcc00, #ff8800); color: #000; box-shadow: 0 4px 10px rgba(255,204,0,0.4);">VIP АКЦІЯ</div>' : '<div class="vip-badge promo-badge">АКЦІЯ</div>';
    
    const dot = item.isNewItem ? NEW_BADGE_HTML : '';
    html += `<div class="${tileClass}" onclick="toggleShop('${id}', this)">${badgeHtml}<div class="shop-tile-photo">${thumb}</div><div class="shop-tile-cat" style="color: #fff; font-size: 11px;">${escapeHTML(item.shop || 'Не вказано')}</div><div class="card-row" style="margin-bottom: 6px;"><span class="card-price" style="color: var(--highlight-color); font-size: 14px; white-space: normal !important; overflow: visible !important; text-overflow: clip !important; word-break: break-word; line-height: 1.2; display: block;">${escapeHTML(item.discount || '')}</span></div><div class="shop-tile-name" style="font-size: 14px; margin-bottom: 5px;">${escapeHTML(item.title || '')}${dot}</div><div style="font-size: 10px; color: rgba(255,255,255,0.7); font-weight: 700; margin-bottom: 5px;">⏳ Діє: <span style="color:#ffcc00;">${escapeHTML(item.validUntil || '-')}</span></div>${chevronHtml}${dropdownHtml}</div>`;
  });
  cont.innerHTML = html + '</div>';
}

async function loadPromosData() {
  try {
    const data = await fetchCachedJson(PROMOS_API_URL, 'promos_api', 5);
    let itemsArray = [];
    if (Array.isArray(data)) itemsArray = data; else if (data && Array.isArray(data.promos)) itemsArray = data.promos;
    const activeItems = itemsArray.filter(item => item && item.active !== false);
    
    markNewItems(activeItems, 'promos');
    checkNotification('promos', activeItems);
    updatePromosTabBadge(activeItems.length);

    allPromoItems = [...activeItems.filter(item => item.vip).reverse(), ...activeItems.filter(item => !item.vip).reverse()];
    if (dataChanged('render_promos', allPromoItems)) renderPromosList(allPromoItems);
  } catch (e) { logSectionError('акції', e); invalidateRender('render_promos'); document.getElementById('promos-list-content').innerHTML = `<div class="empty-msg" style="color:#ff4d4d; line-height: 1.4;">Помилка зв'язку з сервером акцій</div>`; }
}

function renderEstateList(items, hasMore = false) {
  const cont = document.getElementById('estate-list-content');
  if (!items || !items.length) { cont.innerHTML = NX ? nxEmpty('home', 'Оголошень у цій категорії немає') : '<div class="empty-msg">Оголошень у цій категорії немає</div>'; return; }
  const sortedItems = [...items.filter(item => item.isVip).reverse(), ...items.filter(item => !item.isVip)];
  let html = `<div class="og-g og-gf">${sortedItems.map((item, n) => ogEstateCard(item, 'estate-detail-' + n)).join('')}</div>`; // js/ogoloshennya.js
  if (hasMore) { html += `<button class="load-more-btn" onclick="estateRenderLimit+=20; const tagE=document.querySelector('#estate-categories .flea-category-tag.active'); filterEstate(tagE?tagE.innerText:'Всі',tagE);">Показати ще ▾</button>`; }
  cont.innerHTML = html;
}

function filterEstate(category, element) {
  document.querySelectorAll('#estate-categories .flea-category-tag').forEach(tag => { tag.classList.remove('active'); }); if(element) { element.classList.add('active'); }
  let filtered = allEstateItems.filter(item => category === 'Всі' || (item.dealType && item.dealType.includes(category)));
  if (currentEstateSort === 'cheap') filtered.sort((a,b) => (parseInt(String(a.price||"").replace(/\D/g,""))||0) - (parseInt(String(b.price||"").replace(/\D/g,""))||0));
  else if (currentEstateSort === 'expensive') filtered.sort((a,b) => (parseInt(String(b.price||"").replace(/\D/g,""))||0) - (parseInt(String(a.price||"").replace(/\D/g,""))||0));
  renderEstateList(filtered.slice(0, estateRenderLimit), filtered.length > estateRenderLimit);
}

// Обробник селекта сортування нерухомості (виклик з index.html).
// Раніше inline-код писав window.currentEstateSort, але глобальні let-змінні
// не є властивостями window — сортування взагалі не працювало.
function setEstateSort(v) {
  currentEstateSort = v; estateRenderLimit = 20;
  const t = document.querySelector('#estate-categories .flea-category-tag.active');
  filterEstate(t ? t.innerText.trim() : 'Всі', t);
}

async function loadEstateData() {
  if (!cardsReady('estate', loadEstateData, () => showSectionFailure('estate-list-content', 'loadEstateData', 'estate'))) return;
  try {
    // Кэшируем на 3 минуты вместо 0 — Google Sheets всё равно не отдаёт мгновенно новые данные
    const csvText = await fetchCachedText(ESTATE_CSV_URL, 'estate_csv', 3);
    Papa.parse(csvText, {
      header: true, skipEmptyLines: true,
      complete: function(results) {
        const approvedItems = results.data.filter(row => { const keys = Object.keys(row); let status = row['Статус'] || row['Status'] || row['status'] || row[keys[1]]; return status && String(status).trim().toLowerCase() === 'одобрено'; }).map(row => {
          const keys = Object.keys(row); let rawPhoto = row['Фото'] || row['photos'] || row['Photos'] || row[keys[8]] || ''; let photoUrls = String(rawPhoto).split(',').map(p => p.trim()).filter(p => p);
          const v = String(row['VIP'] || row['vip'] || row[keys[9]] || '').trim().toLowerCase();
          const priceKey = keys.find(k => k && k.toLowerCase().includes('ціна')) || keys[5];
          let rawPrice = priceKey ? row[priceKey] : '';
          // Чистим невидимые символы (NBSP, zero-width space), нормализуем пробелы
          let cleanPrice = String(rawPrice || '').replace(/\u00a0/g, ' ').replace(/[\u200b-\u200d\ufeff]/g, '').trim();
          // Fallback: если цена пустая — пытаемся выдернуть число из описания (на случай если юзер вписал цену туда)
          if (!cleanPrice) {
            const descText = String(row["Опис"] || row[keys[6]] || '');
            const priceMatch = descText.match(/(\d[\d\s.,]{2,})\s*(\$|usd|у\.?о\.?|грн|₴)/i);
            if (priceMatch) cleanPrice = priceMatch[1].replace(/[\s,]/g, '').trim();
          }
          return { dealType: row["Тип угоди"] || row[keys[2]] || 'Оренда', propertyType: row["Об'єкт"] || row["Тип об'єкта"] || row[keys[3]] || 'Квартира', rooms: row["Кімнат"] || row[keys[4]] || '-', price: cleanPrice || 'Договірна', description: row["Опис"] || row[keys[6]] || 'Без опису', phone: row["Телефон"] || row[keys[7]] || 'Не вказано', photos: photoUrls, isVip: isVipFlag(v) };
        });
        const localItems = approvedItems.reverse();
        markNewItems(localItems, 'estate');
        checkNotification('estate', localItems);
        const rentCount = localItems.filter(i => i.dealType && i.dealType.toLowerCase().includes('оренд')).length;
        const saleCount = localItems.filter(i => i.dealType && i.dealType.toLowerCase().includes('продаж')).length;
        updateEstateTabBadge(rentCount, saleCount, localItems.length);
        allEstateItems = localItems;
        if (dataChanged('render_estate', localItems)) {
          const activeTag = document.querySelector('#estate-categories .flea-category-tag.active'); filterEstate(activeTag ? activeTag.innerText.trim() : 'Всі', activeTag);
        }
      }
    });
  } catch (e) { logSectionError('нерухомість', e); invalidateRender('render_estate'); document.getElementById('estate-list-content').innerHTML = `<div class="empty-msg" style="color:#ff4d4d;">Помилка завантаження</div>`; }
}

function renderFleaMarketList(items, hasMore = false) {
  const cont = document.getElementById('flea-market-list-content');
  // Исправлена опечатка "gross" → "які" и оформление правил барахолки
  const rulesHtml = `<div style="margin-bottom: 12px; background: linear-gradient(145deg, rgba(255, 77, 77, 0.05), rgba(0,0,0,0.2)); border: 1px solid rgba(255, 77, 77, 0.3); border-radius: 16px; overflow: hidden; box-shadow: 0 4px 10px rgba(0,0,0,0.2);"><div onclick="const content = this.nextElementSibling; const icon = this.querySelector('.rules-icon'); if(content.style.maxHeight === '0px' || !content.style.maxHeight){ content.style.maxHeight = '400px'; content.style.padding = '0 15px 15px 15px'; icon.style.transform = 'rotate(180deg)'; } else { content.style.maxHeight = '0px'; content.style.padding = '0 15px 0 15px'; icon.style.transform = 'rotate(0deg)'; }" style="padding: 12px 15px; cursor: pointer; display: flex; justify-content: space-between; align-items: center; font-weight: 800; font-size: 12px; color: #ff6b6b;"><span style="display: flex; align-items: center; gap: 8px;"><span style="font-size: 16px;">⚠️</span> Що заборонено публікувати?</span><span class="rules-icon" style="font-size: 14px; transition: transform 0.3s;">▼</span></div><div style="max-height: 0px; padding: 0 15px; overflow: hidden; transition: all 0.3s ease; font-size: 11px; color: rgba(255,255,255,0.85); line-height: 1.5;"><div style="border-top: 1px dashed rgba(255, 77, 77, 0.3); padding-top: 10px;"><ul style="margin: 5px 0 10px 0; padding-left: 20px;"><li>Будь-які <b>товари військового призначення</b> (військова форма, амуніція, бронежилети, зброя, тепловізори тощо).</li><li><b>Алкогольні напої</b> та <b>тютюнові вироби</b> (включаючи електронні сигарети, вейпи, рідини).</li><li>Продаж <b>живих тварин</b>.</li><li>Товари, продаж яких порушує <b>законодавство України</b> (ліки, наркотичні речовини, піротехніка, крадені речі, підроблені документи, спецзасоби).</li></ul><div style="color: #ff4d4d; font-weight: 800; text-align: center; margin-bottom: 5px; text-transform: uppercase;">❌ Такі оголошення будуть видалені!</div></div></div></div>`;
  
  if (!items || !items.length) { cont.innerHTML = NX ? nxRules(rulesHtml) + nxEmpty('box', 'Оголошень у цій категорії немає') : rulesHtml + '<div class="empty-msg">Оголошень у цій категорії немає</div>'; return; }
  const sortedItems = [...items.filter(item => isVipFlag(item.vip)).reverse(), ...items.filter(item => !isVipFlag(item.vip))];
  let html = (NX ? nxRules(rulesHtml) : rulesHtml) + `<div class="og-g og-gf">${sortedItems.map((item, n) => ogFleaCard(item, 'flea-detail-' + n)).join('')}</div>`;
  if (hasMore) { html += `<button class="load-more-btn" onclick="fleaRenderLimit+=20; const tagF=document.querySelector('#flea-categories .flea-category-tag.active'); filterFleaMarket(tagF?tagF.innerText:'Всі',tagF);">Показати ще ▾</button>`; }
  cont.innerHTML = html;
}

function filterFleaMarket(category, element) {
  document.querySelectorAll('#flea-categories .flea-category-tag').forEach(tag => { tag.classList.remove('active'); }); if(element) { element.classList.add('active'); }
  let filtered = allFleaMarketItems.filter(item => category === 'Всі' || (item.category && item.category.includes(category)));
  if (currentFleaSort === 'cheap') filtered.sort((a,b) => (parseInt(String(a.price||"").replace(/\D/g,""))||0) - (parseInt(String(b.price||"").replace(/\D/g,""))||0));
  else if (currentFleaSort === 'expensive') filtered.sort((a,b) => (parseInt(String(b.price||"").replace(/\D/g,""))||0) - (parseInt(String(a.price||"").replace(/\D/g,""))||0));
  renderFleaMarketList(filtered.slice(0, fleaRenderLimit), filtered.length > fleaRenderLimit);
}

// Обробник селекта сортування барахолки (виклик з index.html) — див. setEstateSort.
function setFleaSort(v) {
  currentFleaSort = v; fleaRenderLimit = 20;
  const t = document.querySelector('#flea-categories .flea-category-tag.active');
  filterFleaMarket(t ? t.innerText.trim() : 'Всі', t);
}

// Стоп-фрази для барахолки: оголошення про пошук працівників/вакансії автоматично ховаємо
const FLEA_JOB_PATTERNS = [
  /шука(є|ю|ємо)[а-яії']*\s+(\S+\s+){0,4}?(робіт|працівник|персонал|кадр|команд|майстр|водія|водій|кур'?єр|вантажник|продавц|охоронц|менедж|оператор|спеціаліст|помічник|підсобн|різноробоч|швач|маляр|столяр|муляр|зварник|чобот)/i,
  /шука(є|ю|ємо)[а-яії']*\s+(\S+\s+){0,4}?на\s+роботу/i,
  /потріб(ен|на|но|ні)\s+(\S+\s+){0,3}?(робіт|працівник|персонал|майстр|водій|водія|кур'?єр|вантажник|продавц|охоронц|менедж|оператор|спеціаліст|помічник|підсобн|різноробоч|швач|маляр|столяр|муляр|зварник)/i,
  /(запрошу|пропону|візьм|приймає?м|набирає?м|наймає?м)\S*\s+(\S+\s+){0,3}?(на\s+роботу|працівник|робітник|персонал|команд|кадр)/i,
  /вакансі/i,
  /(требу|нужен|нужна|нужны|ищем|ищу)\s+(\S+\s+){0,3}?(работник|сотрудник|персонал|водител|курьер|продавц|охранник)/i,
  /робота[ -]?вахта/i,
  /з\.?\s?п\.?\s+\d/i,
  /(прийом|приём|набір|набор)\s+на\s+роботу/i
];

function isFleaJobListing(item){
  if(!item) return false;
  const text = ((item.title || '') + ' ' + (item.description || '')).toLowerCase();
  return FLEA_JOB_PATTERNS.some(re => re.test(text));
}

async function loadFleaMarketData() {
  if (!cardsReady('flea', loadFleaMarketData, () => showSectionFailure('flea-market-list-content', 'loadFleaMarketData', 'flea'))) return;
  try {
    const csvUrl = 'https://docs.google.com/spreadsheets/d/10MgSaPFFh0mDE094UkrG1BQwHabmGvSg124F5B4T1lg/gviz/tq?tqx=out:csv&gid=111977759';
    // Кэшируем на 3 минуты — нагрузка на Google Sheets уменьшается
    const csvText = await fetchCachedText(csvUrl, 'flea_csv', 3);
    Papa.parse(csvText, {
      header: true, skipEmptyLines: true,
      complete: function(results) {
        const approvedItems = results.data.filter(row => { const keys = Object.keys(row); let status = row['Статус'] || row['Status'] || row['status'] || row[keys[keys.length - 1]]; return status && String(status).trim().toLowerCase() === 'одобрено'; }).map(row => {
          const keys = Object.keys(row); let rawPhoto = row['Фото (Тип запитання: Завантаження файлу)'] || row['Фото'] || row['photos'] || row['Photos'] || row[keys[5]] || ''; let photoUrls = String(rawPhoto).split(',').map(p => p.trim()).filter(p => p);
          return { title: row['Назва товару (Коротка відповідь)'] || row['Назва товару'] || row['Title'] || row['title'] || row[keys[1]] || 'Без назви', price: row['Ціна (Коротка відповідь)'] || row['Ціна'] || row['Price'] || row['price'] || row[keys[2]] || '', description: row['Опис (Абзац)'] || row['Опис'] || row['Description'] || row[keys[3]] || 'Без опису', phone: row['Телефон (Коротка відповідь)'] || row['Телефон'] || row['Phone'] || row[keys[4]] || 'Не вказано', photos: photoUrls, category: row['Категорія товару'] || row['Категорія'] || row['Category'] || row['category'] || row[keys[6]] || 'Різне', condition: row['Стан товару'] || row['Стан'] || row['Condition'] || row['condition'] || row[keys[7]] || 'Не вказано', location: row['Місто/Область, де знаходиться товар'] || row['Місто'] || row['Location'] || row['location'] || row[keys[8]] || 'Вільногірськ', vip: row['VIP'] || row['vip'] || row['Vip'] || '' };
        });
        const localItems = approvedItems
          .filter(item => isVilnohirsk(item.location))
          .filter(item => !isFleaJobListing(item))
          .reverse();
        markNewItems(localItems, 'flea');
        checkNotification('flea', localItems);
        const newCount = localItems.filter(i => i.condition && i.condition.toLowerCase().includes('нов')).length;
        const usedCount = localItems.filter(i => i.condition && (i.condition.toLowerCase().includes('вжив') || i.condition.toLowerCase().includes('б/у'))).length;
        updateFleaTabBadge(newCount, usedCount, localItems.length);
        allFleaMarketItems = localItems;
        if (dataChanged('render_flea', localItems)) {
          const activeTag = document.querySelector('#flea-categories .flea-category-tag.active'); filterFleaMarket(activeTag ? activeTag.innerText.trim() : 'Всі', activeTag);
        }
      }
    });
  } catch (e) { logSectionError('барахолка', e); invalidateRender('render_flea'); document.getElementById('flea-market-list-content').innerHTML = `<div class="empty-msg" style="color:#ff4d4d;">Помилка завантаження</div>`; }
}

async function loadLostFoundData() {
  if (!papaReady('lost', loadLostFoundData, () => showSectionFailure('lost-found-list-content', 'loadLostFoundData', 'lost'))) return;
  try {
    const csvUrl = 'https://docs.google.com/spreadsheets/d/10MgSaPFFh0mDE094UkrG1BQwHabmGvSg124F5B4T1lg/gviz/tq?tqx=out:csv&gid=624471689';
    const csvText = await fetchCachedText(csvUrl, 'lost_csv', 3);
    Papa.parse(csvText, {
      header: true, skipEmptyLines: true,
      complete: function(results) {
        const getValue = (row, possibleNames) => { const key = Object.keys(row).find(k => possibleNames.some(n => k.toLowerCase().includes(n))); return key ? String(row[key]).trim() : ''; };
        const approvedItems = results.data.filter(row => { let status = getValue(row, ['статус', 'status']); if (!status) { const keys = Object.keys(row); status = String(row[keys[keys.length - 1]]).trim(); } return status.toLowerCase() === 'одобрено'; }).map(row => {
          let rawPhoto = getValue(row, ['фото', 'photo', 'photos', 'світлина']); let photoUrls = rawPhoto.split(',').map(p => p.trim()).filter(p => p);
          return { title: getValue(row, ['назва', 'title', 'речі']) || 'Без назви', type: getValue(row, ['що сталося', 'type', 'тип']) || 'Знайдено', description: getValue(row, ['опис', 'обставини', 'desc']) || 'Без опису', phone: getValue(row, ['телефон', 'phone', 'контакт']) || 'Не вказано', photos: photoUrls, category: getValue(row, ['категорія', 'category']) || 'Інше', location: getValue(row, ['локація', 'місто', 'location', 'адреса']) || 'Вільногірськ' };
        });
        const localItems = approvedItems.reverse();
        markNewItems(localItems, 'lost');
        checkNotification('lost', localItems);
        const foundCount = localItems.filter(i => i.type && i.type.toLowerCase().includes('знайд')).length;
        const lostCount = localItems.length - foundCount;
        updateLostTabBadge(foundCount, lostCount);
        if (!dataChanged('render_lost', localItems)) return; // без змін — не закриваємо відкриті картки
        const cont = document.getElementById('lost-found-list-content');
        if (!localItems.length) { cont.innerHTML = NX ? nxEmpty('search', 'Оголошень немає') : '<div class="empty-msg">Оголошень немає</div>'; return; }
        if (NX) { cont.innerHTML = `<div class="og-g og-gf">${localItems.map((item, i) => nxLostCard(item, 'lost-detail-' + i)).join('')}</div>`; return; }
        let html = '<div class="shops-tile-grid">';
        localItems.forEach((item, i) => {
          const id = 'lost-detail-' + i; 
          let thumbUrl = item.photos.length > 0 ? getDriveImageUrl(item.photos[0]) : '';
          const thumb = thumbUrl ? `<img alt="Фото загубленої речі" src="${escapeHTML(thumbUrl)}" loading="lazy" decoding="async" onload="this.style.opacity='1'" style="opacity:0; transition:opacity 0.3s ease;">` : `<span style="font-size:28px;">🔍</span>`; 
          const badgeColor = item.type.toLowerCase().includes('знайд') ? '#00ff9c' : '#ff4d4d';
          let photosHtml = ''; if (item.photos.length > 0) { photosHtml = `<div class="gallery-preview" onclick="openImageModal(JSON.parse(decodeURIComponent('${packForAttr(item.photos.map(getDriveImageUrl))}')), 0, event)"><img alt="Фото загубленої речі" src="${escapeHTML(getDriveImageUrl(item.photos[0]))}" loading="lazy" decoding="async" onload="if(recalcDropdownHeight) recalcDropdownHeight(this); this.style.opacity='1'" style="opacity:0; transition:opacity 0.3s ease;"><div class="gallery-text">🔍 Галерея (${item.photos.length} фото)</div></div>`; }
          
          const dropdownHtml = buildDropdown(id, photosHtml, [ {icon: '📌', label: 'Категорія', value: escapeHTML(item.category)}, {icon: '📍', label: 'Локація', value: escapeHTML(item.location)}, {icon: '📝', label: 'Опис', value: nl2br(item.description)}, {icon: '📞', label: 'Контакти', value: phoneLinkHtml(item.phone)} ]);
          
          const dot = item.isNewItem ? NEW_BADGE_HTML : '';
          html += `<div class="shop-tile" onclick="toggleShop('${id}', this)"><div class="shop-tile-photo">${thumb}</div><div class="shop-tile-cat">${escapeHTML(item.category)}</div><div class="card-row" style="margin-bottom: 6px;"><span class="card-price" style="color:${badgeColor}; white-space: normal !important; overflow: visible !important; text-overflow: clip !important; word-break: break-word; line-height: 1.2; display: block;">${escapeHTML(item.type)}</span></div><div class="shop-tile-name">${escapeHTML(item.title)}${dot}</div><div class="shop-tile-chevron">Опис ▾</div>${dropdownHtml}</div>`;
        });
        cont.innerHTML = html + '</div>';
      }
    });
  } catch (e) { logSectionError('загублені речі', e); invalidateRender('render_lost'); document.getElementById('lost-found-list-content').innerHTML = `<div class="empty-msg" style="color:#ff4d4d;">Помилка завантаження</div>`; }
}

function isPast(timeStr) {
  if (!timeStr || !timeStr.includes(":")) return false; const now = getKyivNow(); const [h, m] = timeStr.split(":").map(Number); const t = new Date(now); t.setHours(h, m, 0, 0); return t < now;
}

function renderGrid(data, isChanges = false, alwaysWhite = false) {
  if (!data || data.length === 0) return ""; const total = data.length; const perCol = Math.ceil(total / 3); let html = '<div class="schedule-grid">';
  for(let c = 0; c < 3; c++) {
    html += '<div class="schedule-column">';
    for(let j = 0; j < perCol; j++) {
      const idx = c * perCol + j;
      if (idx < total) {
        const r = data[idx]; const past = isPast(r[1]); const isVil = (r[0] || "").toLowerCase().includes('вільногірськ'); const rowClass = (isVil ? 'schedule-row row-highlight' : 'schedule-row') + (r[2] ? ' stop-diff' : '');
        let timeClass = (alwaysWhite || isChanges) ? 'time-normal' : (past ? 'time-passed' : 'time-green');
        html += `<div class="${rowClass}"><div class="schedule-left"><span class="station-number">${idx + 1}.</span><span class="station-name-text">${NX ? nxSoft(escapeHTML(r[0])) : escapeHTML(r[0])}</span></div><div class="${timeClass}">${escapeHTML(r[1])}</div></div>`;
      }
    }
    html += '</div>';
  }
  return html + '</div>';
}

function toggleTransportDetails(id, el) {
    const target = document.getElementById(id); if (!target) return;
    const isOpening = !target.classList.contains('open'); document.querySelectorAll('.schedule-group .details.open').forEach(detail => detail.classList.remove('open'));
    if (NX) document.querySelectorAll('.train.nx-on').forEach(row => row.classList.remove('nx-on'));
    if (isOpening) { target.classList.add('open'); if (NX) el.classList.add('nx-on'); setTimeout(() => { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 350); }
}

// Зміна розкладу електрички з певної дати — необов'язкові поля поїзда в schedule.yaml
// (репозиторій vilnohirsk-trains), сервер передає їх як є:
//   until: "20.10.2026" — останній день курсування: червона плашка «⛔ КУРСУЄ до 20 жовтня 2026 включно»,
//                         а з наступного дня рейс сам зникає зі списку;
//   from:  "21.10.2026" — перший день нового розкладу: до цієї дати зелена плашка «🆕 НОВИЙ з 21 жовтня 2026»
//                         і час не підсвічується (рейс ще не курсує), з цього дня рейс звичайний.
//   badge: "новий розклад" — зелена плашка «🆕 НОВИЙ РОЗКЛАД», поки поле є у файлі (до дати from
//                         у ній ще й «з 21 жовтня 2026»). Плашка «КУРСУЄ до …» важливіша й показується замість неї.
// Дату можна писати й як «2026-10-20» чи «20 жовтня 2026». Якщо дату не вдалося розібрати,
// плашка покаже текст як є, а рейс зі списку не зникне.
const UA_MONTHS_GENITIVE = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];

function parseScheduleDate(value) {
  const s = String(value == null ? '' : value).trim().toLowerCase();
  let r, y, m, d;
  if ((r = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/))) { d = +r[1]; m = +r[2]; y = +r[3]; }
  else if ((r = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) { y = +r[1]; m = +r[2]; d = +r[3]; }
  else if ((r = s.match(/^(\d{1,2})\s+([^\s\d]+)\s+(\d{4})/))) { d = +r[1]; m = UA_MONTHS_GENITIVE.indexOf(r[2]) + 1; y = +r[3]; }
  if (!y || !(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return null;
  return { iso: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, text: `${d} ${UA_MONTHS_GENITIVE[m - 1]} ${y}` };
}

function trainScheduleWindow(x, today) {
  const raw = (v) => (v == null ? '' : String(v).trim());
  const untilRaw = raw(x.until), fromRaw = raw(x.from);
  const until = untilRaw ? parseScheduleDate(untilRaw) : null;
  const from = fromRaw ? parseScheduleDate(fromRaw) : null;
  // Новий розклад ще не діє. «new» у номері без дати from — як було в червні: час без підсвітки
  const pending = fromRaw ? !(from && today >= from.iso) : /new/i.test(raw(x.number));
  return {
    gone: !!(until && today > until.iso),
    pending: pending,
    fromText: fromRaw && pending ? (from ? from.text : fromRaw) : '',
    // until — останній день, коли рейс ще курсує, тому пишемо «включно»
    untilText: untilRaw ? (until ? until.text + ' включно' : untilRaw) : ''
  };
}

// =========================================================================
// === «ЕЛЕКТРИЧКИ» ПІСЛЯ РЕВІЗІЇ 28.12.2026 — поки що лише в беті (TR_NEW) ===
// Розклад, рядки «Змін» і затримки зводить докупи одна функція — trRows. З неї беруть рейси і плитка на головній, і кабінет,
// і сам розділ, тож скасована електричка ніде не стане «найближчою», а в тієї, що запізнюється, скрізь той самий час.
// Відкрити для всіх: TR_NEW → NX і прибрати старі гілки (loadTrainsData, loadDelaysData, renderDelaysBanner, trainsTileRows,
// updateTrainsDelayBadge, formatDelay), #trains-changes-…, #trains-sched-new в index.html і data/delays.yaml
// =========================================================================
let trData = null;                  // остання вдала відповідь: зв'язок пропав — розклад лишається на екрані
let trBusy = null, trTries = 0, trTimer = 0;
let trByDay = {};                   // рейси по днях: рахуємо один раз на завантаження
let trSrv = null;                   // затримки з «Адмінки ВО»: { data, at }
let trLate = { list: [], by: {} };  // хто запізнюється зараз: картки вгорі розділу; by — номер рейсу → { min, at, uz }
let trUz = { day: '', off: {} };    // сьогоднішні рейси, які скасувала Укрзалізниця
let trOpen = '';                    // рейс, зупинки якого розгорнуто
const trNow = () => { const n = getKyivNow(); return n.getHours() * 60 + n.getMinutes(); };

// ---- Рядки «Змін» (note у schedule.yaml) ----
// Їх пише застосунок («15 грудня — ВІДМІНЕНА», «19 листопада курсує за маршрутом П'ятихатки-Пас. - Сухачівка. На дільниці
// Сухачівка — Дніпро-Гол. — не курсує») або людина прямо у файлі: «15, 16 жовтня 2026 року …», «13-16.04.26 …»,
// «з 28 квітня по 24 травня 2026 …». Чого не зрозуміли — показуємо просто текстом, рейс лишається як є
const TR_MONTH = new RegExp(`[\\s,]*(${UA_MONTHS_GENITIVE.join('|')})(?![а-яіїєґ])(?:\\s+(\\d{4})(?!\\d))?(?:\\s*р(?:оку|\\.)?(?![а-яіїєґ]))?`, 'y');
const trIso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const trShift = (iso, n) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10);
const trDate = (iso) => `${+iso.slice(8)} ${UA_MONTHS_GENITIVE[iso.slice(5, 7) - 1]}`;

// Дні, про які рядок: { days: [[від, до], …], text: решта рядка }; дати на початку немає — null. Рік не вказано — найближчий до сьогодні
function trDays(line, today) {
  const s = line.toLowerCase(), list = [];
  let i = 0, end = 0, link = '', m;
  const eat = (re) => { re.lastIndex = i; const r = re.exec(s); if (r) i = re.lastIndex; return r; };
  const pre = eat(/\s*(?:(з|із|зі|від|починаючи з|до|по)\s+)?(?=\d)/y);
  while (pre && (m = eat(/(\d{1,2})(?![\d:])/y))) {
    const x = { d: +m[1], m: 0, y: 0, link }, n = eat(/\.(\d{1,2})(?:\.(\d{4}|\d{2}))?(?![\d:])/y), w = n ? null : eat(TR_MONTH);
    if (n) { x.m = +n[1]; x.y = n[2] ? +n[2] + (n[2].length < 3 ? 2000 : 0) : 0; }
    if (w) { x.m = UA_MONTHS_GENITIVE.indexOf(w[1]) + 1; x.y = +w[2] || 0; }
    list.push(x);
    if (x.m) end = i;
    const l = eat(/\s*(?:,\s*(?:(?:та|і|й)\s+)?|([-–—])\s*|(?:та|і|й)\s+|(по|до)\s+)(?=\d)/y);
    if (!l) break;
    link = l[1] || l[2] ? '-' : ',';
  }
  while (list.length && !list[list.length - 1].m) list.pop(); // «15 грудня, 2 рейси»: число без місяця — не день
  if (!list.length) return null;
  const far = (x, y) => Math.abs(Date.UTC(y, x.m - 1, x.d) - Date.parse(today)), y0 = +today.slice(0, 4);
  for (let k = list.length - 1; k >= 0; k--) { // «15, 16 жовтня», «з 28 грудня по 5 січня 2027»: місяць і рік — за наступним днем
    const x = list[k], z = list[k + 1];
    if (!x.m) x.m = z.m;
    if (!x.y) x.y = z ? z.y - (x.m > z.m ? 1 : 0) : [y0 - 1, y0, y0 + 1].reduce((a, b) => far(x, b) < far(x, a) ? b : a);
  }
  const days = [];
  list.forEach(x => { const iso = trIso(x.y, x.m, x.d); if (x.link === '-') days[days.length - 1][1] = iso; else days.push([iso, iso]); });
  if (list.length === 1 && pre[1]) { if (/^(?:до|по)$/.test(pre[1])) days[0][0] = '0000-01-01'; else days[0][1] = '9999-12-31'; } // «з 21 жовтня …», «до 24 травня …»
  if (list.some(x => x.m > 12 || !x.d || x.d > 31) || days.some(r => r[0] > r[1])) return null;
  return { days, text: line.slice(end).replace(/^(?:\s*включно)?[\s,.:;–—-]+/i, '') };
}

// Номер зупинки, назвою якої починається text: «Горяїнове о 17:40», «П’ятихатки-Стик.», «Запоріжжя-Кам.»; немає такої — -1
const trKey = (s) => String(s == null ? '' : s).toLowerCase().replace(/[^а-яіїєґa-z0-9]/g, '');
function trStop(stops, text) {
  const t = trKey(text);
  let at = -1, len = 3;
  stops.forEach((s, i) => [trKey(s[0]), trKey(String(s[0]).replace(TRAIN_STATION_SUFFIX, ''))].forEach(k => { if (k.length > len && t.startsWith(k)) { at = i; len = k.length; } }));
  return at >= 0 || t.length < 6 ? at : stops.findIndex(s => trKey(s[0]).startsWith(t));
}

// Що сказано про рейс: { off: true } — не їде зовсім; { runs: [[від, до], …] } — якими частинами маршруту їде (номери зупинок);
// {} — не зрозуміли (чи йдеться про дні тижня або окремі зупинки)
const TR_NO = /(?:^|[^а-яіїєґ])(?:відмінен|відміня|скасован|скасову|не курсу|не буде курсув|курсувати не буд)/i;
function trWhat(text, stops) {
  if (/понеділ|вівтор|серед[аиу]|четвер|п.ятниц|субот|неділ|вихідн|будн|крім|зупин/i.test(text)) return {};
  const last = stops.length - 1, sort = (r) => r.sort((a, b) => a[0] - b[0]);
  const pairs = (s) => s.split(/\s+та\s+|;\s*/).map(q => {
    const p = q.split(/\s+[-–—]\s+|\s*→\s*/), a = trStop(stops, p[0]), b = p.length > 1 ? trStop(stops, p[1]) : -1;
    return a < 0 || b < 0 || a === b ? null : [Math.min(a, b), Math.max(a, b)];
  }).filter(Boolean);
  // «курсує за маршрутом A - B та C - D», «курсує лише на ділянках …», «на дільниці … не курсує»
  const parts = text.split(/\s+(?=на\s+(?:дільниц|ділян[кц]))/i), head = /^на\s+(?:дільниц|ділян[кц])/i.test(parts[0]) ? '' : parts.shift();
  const way = head.match(/за\s+маршрутом\s*:?\s*(.+)$/i), from = head.match(/(?:^|\s)(?:від|зі|із|з)\s+ст(?:анції|\.)\s*(.+)$/i), to = head.match(/(?:^|\s)до\s+ст(?:анції|\.)\s*(.+)$/i);
  let runs = way ? pairs(way[1]) : [], gaps = [];
  if (!way && (from || to)) {
    const a = from ? trStop(stops, from[1]) : 0, b = to ? trStop(stops, to[1]) : last;
    if (a >= 0 && b > a) (TR_NO.test(head) ? gaps : runs).push([a, b]);
  }
  parts.forEach((p, i) => { (TR_NO.test(p) || (!i && !way && TR_NO.test(head)) ? gaps : runs).push(...pairs(p.replace(/^на\s+\S+\s+/i, ''))); });
  if (!runs.length && gaps.length) { // лише «на дільниці … не курсує»: їде рештою маршруту
    let at = 0;
    sort(gaps).forEach(g => { if (g[0] > at) runs.push([at, g[0]]); at = Math.max(at, g[1]); });
    if (at < last) runs.push([at, last]);
  }
  if (runs.length) return { runs: sort(runs) };
  const plain = text.replace(/не курсу\S*|не буде курсув\S*|курсувати не буд\S*/gi, ' ');
  return !parts.length && !way && !from && !to && TR_NO.test(text) && !/курсу/i.test(plain) ? { off: true } : {};
}

// Рядки поїзда: { line, text, days, alt, off | runs }. alt — рядок про другу таблицю файлу («… курсує за цим розкладом:» + altSchedule)
const trMemo = new WeakMap(), trStops = (list) => (Array.isArray(list) ? list.filter(s => Array.isArray(s) && s[0]) : []);
const trHere = (stops) => stops.findIndex(s => /вільногірськ/i.test(s[0]));
function trLines(x) {
  if (trMemo.has(x)) return trMemo.get(x);
  const note = String(x.note == null ? '' : x.note).trim(), stops = trStops(x.fullSchedule), alt = trHere(trStops(x.altSchedule)) >= 0, today = getKyivDateISO();
  const lines = !note || note === 'змін немає...' ? [] : note.split(/\r?\n|<br\s*\/?>/i).map(s => s.trim()).filter(Boolean).map(line => {
    const d = trDays(line, today), text = d ? d.text : line;
    return Object.assign({ line, text, days: d && d.days, alt: !!d && alt && /розклад/i.test(text) }, d || /^[^а-яіїєґ]*(?:відмінен|скасован)[а-яіїєґ]{0,2}[^а-яіїєґ]*$/i.test(text) ? trWhat(text, stops) : {});
  });
  trMemo.set(x, lines);
  return lines;
}
const trFresh = (x) => { const today = getKyivDateISO(); return trLines(x).filter(l => !l.days || l.days.some(r => r[1] >= today)); };

// Що з рейсом у день iso. off: 'off' — скасована, 'short' — до Вільногірська не доїде, 'after' — їде без нас, 'end' — далі Вільногірська не їде;
// lim — «лише до ст. …»; runs — якими частинами маршруту їде; end — до якої зупинки довезе; info — зміни, які показуємо просто текстом
function trDay(x, iso) {
  const lines = trLines(x).filter(l => l.days ? l.days.some(r => r[0] <= iso && iso <= r[1]) : l.off);
  const alt = lines.some(l => l.alt), stops = trStops(alt ? x.altSchedule : x.fullSchedule), iv = trHere(stops), last = stops.length - 1;
  const out = { stops, iv, alt, off: '', lim: '', runs: [[0, last]], end: last, info: [] };
  if (lines.some(l => l.off)) { out.off = 'off'; return out; }
  out.info = lines.filter(l => !l.runs && !l.alt).map(l => l.text.replace(/[\s.:;]+$/, ''));
  const line = lines.filter(l => l.runs).pop(), runs = line && (alt ? trWhat(line.text, stops).runs : line.runs);
  if (!runs || iv < 0) return out;
  const st = (i) => { const n = String(stops[i][0]).trim().replace(/['ʼ`]/g, '’'); return /^з\.\s*п\./i.test(n) ? n : 'ст. ' + n; };
  const here = runs.find(r => r[0] <= iv && iv <= r[1]), before = runs.filter(r => r[1] < iv).pop(), after = runs.find(r => r[0] > iv);
  out.runs = runs;
  if (!here) {
    out.off = after ? 'after' : 'short';
    out.lim = before && after ? `не їде між ${st(before[1])} і ${st(after[0])}` : after ? `лише від ${st(after[0])}` : `лише до ${st(before[1])}`;
    return out;
  }
  if (here[1] === iv && iv < last) out.off = 'end';
  if (here[0] > 0 || here[1] < last) out.lim = 'лише' + (here[0] > 0 ? ` від ${st(here[0])}` : '') + (here[1] < last ? ` до ${st(here[1])}` : '');
  out.end = here[1];
  return out;
}

// ---- Рейси ----
// Усі рейси дня iso за часом у Вільногірську; all — разом із новим розкладом, який ще не діє (для списку)
function trRuns(iso, all) {
  if (!trData) return null;
  const memo = iso + (all ? '+' : '');
  if (trByDay[memo]) return trByDay[memo];
  const clock = (v) => { const m = /^\s*(\d{1,2}):(\d{2})/.exec(String(v == null ? '' : v)); return m ? { t: +m[1] * 60 + +m[2], time: `${m[1].padStart(2, '0')}:${m[2]}` } : { t: null, time: '—' }; };
  const rows = [];
  trData.trains.forEach((x, i) => {
    if (!x) return;
    const win = trainScheduleWindow(x, iso);
    if (win.gone || (win.pending && !all)) return;
    const d = trDay(x, iso), no = String(x.number || '').replace(/new/ig, '').replace(/[\s\-_]+$/, '').trim(), at = clock(d.iv >= 0 ? d.stops[d.iv][1] : x.time);
    // Куди: остання зупинка, а розкладу зупинок немає — кінець маршруту («перша → остання»); лише місто, без «-Пас.», «-Гол.»
    const name = String(d.end >= 0 ? d.stops[d.end][0] : String(x.route || '').split(/\s*(?:→|->|—|–)\s*/).pop()).trim(), to = name.replace(TRAIN_STATION_SUFFIX, '').trim() || name;
    // Бік: далі — станції в бік Дніпра (0) чи ні (1); Вільногірськ — кінцева: дивимось, звідки приїхала
    const east = (list) => list.some(s => /дніпр|верхівц|кам.янськ|горяїн|воскобій|сухач|діїв|гранове|104 км/i.test(s[0] || s)), rest = d.stops.slice(d.iv + 1);
    rows.push(Object.assign(d, at, {
      x, i, win, no, num: no.replace(/\D/g, ''), to, wait: win.pending, was: d.alt ? clock(x.time).time : '',
      side: d.iv >= 0 && !rest.length ? (east(d.stops.slice(0, d.iv)) ? 1 : 0) : east(d.iv >= 0 ? rest : [name]) ? 0 : 1,
      arr: d.end > d.iv && d.iv >= 0 ? clock(d.stops[d.end][1]).time : '', chg: !!(d.off || d.lim || d.alt || d.info.length)
    }));
  });
  return trByDay[memo] = rows.sort((a, b) => (a.t == null ? 1e4 : a.t) - (b.t == null ? 1e4 : b.t) || a.i - b.i);
}
// Те саме на сьогодні (add 0), завтра (1)…, а для сьогодні — із затримками: at — коли справді буде, past — уже проїхала
function trRows(add, all) {
  const runs = trRuns(getKyivDateISO(add), all), now = trNow();
  return runs && runs.map(r => {
    const o = Object.assign({}, r, { at: r.t, delay: 0, past: false }), l = trLate.by[r.num];
    if (add || r.wait || r.t == null) return o;
    if (!r.off && !r.lim && trUz.off[r.num]) { o.off = 'off'; o.uz = o.chg = true; }
    if (l && (!o.off || o.off === 'end')) { o.delay = l.min; o.at = l.at; }
    o.past = o.at < now && !(o.delay && l.uz); // Укрзалізниця ще бачить її в дорозі — не проїхала, хоч прогноз і минув
    return o;
  });
}
// Перша електричка наступних днів (side — лише в той бік): «Завтра перша — о 05:37 до Дніпра»
function trFirst(side) {
  for (let add = 1; trData && add < 15; add++) {
    const iso = getKyivDateISO(add), r = trRuns(iso).find(x => !x.off && x.t != null && (side == null || x.side === side));
    if (r) return `${add === 1 ? 'Завтра перша — ' : `Перша — ${trDate(iso)} `}о ${r.time}${side == null ? ' ' + trainsToText(r.to) : ''}`;
  }
  return '';
}
// Для плитки на головній і кабінету — те, що й раніше віддавала trainsTileUpcoming
function trUpcoming() {
  const a = trTileRows(0), b = trTileRows(1);
  return a && { next: a.filter(r => !r.off && !r.past), first: a[0] || b[0] || null, tomorrow: b.find(r => !r.off) || null, nowMin: trNow() };
}
function trTileRows(add) { const rows = trRows(add); return rows && rows.filter(r => r.t != null); }

// ---- Затримки: Укрзалізниця (прогноз по зупинках) і «Адмінка ВО» ----
async function trDelays() {
  try {
    const got = await Promise.all([loadServerDelays(), ltdFetch()]), srv = got[0];
    if (srv) { trSrv = { data: srv, at: Date.now() }; svitloEmergencySet(srv.emergency); svitloExtraSet(srv.extra); }
  } catch (e) { logSectionError('затримки електричок', e); }
  trainsDelaysKnown = true;
  trRender();
  // Сервер щойно «прокинувся» й віддав давні дані УЗ — за кілька секунд перепитаємо: він уже оновлює
  const sub = ltdData && ltdData.pages && ltdData.pages.suburban;
  if (sub && sub.at && Date.parse(ltdData.serverTime) - sub.at > 60 * 1000) setTimeout(() => ltdFetch().then(trRender), 4000);
}
// Хто запізнюється зараз — строго електрички нашого розкладу, що сьогодні через нас їдуть (рядок «Змін» важливіший за дані УЗ).
// Той самий рейс двічі не показуємо; картка зникає, щойно електричка проїхала
function trFindLate() {
  const now = trNow(), today = getKyivDateISO(), list = [], by = {}, seen = {};
  const nums = (v) => String(v == null ? '' : v).split('/').map(s => s.replace(/\D/g, '')).filter(Boolean);
  const runs = trRuns(today), uz = ltdPageOk('suburban') && Array.isArray(ltdData.trains) ? ltdData.trains : null;
  if (trUz.day !== today) trUz = { day: today, off: {} };
  if (uz && runs) {
    const off = {};
    uz.forEach(t => { if (t && t.kind === 'suburban' && t.cancelled && !ltdDayDiff(t.date)) nums(t.number).forEach(k => { off[k] = 1; }); });
    runs.forEach(r => { if (off[r.num]) trUz.off[r.num] = 1; else if (r.t >= now) delete trUz.off[r.num]; }); // час уже минув, а рейс зник зі сторінки УЗ — він так і не поїхав
  }
  const run = (d, day) => { const ks = nums(d.number), src = trRuns(getKyivDateISO(day)); return (src && src.find(r => ks.includes(r.num) && (!r.off || r.off === 'end'))) || null; };
  // Прогноз «20:19» — у хвилини від сьогоднішньої півночі, найближче до «розклад + затримка» (через північ — більше за добу)
  const when = (hm, near) => { const f = ltdMinOf(ltdHm(hm)); return f == null ? near : f + 1440 * Math.round((near - f) / 1440); };
  const add = (d, day, r) => {
    const ks = nums(d.number), min = parseDelayMinutes(d);
    if (!ks.length || ks.some(k => seen[k]) || (trData && !r)) return;
    const at = r && r.t != null ? when(d.forecast, r.t + min) + day * 1440 : null;
    if (!d.uz && at != null && at < now) return;
    ks.forEach(k => { seen[k] = 1; });
    list.push(d);
    if (at != null && !day) by[r.num] = { min, at, uz: !!d.uz };
  };
  ltdSuburbanDelays().filter(d => parseDelayMinutes(d) > 0).forEach(d => { const day = ltdDayDiff(d.train.date) || 0; add(d, day, run(d, day)); });
  (trSrv && Date.now() - trSrv.at < 10 * 60 * 1000 ? trSrv.data.delays : []).forEach(d => {
    if (!d || d.show === false || !(parseDelayMinutes(d) > 0)) return;
    // Дати «Адмінка ВО» не пише: після півночі затримка вечірньої електрички — ще про вчорашню
    const r = run(d, 0), day = r && now < 360 && r.t - now > 720 ? -1 : 0;
    add(Object.assign({}, d, { updated: d.updated || trSrv.data.updated }), day, day ? run(d, -1) : r);
  });
  trLate = { list, by };
}

// ---- Розклад ----
// Не завантажився — кажемо про це й пробуємо самі: за 5, 10, 20, 40 с, далі раз на хвилину, а повернувся інтернет — одразу
function trLoad() {
  if (!trBusy) trBusy = (async () => {
    let bad = null;
    try {
      const d = await fetchCachedJson('https://vilnohirsk-trains-production.up.railway.app/api/trains', 'trains_api', 10);
      if (!d || !Array.isArray(d.trains) || !d.trains.length) throw new Error('порожня відповідь');
      trData = d; trByDay = {}; trTries = 0;
      clearTimeout(trTimer); trTimer = 0;
      trainsTileList = trainsTileTomorrow = d.trains; // «розклад відомий» — для коду, спільного зі старим виглядом
      checkNotification('trains', d.trains.filter(x => x && x.note && String(x.note).trim() && String(x.note).trim() !== 'змін немає...'));
      updateTrainsTabBadge(new Set(d.trains.filter(x => x && trFresh(x).length).map(x => String(x.number).replace(/\D/g, ''))).size);
    } catch (e) { bad = e; }
    trBusy = null;
    if (bad) {
      logSectionError('електрички', bad);
      delete memoryDataCache.trains_api; // зіпсовану відповідь не тримаємо в пам'яті 10 хвилин
      if (!trTimer) trTimer = setTimeout(() => { trTimer = 0; if (!document.hidden) trLoad(); }, [5, 10, 20, 40, 60][Math.min(trTries, 4)] * 1000);
      trTries++;
      if (!trData) showSectionFailure('list', 'trRetry', 'trains');
    }
    trRender();
  })();
  return trBusy;
}
function trRetry() {
  clearTimeout(trTimer); trTimer = 0; trTries = 0;
  // Не одразу: натиснута кнопка мусить лишитись на сторінці, доки браузер розносить натискання, — інакше воно «повз розділ»
  setTimeout(() => { const list = document.getElementById('list'); if (list && !trData) list.textContent = 'Завантаження...'; trLoad(); }, 0);
}

// ---- Розділ ----
function trRender() {
  try { trFindLate(); } catch (e) { logSectionError('затримки електричок', e); }
  renderTrainsTile();
  try { trSection(); } catch (e) { logSectionError('електрички', e); }
}
// Малюємо раз, далі міняємо лише те, що змінилось: розгорнутий рейс не згортається, натиснута картка не зникає з-під пальця.
// parts: [ключ, розмітка одного елемента]
function trPatch(box, parts) {
  const keys = parts.map(p => p[0]).join(' ');
  if (box.trKeys !== keys || box.children.length !== parts.length) { box.trKeys = keys; box.trHtml = parts.map(p => p[1]); box.innerHTML = box.trHtml.join(''); return; }
  parts.forEach((p, i) => {
    if (box.trHtml[i] === p[1]) return;
    box.trHtml[i] = p[1];
    const t = document.createElement('template'), el = box.children[i];
    t.innerHTML = p[1];
    const src = t.content.firstElementChild;
    if (!src.hasAttribute('hidden')) el.removeAttribute('hidden');
    [].slice.call(src.attributes).forEach(a => el.setAttribute(a.name, a.value));
    el.innerHTML = src.innerHTML;
  });
}
// Коротке слово не лишаємо в кінці рядка: «до Дніпра», «о 17:18», «до ст. Сухачівка»
const trTie = (t) => [0, 1].reduce(s => s.replace(/(^|[\s(—])(о|до|з|від|ст\.|№) (?=\S)/g, '$1$2\u00A0'), escapeHTML(t));
const trStatus = (ico, title, lines) => [['ico', `<span class="ok-ico">${ogIcon(ico)}</span>`],
  ['txt', `<span class="ok-txt"><span class="ok-title">${trTie(title)}</span>${lines.filter(Boolean).map(t => `<span class="ok-sub">${trTie(t)}</span>`).join('')}</span>`]];
const trBox = (cls, ico, title, lines) => `<div class="trains-status-ok ${cls}">${trStatus(ico, title, lines).map(p => p[1]).join('')}</div>`;

// Зміни одного дня: «Завтра не буде 2 електричок» (одна — з часом), решта — по рядку на рейс
const trNone = (r) => !!r.off && r.off !== 'end';
const TR_OFF = { off: 'скасована', short: 'не доїде до нас', after: 'через нас не їде', end: 'далі не їде' };
function trChgTitle(when, rows) {
  const off = rows.filter(trNone);
  return `${when} ${off.length > 1 ? `не буде ${off.length} електричок` : off.length ? `не буде електрички о ${off[0].time} ${trainsToText(off[0].to)}` : 'зміни в розкладі'}`;
}
function trChgLines(rows) {
  const out = [];
  rows.filter(r => !trNone(r)).forEach(r => {
    if (r.lim) out.push(`${r.time} — ${r.lim}`);
    if (r.alt) out.push(r.was && r.was !== r.time ? `${r.time} замість ${r.was} — ${trainsToText(r.to)}` : `${r.time} ${trainsToText(r.to)} — інший час на зупинках`);
    r.info.forEach(t => out.push(`${r.time} — ${t}`));
  });
  return out;
}
const trSig = (rows) => rows.map(r => [r.i, r.off, r.lim, r.alt ? r.time : '', r.info.join()].join('|')).join('\n');
// Зміни в наступні дні: однакові дні поспіль — одним блоком { a, b, rows, sig }
function trAhead() {
  const tmr = getKyivDateISO(1), cuts = {}, out = [], cut = (iso) => { if (iso && iso > tmr && iso < '9000') cuts[iso] = 1; };
  cuts[tmr] = 1;
  trData.trains.forEach(x => {
    if (!x) return;
    trLines(x).forEach(l => (l.days || []).forEach(r => { cut(r[0]); if (r[1] < '9000') cut(trShift(r[1], 1)); }));
    const from = parseScheduleDate(x.from), until = parseScheduleDate(x.until);
    if (from) cut(from.iso);
    if (until) cut(trShift(until.iso, 1));
  });
  Object.keys(cuts).sort().forEach((a, i, all) => {
    const rows = trRuns(a).filter(r => r.chg), sig = trSig(rows), b = all[i + 1] ? trShift(all[i + 1], -1) : '9999-12-31', prev = out[out.length - 1];
    if (prev && prev.sig === sig) prev.b = b; else out.push({ a, b, rows, sig });
  });
  return out.filter(o => o.rows.length);
}
function trWhen(o) {
  if (o.b > '9000') return 'З ' + trDate(o.a);
  if (o.a === o.b) return o.a === getKyivDateISO(1) ? 'Завтра' : trDate(o.a);
  return o.a.slice(0, 7) === o.b.slice(0, 7) ? `${+o.a.slice(8)}–${trDate(o.b)}` : `${trDate(o.a)} – ${trDate(o.b)}`;
}

function trSection() {
  const host = document.getElementById('trains-delays-banner'), list = document.getElementById('list');
  if (!host || !list) return;
  const put = (id, before, html) => {
    let el = document.getElementById(id);
    if (!el) { el = document.createElement('div'); el.id = id; before.parentNode.insertBefore(el, before); }
    if (el.trHtml !== html) { el.trHtml = html; el.innerHTML = html; }
  };
  const rows = trRows(0), late = trLate.list;
  const left = rows ? rows.filter(r => r.t != null && !r.past) : [], go = left.filter(r => !r.off).sort((a, b) => a.at - b.at), chg = left.filter(r => r.chg), was = rows ? rows.filter(r => r.chg && r.past) : [];
  const ahead = rows ? trAhead() : [], done = !!rows && !left.length && !late.length;
  let top = '';
  if (chg.length) {
    const lines = trChgLines(chg), same = !was.length && !chg.some(r => r.uz) && ahead[0] && ahead[0].a === getKyivDateISO(1) && ahead[0].sig === trSig(chg) ? ahead.shift() : null;
    if (chg.some(trNone)) lines.unshift(go.length ? `Найближча — о ${svitloClock(go[0].at % 1440)} ${trainsToText(go[0].to)}` : trFirst());
    if (same) lines.push(same.b > '9000' ? 'Далі так само щодня' : same.a === same.b ? 'Завтра так само' : `Так само до ${trDate(same.b)} включно`);
    top = trBox('sched', 'alert', trChgTitle('Сьогодні', chg), lines);
  } else if (done) top = trBox('wait', 'train', 'Сьогодні електричок більше немає', [trFirst()]);
  put('tr-now', host, top);

  // Затримки: червона панель; нічого не перевірено — так і кажемо; і лише як усе гаразд — зелене
  const soon = rows ? [...new Set(trRuns(getKyivDateISO(), true).map(r => r.win.fromText).filter(Boolean))] : [];
  const lost = ltdFails >= 2 && (!ltdOkAt || Date.now() - ltdOkAt > 60 * 1000), wait = ltdData && ltdData.off ? !trSrv : !ltdPageOk('suburban');
  const down = wait && !lost && !!(ltdData && ltdData.ok && ltdData.pages && ltdData.pages.suburban && ltdData.pages.suburban.error);
  const why = lost ? 'Немає зв\'язку із сервером — спробуємо ще' : down ? 'Укрзалізниця не відповідає — спробуємо ще' : 'Оновлюємо дані Укрзалізниці';
  let cls = '', parts = [];
  if (late.length) {
    const uz = late.filter(d => d.uz).length, sub = (uz && ltdData.pages && ltdData.pages.suburban) || {}, hm = ltdHm(sub.updated), at = +sub.at || Date.parse(sub.at) || 0;
    cls = 'uzc-panel';
    parts = [['head', `<div class="uzc-head"><span class="uzc-title"><span class="delay-live-dot"></span>Затримки електричок</span><span class="uzc-cnt">${late.length}</span></div>`],
      ['line', '<div class="uzc-sub">Дніпро — Кам\'янське — Вільногірськ — П\'ятихатки</div>']];
    if (wait) parts.push(['wait', `<div class="uzc-note">${ogIcon('alert')} ${escapeHTML(why)} — затримки з її сайту покажемо, щойно надійдуть</div>`]);
    late.forEach((d, i) => parts.push(['c' + trKey(d.number), d.train ? uzcTrainHtml(d, i, hm) : uzcPlainHtml(d, String(d.updated || '').trim())]));
    if (uz) parts.push(['foot', `<div class="uzc-foot">${escapeHTML(`Дані Укрзалізниці${hm ? ` · оновлено о ${hm}` : ''}${at ? ` · перевірено о ${alarmKyiv(at).hms}` : ''}`)}</div>`]);
  } else if (rows && !done && wait) {
    cls = 'trains-status-ok wait'; parts = trStatus('refresh', 'Перевіряємо затримки електричок…', [why]);
  } else if (rows && !done && !chg.length) {
    cls = 'trains-status-ok'; parts = trStatus('train', was.some(trNone) ? 'Решта електричок — за розкладом' : 'Усі електрички — за розкладом', [was.length || ahead.length || soon.length ? 'Затримок зараз немає' : 'Затримок і змін немає']);
  }
  if (host.className !== cls) host.className = cls;
  host.style.display = !cls ? 'none' : late.length ? 'block' : 'flex';
  trPatch(host, parts);

  // Наступні дні: новий розклад і зміни
  let next = '';
  if (soon.length) {
    const short = (t) => String(t).replace(' ' + getKyivNow().getFullYear(), ''), ends = [...new Set(rows.map(r => r.win.untilText).filter(Boolean))];
    next += trBox('sched', 'week', `Новий розклад з ${short(soon[0])}`, [(ends.length === 1 ? `Чинний діє до ${short(ends[0])}. ` : '') + 'Новий час — у зелених картках']);
  }
  ahead.slice(0, 3).forEach(o => {
    const off = o.rows.filter(trNone), way = (side, name) => { const t = off.filter(r => r.side === side).map(r => r.time); return off.length > 1 && t.length ? `${name} — ${t.join(', ')}` : ''; };
    next += trBox('sched', 'week', trChgTitle(trWhen(o), o.rows), [way(0, 'до Дніпра'), way(1, 'до П’ятихаток')].concat(trChgLines(o.rows)));
  });
  const free = rows ? trData.trains.filter(Boolean).reduce((all, x) => all.concat(trLines(x).filter(l => !l.days && !l.off).map(l => `№ ${x.number} — ${l.line}`)), []) : []; // рядок без дати
  if (free.length) next += trBox('sched', 'info', 'Зміни в розкладі', free);
  put('tr-next', list, next);
  if (rows) trList(list, done ? 1 : 0);
}

// ---- Список: дві колонки за напрямком. Сьогодні вже все проїхало — одразу завтрашній ----
function trList(list, add) {
  let box = list.querySelector('.tr-g');
  if (!box) { list.innerHTML = '<div class="tr-g"></div>'; box = list.firstElementChild; }
  const iso = getKyivDateISO(add), rows = trRows(add, true), cols = [0, 1].map(side => rows.filter(r => r.side === side).map(r => ({ r })));
  const parts = add ? [['day' + iso, `<h3 class="tr-day">Завтра, ${trDate(iso)}</h3>`]] : [];
  parts.push(['h0', '<h3 class="tr-h"><i aria-hidden="true">→</i> до Дніпра</h3>'], ['h1', '<h3 class="tr-h"><i aria-hidden="true">→</i> до П’ятихаток</h3>']);
  cols.forEach((col, side) => { // у цей бік сьогодні вже нічого не їде
    const text = !add && !col.some(c => !c.r.off && !c.r.past && !c.r.wait) ? trFirst(side) : '';
    if (text) col.push({ text }); else if (!col.length) col.push({ text: 'Рейсів немає' });
  });
  for (let i = 0; i < Math.max(cols[0].length, cols[1].length); i++) {
    let open = null;
    cols.forEach((col, side) => {
      const c = col[i], key = c && c.r ? `${iso}|${c.r.i}|${c.r.x.number}` : '';
      if (key && key === trOpen) open = c.r;
      parts.push(key ? [key, trCard(c.r, add, key, i)] : [`f${side}${i}`, `<p class="tr-f">${c ? escapeHTML(c.text) : ''}</p>`]);
    });
    parts.push(['d' + i, `<div class="tr-d nx-two" id="tr-d-${i}"${open ? '' : ' hidden'}>${open ? trStopsHtml(open, add) : ''}</div>`]);
  }
  trPatch(box, parts);
}
// Картка рейсу: номер і час, під ними — коли прибуде (чи що змінилось), стан і стрілка: усередині — зупинки
const TR_AT = { 'Дніпро': 'у Дніпрі', 'П’ятихатки': 'у П’ятихатках', 'Кам’янське': 'у Кам’янському', 'Запоріжжя-Кам’янське': 'у Кам’янському', 'Горяїнове': 'у Горяїновому', 'Верхівцеве': 'у Верхівцевому',
  'Сухачівка': 'у Сухачівці', 'Воскобійня': 'у Воскобійні', 'Верхньодніпровськ': 'у Верхньодніпровську', 'Діївка': 'у Діївці', 'Ерастівка': 'в Ерастівці' };
function trCard(r, add, key, i) {
  const dur = (n) => svitloDur(n).replace(/ (?=год|хв)/g, '\u00A0'), left = r.at - trNow(), none = trNone(r), badge = r.x.badge == null ? '' : String(r.x.badge).trim(), lines = [];
  let cls = '', st = '', time = r.time, tag = '';
  if (none) { cls = ' tr-off'; st = TR_OFF[r.off]; }
  else if (r.delay) { cls = ' tr-late'; st = `запізнення ${dur(r.delay)}`; time = svitloClock(r.at % 1440); lines.push([`за розкладом о\u00A0${r.time}`]); }
  else if (r.wait || add || r.t == null) cls = r.wait ? ' tr-wait' : '';
  else if (r.past) { cls = ' tr-past'; st = 'вже пішла'; }
  else { cls = left <= 10 ? ' tr-soon' : ''; st = left <= 0 ? 'відправляється' : `через ${dur(left)}`; }
  if (r.off === 'end') st = TR_OFF.end;
  if (none && r.past) cls += ' tr-past';
  if (r.lim) lines.push([r.lim, 1]);
  if (!none && r.alt && r.was !== r.time) lines.push([`звичайно о\u00A0${r.was}`, 1]);
  if (!none && r.info.length) lines.push(['є зміни', 1]);
  if (!none && !r.delay && r.arr && (!r.lim || r.end === r.stops.length - 1)) { const at = TR_AT[r.to.replace(/['ʼ`]/g, '’')]; lines.unshift([`${at || 'прибуття'} о\u00A0${r.arr}`]); }
  if (r.win.fromText || (badge && !r.win.untilText)) { cls += ' tr-new'; tag = `${ogIcon('spark')} ${escapeHTML(badge || 'НОВИЙ')}${r.win.fromText ? ` <span>з ${nxYear(r.win.fromText)}</span>` : ''}`; }
  else if (r.win.untilText) { cls += ' tr-end'; tag = `${ogIcon('time')} КУРСУЄ <span>до ${nxYear(r.win.untilText)}</span>`; }
  const on = key === trOpen;
  return `<button type="button" class="tr-c${cls}${trFresh(r.x).length ? ' tr-chg' : ''}${on ? ' tr-on' : ''}" data-k="${escapeHTML(key)}" aria-expanded="${on}" aria-controls="tr-d-${i}">`
    + `<span class="tr-a"><span class="tr-n">${escapeHTML(r.no)}</span>${none ? `<s class="tr-t">${time}</s>` : `<span class="tr-t">${time}</span>`}</span>`
    + lines.map(l => `<span class="tr-b${l[1] ? ' tr-w' : ''}">${nxSoft(escapeHTML(l[0]))}</span>`).join('') + (tag ? `<span class="tr-tag">${tag}</span>` : '')
    + `<span class="tr-s"><span>${st}</span>${ogIcon('down')}</span></button>`;
}
// Усередині рейсу: рядки «Змін» — над зупинками, далі зупинки; пройдені тьмяні, а ті, куди не доїде, — закреслені
function trStopsHtml(r, add) {
  const lines = trFresh(r.x), other = !r.alt && trHere(trStops(r.x.altSchedule)) >= 0 ? trStops(r.x.altSchedule) : null, now = trNow();
  const note = (list) => (list.length ? `<div class="details-note tr-note">${list.map(l => `<span class="note-line">${escapeHTML(l.line)}</span>`).join('')}</div>` : '');
  let day = 0, prev = null;
  const mins = r.stops.map(s => { const m = ltdMinOf(s[1]); if (m == null) return null; if (prev != null && m < prev) day += 1440; prev = m; return m + day; }), base = r.iv >= 0 ? mins[r.iv] : null;
  const grid = (stops, plain) => {
    const per = Math.ceil(stops.length / 3), row = (s, i) => {
      const none = !plain && (r.off === 'off' || !r.runs.some(q => q[0] <= i && i <= q[1])), m = plain || mins[i] == null || base == null ? null : mins[i] - base + r.t + r.delay;
      const cls = none ? 'time-passed' : plain || add || r.wait || m == null ? 'time-normal' : m < now ? 'time-passed' : 'time-green';
      return `<div class="schedule-row${/вільногірськ/i.test(s[0]) ? ' row-highlight' : ''}${none ? ' tr-x' : ''}"><div class="schedule-left"><span class="station-number">${i + 1}.</span><span class="station-name-text">${nxSoft(escapeHTML(s[0]))}</span></div><div class="${cls}">${escapeHTML(s[1])}</div></div>`;
    };
    return `<div class="schedule-grid">${[0, 1, 2].map(c => `<div class="schedule-column">${stops.slice(c * per, c * per + per).map((s, j) => row(s, c * per + j)).join('')}</div>`).join('')}</div>`;
  };
  return note(lines.filter(l => !other || !l.alt)) + (r.stops.length ? grid(r.stops) : '<p class="tr-f">Зупинок у розкладі немає</p>')
    + (other ? `<div class="details-divider"></div>${note(lines.filter(l => l.alt))}${grid(other, true)}` : '');
}
// Дотик до картки: розгорнути зупинки під нею (чи згорнути). До верху піднімаємо, лише коли вони не вміщаються на екрані
function trTap(e) {
  const b = e.target.closest && e.target.closest('.tr-c');
  if (!b) return;
  trOpen = trOpen === b.dataset.k ? '' : b.dataset.k;
  trSection();
  const d = document.getElementById(b.getAttribute('aria-controls')), box = document.getElementById('main-list-widget').getBoundingClientRect();
  if (trOpen && d && (d.getBoundingClientRect().bottom > box.bottom || b.getBoundingClientRect().top < box.top)) b.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
if (TR_NEW) {
  window.addEventListener('online', () => { if (!trData) trRetry(); });
  const list = document.getElementById('list');
  if (list) list.addEventListener('click', trTap);
}

async function loadTrainsData(){
  if (TR_NEW) return trLoad();
  try {
    const d = await fetchCachedJson("https://vilnohirsk-trains-production.up.railway.app/api/trains", 'trains_api', 10);
    if(d&&d.trains) {
      let h = `<div class="table-head"><div>№</div><div>Маршрут</div><div>Відпр.</div></div><div id="trains-content">`;
      let changedTrains = [];
      const changed = [];
      const soonFrom = [], soonUntil = []; // новий розклад, що ще не діє (from), і до якого дня курсують нинішні рейси (until)
      const rows = []; // рейси парами (nxPairs)

      // Двійник з новим розкладом записаний у файлі з «new» у номері («6018 new») — на сайті номер без нього
      const cleanNum = (num) => String(num || '').replace(/new/ig, '').replace(/[\s\-_]+$/,'').trim();
      const today = getKyivDateISO();

      // Клас статусу (future/soon/passed) і відображуваний час для рядка
      const statusFor = (timeStr) => {
        let sc = 'future', dt = timeStr || '—';
        if (timeStr && String(timeStr).includes(':')) {
          const now = getKyivNow(); const [hh, mm] = timeStr.split(':').map(Number);
          const tt = new Date(now); tt.setHours(hh, mm, 0, 0);
          const diff = Math.floor((tt - now) / 60000);
          if (diff < 0) sc = 'passed'; else if (diff <= 10) { sc = 'soon'; dt = `≈ ${diff} хв`; }
        } else sc = 'passed';
        return { sc, dt };
      };

      d.trains.forEach((x, i) => {
        if (!x) return; const id = "train-" + i;
        const win = trainScheduleWindow(x, today);
        if (win.gone) return; // останній день курсування минув — рейсу вже немає
        const hc = x.note && String(x.note).trim() && String(x.note).trim() !== "змін немає...";
        const number = cleanNum(x.number);
        if (hc) { changed.push(x); changedTrains.push(number); }
        if (win.fromText) soonFrom.push(win.fromText); else if (win.untilText) soonUntil.push(win.untilText);

        const badgeText = x.badge != null ? String(x.badge).trim() : '';
        let badgeHtml = '', rowClass = '', numClass = hc ? ' has-changes' : '';
        if (win.fromText || (badgeText && !win.untilText)) {
          // Зелена плашка: текст із badge (без нього — «НОВИЙ»), а до дати from — ще й «з …»
          const since = win.fromText ? ` <span class="train-new-date">з ${NX ? nxYear(win.fromText) : escapeHTML(win.fromText)}</span>` : '';
          badgeHtml = `<div class="train-new-tag">${nxI('🆕', 'spark')} ${escapeHTML(badgeText || 'НОВИЙ')}${since}</div>`;
          rowClass = ' train-new'; numClass = '';
        } else if (win.untilText) {
          badgeHtml = `<div class="train-end-tag">${nxI('⛔', 'time')} КУРСУЄ <span class="train-end-date">до ${NX ? nxYear(win.untilText) : escapeHTML(win.untilText)}</span></div>`;
          rowClass = ' train-ending'; numClass = ' has-changes';
        }

        const st = statusFor(x.time);
        // Поки новий розклад не діє, час зупинок і відправлення не підсвічуємо — все нейтральним
        const timeSc = win.pending ? '' : st.sc;
        const routeCell = `<div class="route-cell"><div class="route-text">${NX ? nxRouteHtml(escapeHTML(x.route)) : escapeHTML(x.route)}</div>${badgeHtml}</div>`;
        const details = `${x.fullSchedule ? renderGrid(x.fullSchedule, false, win.pending) : "Немає даних"}${hc ? `<div class="details-divider"></div><div class="details-note">${noteLinesHtml(x.note)}</div>` : ''}${x.altSchedule ? renderGrid(x.altSchedule, true) : ""}`;

        if (NX) rowClass += timeSc ? ' nx-' + timeSc : ' nx-wait'; // минулі рейси — тихіші, найближчі — яскравіші
        const row = `<div class="train${rowClass}" onclick="toggleTransportDetails('${id}', this)"><div class="train-num-box${numClass}">${escapeHTML(number)}</div>${routeCell}<div class="time-val ${timeSc}">${escapeHTML(win.pending ? (x.time || '—') : st.dt)}</div></div><div class="details" id="${id}">${details}</div>`;
        if (NX) rows.push({ n: number, route: x.route, h: row }); else h += row;
      });
      // Список перемальовується щоразу (час і статуси мають оновлюватись),
      // але відкриті деталі рейсів відновлюємо — інакше вони закривались кожні 2 хв
      const openDetails = Array.from(document.querySelectorAll('#list .details.open')).map(el => el.id);
      document.getElementById("list").innerHTML = h + (NX ? nxPairs(rows) : '') + `</div>`;
      openDetails.forEach(oid => { const el = document.getElementById(oid); if (el) { el.classList.add('open'); if (NX) el.previousElementSibling.classList.add('nx-on'); } });
      
      // Обновляем баннер изменений без перезаписи всей разметки (фикс дубля)
      const banner = document.getElementById("trains-changes-banner");
      const list = document.getElementById("trains-changes-list");
      const emptyBox = document.getElementById("trains-changes-empty");
      if (banner && list) {
          if (changedTrains.length > 0) {
              banner.style.display = 'block';
              if (emptyBox) emptyBox.style.display = 'none';
              list.innerHTML = [...new Set(changedTrains)].map(num =>
                `<span class="train-change-tag">${escapeHTML(num)}</span>`
              ).join('');
          } else {
              banner.style.display = 'none';
              list.innerHTML = '';
              // Змін немає — показуємо спокійний зелений статус (але не тоді, коли вже відомий новий розклад)
              if (emptyBox) emptyBox.style.display = soonFrom.length ? 'none' : 'flex';
          }
      }
      // Новий розклад з певної дати, доки він ще не діє: «Новий розклад з 26 грудня» над списком
      const schedBox = document.getElementById('trains-sched-new');
      if (schedBox) {
        const short = (t) => String(t).replace(' ' + getKyivNow().getFullYear(), ''); // поточний рік не пишемо
        const ends = [...new Set(soonUntil)];
        schedBox.style.display = soonFrom.length ? 'flex' : 'none';
        if (soonFrom.length) {
          schedBox.querySelector('.ok-title').textContent = `Новий розклад з ${short(soonFrom[0])}`;
          schedBox.querySelector('.ok-sub').textContent = (ends.length === 1 ? `Чинний діє до ${short(ends[0])}. ` : '') + (NX ? 'Новий час — у зелених картках' : 'Новий час — у зелених рядках');
        }
      }

      checkNotification('trains', changed);
      updateTrainsTabBadge(new Set(changedTrains).size);
      // Плитка «Електрички»: лише ті, що курсують сьогодні (без нового розкладу, що ще не діє), і окремо — завтрашні
      const runsOn = (day) => d.trains.filter(x => { if (!x) return false; const w = trainScheduleWindow(x, day); return !w.gone && !w.pending; });
      trainsTileList = runsOn(today);
      trainsTileTomorrow = runsOn(getKyivDateISO(1));
      renderTrainsTile();
    }
  } catch(e){ logSectionError('електрички', e); document.getElementById("list").innerHTML='<div class="empty-msg">Помилка завантаження</div>'; } 
}
 
// Рейси, які підсвічуються зеленим у розділі «Потяги» — так само, як робили
// для нового розкладу електричок. Порівнюємо лише цифри номера, тож літери
// чи пробіли в даних не заважають.
//
// Ключ — номер поїзда. Значення:
//   { label: 'до 15 серпня', until: '2026-08-15' }
//     label — що написати на зеленій плашці «КУРСУЄ …»
//     until — останній день підсвітки у форматі РРРР-ММ-ДД (включно).
//             Наступного дня підсвітка й плашка зникнуть САМІ.
//     Якщо until не вказати — підсвітка висітиме, доки її не приберуть руками.
//     Якщо label порожній — буде просто зелений рядок без плашки.
//
// ЩОБ ЗМІНИТИ: правте рядки нижче — додайте номер, приберіть або оновіть дати.
// Старий запис одним рядком ('119': 'до 15 серпня') теж працює: буде підсвітка
// з плашкою, але без автоматичного зникнення — дату треба знімати вручну.
const HIGHLIGHTED_TRAINS = {
  '119': { label: 'до 15 серпня', until: '2026-08-15' },   // Дніпро → Хелм
  '87': { label: 'до 15 серпня', until: '2026-08-15' }     // Дніпро → Ковель
};

// Запис підсвітки для поїзда. Номер об'єднаного поїзда приходить як «79/119»,
// і раніше всі цифри зліплювались у «79119» — підсвітка для 119 (він у списку
// вище) мовчки не спрацювала б. Тепер шукаємо кожен номер окремо.
function findTrainHighlight(number) {
  const parts = String(number || '').split('/').map(n => n.replace(/\D/g, '')).filter(Boolean);
  const hit = parts.find(n => Object.prototype.hasOwnProperty.call(HIGHLIGHTED_TRAINS, n));
  return hit ? HIGHLIGHTED_TRAINS[hit] : undefined;
}

// Об'єднані поїзди (однаковий час відправлення з Вільногірська): кольори блоків у шторці
const LT_VARIANT_COLORS = ['#74b9ff', '#00ff9c', '#ffcc00', '#ff7eb6'];

// Блок «Періодичність» і «Зміни розкладу» для одного поїзда
function longTrainInfoHtml(x) {
  let html = "";
  if (x.periodicityText) html += `<div class="details-divider"></div><div class="details-note" style="color: #74b9ff; background: rgba(116, 185, 255, 0.1); border-color: rgba(116, 185, 255, 0.15);"><b>Періодичність:</b><span style="color:inherit; font-weight:500;">${noteLinesHtml(x.periodicityText)}</span></div>`;
  if (Array.isArray(x.changes) && x.changes.length) html += `<div class="details-divider"></div><div class="details-note" style="color: var(--highlight-color); background: rgba(255, 204, 0, 0.1); border-color: rgba(255, 204, 0, 0.15);"><b>Зміни розкладу:</b><ul style="margin: 8px 0 0 0; padding-left: 20px; text-align: left; font-weight: 500;">${x.changes.map(c => `<li>${escapeHTML(c)}</li>`).join('')}</ul></div>`;
  return html;
}

// Поїзд №79 прямує через Київ — додаємо позначку до маршруту
function longTrainRouteHtml(x) {
  const nums = String(x.number || '').split('/').map(n => parseInt(n.replace(/\D/g, ''), 10));
  return nums.includes(79) ? `${escapeHTML(x.route)} <span style="font-size:0.85em; color:rgba(255,255,255,0.6); font-weight:600;">(через Київ)</span>` : escapeHTML(x.route);
}

// Шторка об'єднаного поїзда: кожен поїзд окремим блоком свого кольору,
// станції/час, яких немає в інших поїздів групи, виділено кольором поїзда
function renderTrainVariants(variants) {
  const key = s => `${s.station}|${s.time}`;
  const sets = variants.map(v => new Set((v.stops || []).map(key)));
  const legend = `<div class="lt-variants-legend">Багатогрупний пасажирський поїзд: вагони різних напрямків курсують разом, маршрут кожної групи — нижче.</div>`;
  return legend + variants.map((v, i) => {
    const color = LT_VARIANT_COLORS[i % LT_VARIANT_COLORS.length];
    const rows = (v.stops || []).map(s => [s.station, s.time, sets.some((set, j) => j !== i && !set.has(key(s)))]);
    return `<div class="lt-variant" style="--v-color:${color}"><div class="lt-variant-head"><span class="lt-variant-num">№${escapeHTML(v.number)}</span><span class="lt-variant-route">${longTrainRouteHtml(v)}</span></div>${rows.length ? renderGrid(rows, false, true) : "Немає даних"}${longTrainInfoHtml(v)}</div>`;
  }).join('');
}

// Порядок закріплених поїздів на початку списку: зранку 38/120 Київ / Хелм → Дніпро, потім пара 42 Трускавець → Дніпро
// і 41 Дніпро → Трускавець, ввечері 37/119 Дніпро → Київ / Хелм
const LONG_TRAINS_PINNED = ['38', '42', '41', '37'];

// Зміна розкладу поїзда з певної дати — необов'язкові поля в schedule.yaml (репозиторій uz-project),
// дати — на Вільногірську («2026-12-06» або «06.12.2026»):
//   until: останній день старого розкладу — червона плашка «⛔ КУРСУЄ до 05.12.2026 включно»,
//          з наступного дня поїзда в списку немає;
//   from:  перший день нового розкладу — до нього зелена плашка «🆕 НОВИЙ з 06.12.2026»;
//   badge: текст зеленої плашки («НОВИЙ») — тримає її й після from, до badgeUntil включно
//          (без badgeUntil — поки поле є у файлі).
// Повертає null (плашки немає), { gone: true } (рейсу вже немає) або { cls, html }.
//
// LONG_TRAINS_NEW_FROM — «лишити тільки новий розклад» (25.12.2026): новий, що починається не пізніше цього дня,
// показуємо вже зараз як звичайний, без плашки, а старий, який до цього дня закінчиться, — ні. Рядки старого розкладу
// при цьому лишаються у файлі до свого останнього дня: за ними вікно затримок знаходить поїзд, що ще йде під старим
// номером, а сповіщення інакше написало б «119 більше не курсує». Пізніші зміни показуються як завжди — з плашками.
const LONG_TRAINS_NEW_FROM = '2026-12-27';

function longTrainPlate(x, today) {
  const dmy = (p) => {
    const s = p.iso.split('-').reverse().join('.'), year = '.' + today.slice(0, 4);
    return NX && s.endsWith(year) ? `${s.slice(0, -5)}<span class="nx-full">${year}</span>` : s; // на телефоні — без поточного року
  };
  const until = parseScheduleDate(x.until), from = parseScheduleDate(x.from), badgeUntil = parseScheduleDate(x.badgeUntil);
  if (until && (today > until.iso || until.iso < LONG_TRAINS_NEW_FROM)) return { gone: true };
  if (until) return { cls: ' train-ending', html: `<div class="train-end-tag">${nxI('⛔', 'time')} КУРСУЄ <span class="train-end-date">до ${dmy(until)} включно</span></div>` };
  if (from && from.iso <= LONG_TRAINS_NEW_FROM) return null;
  const badge = x.badge == null ? '' : String(x.badge).trim();
  const pending = !!from && today < from.iso;
  const badgeOn = !!badge && !(badgeUntil && today > badgeUntil.iso);
  if (!pending && !badgeOn) return null;
  const since = from ? ` <span class="train-new-date">з ${dmy(from)}</span>` : '';
  return { cls: ' train-new', html: `<div class="train-new-tag">${nxI('🆕', 'spark')} ${escapeHTML(badge || 'НОВИЙ')}${since}</div>` };
}

// =========================================================================
// === «ТРАНСПОРТ» ПІСЛЯ РЕВІЗІЇ 28.12.2026 — поки що лише в беті (TP_NEW) ===
// «Потяги» (tp…): одна картка — один поїзд (37 і 79 до Києва їдуть одним составом); ліворуч — до Дніпра, праворуч — з Дніпра.
// Хто запізнюється чи скасований, знає tpLate — по днях і номерах, з даних Укрзалізниці (ltd…): з неї беруть і картка, і вікно
// вгорі, і плитка на головній, тож скрізь той самий час. «Автобуси» (tb…): на картці — найближчий рейс, розклад — усередині.
// Картки — ті самі .tr-…, що в «Електричках».
// Відкрити для всіх: TP_NEW → NX і прибрати старі гілки (loadLongTrainsData, loadBusesData, renderLtDelays), а з ними ltdTicketHtml,
// ltdStopsAtVil, longTrain…, renderTrainVariants, LT_VARIANT_COLORS, HIGHLIGHTED_TRAINS, findTrainHighlight, LONG_TRAINS_PINNED, toggleTransportDetails, nxPairs, nxRouteHtml
// =========================================================================
const TP_SRC = { // і «Попутники» — TP_SRC.rides (ttl — скільки хвилин відповідь ще свіжа, good — чи вона правильна)
  trains: { url: 'https://grateful-enthusiasm-production-c1cc.up.railway.app/schedule', key: 'long_trains_api', name: 'потяги', list: 'long-trains-list', again: 'tpAgainTrains', set: tpSet, draw: tpRender },
  buses: { url: 'https://vilnohirskbuses-production.up.railway.app/api/buses', key: 'buses_api', name: 'автобуси', list: 'buses-list', again: 'tpAgainBuses', set: tbSet, draw: tbRender }
};
const tpOn = { t: '', b: '', s: '', m: '' }; // що розгорнуто: поїзд, автобус, зупинки його рейсу, «Інші поїзди»
const tpFold = () => { tpOn.t = tpOn.b = tpOn.s = tpOn.m = ''; };
const tpLeft = (n) => svitloDur(n).replace(/ (?=год|хв)/g, '\u00A0'); // «2 год 5 хв»: число від слова не відривається

// Розклад: не завантажився — кажемо про це й пробуємо самі: за 5, 10, 20, 40 с, далі раз на хвилину, а повернувся інтернет — одразу
function tpLoad(k) {
  const s = TP_SRC[k];
  if (!s.busy) s.busy = (async () => {
    let bad = null;
    try {
      const d = await fetchCachedJson(s.url, s.key, s.ttl || 30);
      if (!(s.good ? s.good(d) : d && Array.isArray(d[k]) && d[k].length)) throw new Error('порожня відповідь');
      s.set(d);
      s.ok = true; s.tries = 0;
      clearTimeout(s.timer); s.timer = 0;
    } catch (e) { bad = e; }
    s.busy = null;
    if (bad) {
      logSectionError(s.name, bad);
      delete memoryDataCache[s.key]; // зіпсовану відповідь не тримаємо в пам'яті пів години
      if (!s.timer) s.timer = setTimeout(() => { s.timer = 0; if (!document.hidden) tpLoad(k); }, [5, 10, 20, 40, 60][Math.min(s.tries || 0, 4)] * 1000);
      s.tries = (s.tries || 0) + 1;
      if (!s.ok) showSectionFailure(s.list, s.again, k);
    }
    s.draw();
  })();
  return s.busy;
}
function tpAgain(k) {
  const s = TP_SRC[k];
  clearTimeout(s.timer); s.timer = 0; s.tries = 0;
  // Не одразу: натиснута кнопка мусить лишитись на сторінці, доки браузер розносить натискання, — інакше воно «повз розділ»
  setTimeout(() => { const list = document.getElementById(s.list); if (list && !s.ok) list.textContent = 'Завантаження...'; tpLoad(k); }, 0);
}
function tpAgainTrains() { tpAgain('trains'); }
function tpAgainBuses() { tpAgain('buses'); }
// Розділ відкрили: усе згорнуто, а розклад, якого ще немає, пробуємо завантажити одразу
function tpEnter(tabId) {
  const k = tabId === 'buses' ? 'buses' : 'trains';
  tpFold();
  if (!TP_SRC[k].ok) tpLoad(k);
  tbRender(); // «Потяги» малює renderLtDelays
}
// Перемалювали — клавіатура лишається на тій самій кнопці
function tpPatch(box, parts) {
  const a = document.activeElement, was = a && box.contains(a) ? a.dataset : null;
  trPatch(box, parts);
  if (!was || box.contains(a)) return;
  const b = [...box.querySelectorAll('button')].find(x => (was.ltdKey ? x.dataset.ltdKey === was.ltdKey : !!was.tp && x.dataset.tp === was.tp && x.dataset.k === was.k));
  if (b) b.focus({ preventScroll: true });
}

// ---- Поїзди: розклад ----
let tpCards = null, tpDate = '';  // картки розкладу й день, на який сервер порахував runsToday
let tpLate = {};                  // «2026-12-29|06:13|80» (день у Вільногірську, час, номер) → { min, passed }
let tpOff = {};                   // скасовані — так само; час минув — пам'ятаємо: Укрзалізниця прибирає їх зі сторінки раніше, ніж мине день
let tpOkAt = 0, tpFresh = false;  // коли востаннє мали свіжі дані Укрзалізниці й чи свіжі вони зараз
let tpOurs = [], tpElse = [];     // для вікна вгорі: поїзди з затримкою, що зупиняються в нас (групами), і решта
// «Ім.тараса Шевченка» → «ім. Тараса Шевченка»; апостроф — один на весь сайт
const tpName = (s) => String(s == null ? '' : s).trim().replace(/['ʼ`]/g, '’').replace(/^ім\.\s*т(?:араса|\.)\s*шевченка/i, 'ім. Тараса Шевченка').replace(/^обг\.?\s*пункт\s*(\d+)\s*км$/i, 'Обг. пункт $1\u00A0км');
// Кінцеві: «до Києва», «у Києві». Незнайоме місто — просто «Рахів → Дніпро»
const TP_CITY = { 'Дніпро': ['Дніпра', 'у Дніпрі'], 'Київ': ['Києва', 'у Києві'], 'Львів': ['Львова', 'у Львові'], 'Хелм': ['Хелма', 'у Хелмі'], 'Трускавець': ['Трускавця', 'у Трускавці'],
  'Івано-Франківськ': ['Івано-Франківська', 'в Івано-Франківську'], 'Чернівці': ['Чернівців', 'у Чернівцях'], 'Запоріжжя': ['Запоріжжя', 'у Запоріжжі'], 'Ковель': ['Ковеля', 'у Ковелі'],
  'Одеса': ['Одеси', 'в Одесі'], 'Харків': ['Харкова', 'у Харкові'], 'Ужгород': ['Ужгорода', 'в Ужгороді'], 'Рахів': ['Рахова', 'у Рахові'], 'Перемишль': ['Перемишля', 'у Перемишлі'], 'Кривий Ріг': ['Кривого Рогу', 'у Кривому Розі'] };
const tpShort = (s) => tpName(s).replace(TRAIN_STATION_SUFFIX, '').replace(/-\d$/, '').trim(); // «Дніпро-Головний», «Запоріжжя-1» — лише місто
const tpAnd = (a) => a.reduce((s, w, i) => (!i ? w : i < a.length - 1 ? `${s}, ${w}` : `${s} ${/[аеєиіїоуюя]$/i.test(s) && !/^[йїєюя]/i.test(w) ? 'й' : 'і'} ${w}`), '');
const tpNo = (nums) => '№ ' + tpAnd(nums);
const tpUniq = (a) => [...new Set(a)];

function tpSet(d) {
  tpCards = d.trains.filter(Boolean).map(x => {
    const vs = (Array.isArray(x.variants) && x.variants.length > 1 ? x.variants : [x]).filter(Boolean).map(v => {
      const stops = (Array.isArray(v.stops) ? v.stops : []).filter(s => s && s.station).map(s => ({ name: tpName(s.station), time: String(s.time || ''), arr: String(s.arr || '') }));
      const ends = String(v.route || '').split(/\s*(?:→|->|—|–)\s*/).map(tpShort).filter(Boolean);
      return { v, stops, nums: ltdNums(v.number), vi: stops.findIndex(s => LTD_VIL.test(s.name)), from: ends[0] || '', to: ends.length > 1 ? ends[ends.length - 1] : '' };
    });
    // Бік: Дніпро після Вільногірська — до Дніпра (0), перед ним — з Дніпра (1)
    const q = vs.find(z => z.vi >= 0) || vs[0], dn = q.stops.findIndex(s => LTD_DN.test(s.name)), t = ltdMinOf(x.time);
    return { x, vs, t, time: t == null ? String(x.time || '—') : ltdHmOf(t), side: q.vi >= 0 && dn >= 0 ? (dn > q.vi ? 0 : 1) : LTD_DN.test(q.to) ? 0 : 1 };
  });
  tpDate = String(d.date || '');
  ltdSetNumbers(d.trains); // за цим вікно затримок упізнає наші поїзди
}
// Чи їде поїзд у день iso (дата на Вільногірську): сервер віддає дні наперед (runs); без них про інші дні знаємо лише зі слова «щоденно»
const tpGoes = (v, iso) => (Array.isArray(v.runs) ? v.runs.includes(iso) : iso === tpDate ? v.runsToday !== false : !v.periodicityText || /щоденно/i.test(v.periodicityText));
const tpKey = (iso, c, n) => `${iso}|${c.time}|${n}`;

// Поїзд у день add (0 — сьогодні, 1 — завтра, -1 — учора). at — коли справді буде (хвилини від півночі того дня), delay — запізнення,
// off: 'off' — скасований, 'idle' — цього дня не їде; past — уже поїхав; wait — новий розклад, який ще не діє.
// У парі може запізнюватись лише один (80 з Хелма, а 38 з Києва — ні): на картці — той, що буде раніше, решта — рядками more
function tpRow(c, add) {
  const iso = getKyivDateISO(add), now = trNow() - add * 1440, win = trainScheduleWindow(c.x, iso);
  if (win.gone) return null;
  const r = { c, iso, add, now, win, key: `${iso}|${c.x.number}|${c.time}`, at: c.t, delay: 0, off: '', past: false, wait: false, who: null, more: [], late: 0 };
  if (win.pending || c.t == null) { r.wait = true; return r; }
  const go = c.vs.filter(q => tpGoes(q.v, iso)), idle = c.vs.filter(q => !go.includes(q)), all = [];
  if (!go.length) { r.off = 'idle'; return r; }
  go.forEach(q => {
    const keys = q.nums.map(n => tpKey(iso, c, n)), st = keys.map(k => tpLate[k]).find(Boolean), off = keys.some(k => tpOff[k]), min = st ? st.min : 0, at = c.t + min;
    const past = off ? c.t < now : st ? st.passed : at < now; // Укрзалізниця ще бачить його в дорозі — не поїхав, хоч прогноз і минув
    let g = all.find(z => z.off === off && z.past === past && (off || past || z.at === at));
    if (!g) all.push(g = { off, past, at, min, nums: [] });
    g.nums = g.nums.concat(q.nums);
  });
  const rank = (g) => (g.off ? 2 : g.past ? 1 : 0), g0 = all.sort((a, b) => rank(a) - rank(b) || a.at - b.at)[0];
  Object.assign(r, { at: g0.at, delay: g0.min, off: g0.off ? 'off' : '', past: g0.past, late: all.filter(g => !g.past && (g.off || g.min)).length });
  if (all.length > 1 || idle.length) r.who = g0.nums;
  all.slice(1).forEach(g => r.more.push(`${tpNo(g.nums)} ` + (g.off ? 'скасовано' : g.past ? (g.nums.length > 1 ? 'вже поїхали' : 'вже поїхав')
    : `— о ${ltdHmOf(g.at)}${g.min ? `, запізнення ${tpLeft(g.min)}` : ''}`)));
  if (idle.length) r.more.push(`${tpNo(idle.reduce((a, q) => a.concat(q.nums), []))} ${add > 0 ? 'завтра' : 'сьогодні'} не ${idle.length > 1 ? 'їдуть' : 'їде'}`);
  return r;
}
// Поїзди дня за розкладом; сьогодні — ще й учорашній, що запізнюється через північ
function tpRows(add) {
  if (!tpCards) return null;
  const day = (n) => tpCards.map(c => tpRow(c, n)).filter(Boolean);
  return (add ? [] : day(-1).filter(r => r.delay && !r.past && !r.off)).concat(day(add)).sort((a, b) => a.add - b.add || (a.c.t == null ? 1e4 : a.c.t) - (b.c.t == null ? 1e4 : b.c.t));
}
const tpGo = (r) => !r.off && !r.past && !r.wait; // ще буде
const tpSoon = (rows) => rows.filter(tpGo).sort((a, b) => a.at + a.add * 1440 - b.at - b.add * 1440)[0] || null;
// Найближчий поїзд: сьогодні чи завтра, а немає — у наступні дні
function tpNext() {
  const near = tpSoon(tpRows(0).concat(tpRows(1)));
  for (let add = 2; !near && add < 15; add++) { const r = tpSoon(tpRows(add)); if (r) return r; }
  return near;
}
const tpTo = (c) => { const n = c.vs[0].to; return TP_CITY[n] ? 'до ' + TP_CITY[n][0] : n ? '→ ' + n : ''; };
// Перший у наступні дні (side — лише в той бік): «Завтра перший — о 06:13 до Дніпра»
function tpFirst(side) {
  for (let add = 1; add < 15; add++) {
    const r = tpSoon(tpRows(add).filter(z => side == null || z.c.side === side));
    if (r) return `${add === 1 ? 'Завтра перший — ' : `Перший — ${trDate(r.iso)} `}о ${ltdHmOf(r.at)}${side == null ? ' ' + tpTo(r.c) : ''}`;
  }
  return '';
}

// ---- Поїзди: затримки Укрзалізниці ----
// Скільки разів дорогою до Вільногірська минає північ: поїзд із Хелма, що вийшов 28-го, у нас — 29-го
function tpNights(q) {
  let n = 0, prev = null;
  q.stops.slice(0, q.vi + 1).forEach(s => { const m = ltdMinOf(s.time); if (m == null) return; if (prev != null && m < prev) n++; prev = m; });
  return n;
}
// Зводимо поїзди Укрзалізниці («079/080 Хелм → Дніпро») з нашими картками: номер, день у Вільногірську, запізнення тут
function tpFindLate() {
  const d = ltdData, late = {}, off = {};
  tpFresh = !!(d && d.ok && Array.isArray(d.trains)) && ltdPageOk('long');
  tpOurs = []; tpElse = [];
  // Зв'язок пропав — вікна вгорі немає, а картка ще кілька хвилин пам'ятає останнє відоме: «через 5 хв» поїзду, що запізнюється, гірше
  if (!tpFresh) { if (Date.now() - tpOkAt > 10 * 60 * 1000) tpLate = {}; return; }
  tpOkAt = Date.now();
  const ok = { long: true, regional: ltdPageOk('regional') };
  d.trains.forEach(t => {
    if (!t || !ok[t.kind]) return;
    const rt = ltdRoute(t), v = rt.stops.find(s => LTD_VIL.test(String(s.name || ''))), sc = ltdSchedFor(t), un = ltdNums(t.number), o = { t, v, stops: rt.stops, est: rt.est, day: 0, min: 0, nums: un, key: '' };
    const same = (q) => sc && q.nums.some(n => sc.nums.includes(n) && un.includes(n)) && (q.v.from || '') === sc.from && (q.v.until || '') === sc.until;
    const c = tpCards && tpCards.find(z => z.t != null && z.vs.some(same));
    if (c && (v || t.cancelled)) {
      const q = c.vs.find(same), dep = ltdDayDiff(t.date);
      o.c = c; o.q = q; o.nums = q.nums.filter(n => un.includes(n)); o.day = (dep || 0) + (dep == null ? 0 : tpNights(q));
      if (!t.cancelled) {
        const dev = ltdDevOf(v.dev), at = ltdStopDays(t, rt.stops)[rt.stops.indexOf(v)], fc = ltdMinOf(v.fc || v.sched);
        o.min = Math.max(0, dev != null ? dev : +t.delayMin || 0);
        if (at != null && fc != null) o.day = Math.round((at * 1440 + fc - o.min - c.t) / 1440);
      }
      const iso = getKyivDateISO(o.day);
      o.nums.forEach(n => {
        const k = tpKey(iso, c, n);
        if (t.cancelled) off[k] = o.day * 1440 + c.t; else late[k] = { min: o.min, passed: !!v.passed };
      });
      o.key = `${iso}|${c.time}|${t.cancelled ? 'x' : o.min}|${!!(v && v.passed)}`;
    }
    if (!ltdOnWay(t, rt.stops) || (t.pathKnown === false && !ltdInSchedule(t))) return; // уже проїхав нашу лінію
    if (o.c && t.cancelled && o.day * 1440 + o.c.t < trNow()) return; // учорашній скасований — уже не новина
    if (!o.c && !(rt.stops.length ? v : t.vil || ltdInSchedule(t))) { tpElse.push(o); return; } // у Вільногірську не зупиняється
    const g = o.key && tpOurs.find(z => z[0].key === o.key);
    if (g) g.push(o); else tpOurs.push([o]);
  });
  // Скасований зник зі сторінки Укрзалізниці: час ще не минув — його повернули; минув — він так і не поїхав
  const past = getKyivDateISO(-1), today = getKyivDateISO(), now = trNow();
  Object.keys(tpOff).forEach(k => { const p = k.split('|'); if (!late[k] && (p[0] === past || (p[0] === today && ltdMinOf(p[1]) < now))) off[k] = tpOff[k]; });
  tpOff = off;
  tpLate = late;
  tpOurs.forEach(g => g.sort((a, b) => b.stops.length - a.stops.length)); // маршрут — найдовший із групи
  tpOurs.sort((a, b) => (a[0].v && a[0].v.passed ? 1 : 0) - (b[0].v && b[0].v.passed ? 1 : 0) || a[0].day - b[0].day || (a[0].c ? a[0].c.t : 0) - (b[0].c ? b[0].c.t : 0));
}

// Квиток вікна «Затримки поїздів» — вигляд той самий, що й був; g — поїзди, які в нас проходять як один (37 і 79), або один чужий
function tpTicket(g, i) {
  const o = g[0], t = o.t, c = o.c, off = !!t.cancelled, passed = !!(o.v && o.v.passed), nums = c ? tpUniq(c.vs.reduce((a, q) => a.concat(q.nums), [])).filter(n => g.some(z => z.nums.includes(n))) : o.nums;
  // Час у Вільногірську — відправлення, як у нашому розкладі (Укрзалізниця пише прибуття, на 2 хвилини раніше)
  const at = c && !off ? c.t + o.min : null, own = c ? { sched: c.time, fc: at == null ? '' : ltdHmOf(at), est: o.v && o.v.est } : o.v;
  const stops = o.stops.map(s => Object.assign({}, s, { name: tpName(s.name) }, c && s === o.v ? { sched: own.sched, fc: own.fc || s.fc } : {}));
  const hi = stops.findIndex(s => s.here), days = ltdStopDays(t, o.stops);
  let status = off ? '' : String(t.status || ''), when = '';
  if (!off && o.est !== 'all') {
    if (hi >= 0 && hi < stops.length - 1) status += ` · між ${stops[hi].name} і ${stops[hi + 1].name}`;
    else if (hi >= 0) status += ` · прибув до ${stops[hi].name}`;
    else if (stops.length && !stops.some(s => s.passed)) status += ` · ще не відправився з ${(TP_CITY[tpShort(stops[0].name)] || [stops[0].name])[0]}`;
  }
  if (own && (own.fc || own.sched)) {
    const day = c ? o.day + (at == null ? 0 : Math.floor(at / 1440)) : days[o.stops.indexOf(o.v)];
    when = `<div class="ltk-tm${passed || off ? '' : ' vil'}">${passed ? 'Проїхав Вільногірськ' : 'Вільногірськ'} ${ltdDayBadge(day)}${off ? `<s>${escapeHTML(own.sched)}</s>` : ltdTimeHtml(own.sched, own.fc, own.est)}</div>`;
  } else if (!off) { // не зупиняється — час у Дніпрі, а в поїзда з Дніпра — на кінцевій
    const di = t.dir === 'from' ? -1 : stops.findIndex(s => LTD_DN.test(String(s.name || '')) && (s.fc || s.sched)), st = di >= 0 ? stops[di] : t;
    if (st.fc || st.sched) when = `<div class="ltk-tm">${escapeHTML(di >= 0 ? 'Дніпро' : tpShort(t.to))} ${ltdDayBadge(days[di >= 0 ? di : stops.length - 1])}${ltdTimeHtml(st.sched, st.fc)}</div>`;
  }
  const ends = (k) => tpUniq(c ? c.vs.filter(q => g.some(z => z.q === q)).map(q => q[k]) : [tpShort(t[k])]).join(' / '), dates = tpUniq(g.map(z => z.t.date || '')), min = o.min || +t.delayMin || 0;
  const band = [dates.length === 1 && dates[0] ? 'відпр. ' + dates[0] : '', t.kind !== 'long' ? LTD_KIND[t.kind] : ''].filter(Boolean).join(' · ');
  const stamp = off ? '<div class="ltk-stamp x"><span>Рейс</span><b>скасовано</b></div>' : min > 0 ? `<div class="ltk-stamp"><span>Затримка</span><b>${ltdHmm(min)}</b></div>` : '';
  const way = ltdRouteHtml(t, stops, i, o.est);
  return `<article class="ltk ltd-row"><div class="ltk-band"><span>Поїзд № ${escapeHTML(nums.join('/') || t.number || '')}</span><span>${escapeHTML(band)}</span></div>`
    + `<div class="ltk-main"><div class="ltk-info"><div class="ltk-rt">${escapeHTML(ends('from'))} → ${escapeHTML(ends('to'))}</div>${when}`
    + (status ? `<div class="ltk-st">${escapeHTML(status)}</div>` : '') + (!stops.length && t.reason ? `<div class="ltk-st">${escapeHTML(t.reason)}</div>` : '') + way.btn
    + `</div>${stamp ? `<div class="ltk-side">${stamp}</div>` : ''}</div>${way.list}</article>`;
}

// ---- Поїзди: розділ і плитка на головній ----
function tpRender() {
  try { tpFindLate(); } catch (e) { logSectionError('затримки поїздів', e); }
  try { tpTile(); } catch (e) { logSectionError('плитка «Транспорт»', e); }
  try { tpSection(); } catch (e) { logSectionError('потяги', e); }
}
// Плитка: під «Потяги • Автобуси» — найближчий поїзд; у куті — скільки поїздів запізнюється чи скасовано
let tpBadge = '';
function tpTile() {
  const el = document.querySelector('#tile-home [data-merge="transport"] .th-d');
  if (!el || !tpCards) return;
  if (!el.dataset.t) el.dataset.t = el.innerHTML;
  const r = tpNext(), day = r && (r.add > 0 ? r.add : 0) + Math.floor(r.at / 1440) * (r.add < 0 ? 0 : 1);
  const note = !r ? '' : r.delay ? `запізнення ${r.delay < 60 ? tpLeft(r.delay) : ltdHmm(r.delay)}` : day === 1 ? 'завтра' : day > 1 ? trDate(r.iso) : '';
  const html = !r ? el.dataset.t : `<span class="tp-w">${el.dataset.t}</span>` + (`<span class="tp-go${r.delay ? ' tp-late' : ''}"><b>${ltdHmOf(r.at)}</b> ${trTie(tpTo(r.c))}${note ? `<i>${escapeHTML(note)}</i>` : ''}</span>`);
  if (el.dataset.v !== html) { el.dataset.v = html; el.innerHTML = html; }
  const bad = tpRows(0).concat(tpRows(1)).filter(z => z.late), n = bad.reduce((s, z) => s + z.late, 0);
  const badge = n ? tileBadge(ogIcon('time') + n, `Поїздів із затримкою чи скасованих: ${n}`, 'tp-bad') : '';
  if (badge !== tpBadge) { tpBadge = badge; syncTileHome(); }
}

function tpSection() {
  const host = document.getElementById('lt-delays'), list = document.getElementById('long-trains-list');
  if (!host || !list) return;
  const rows = tpRows(0), done = !!rows && !rows.some(r => !r.wait && !r.past && r.off !== 'idle');
  const off = !!(ltdData && ltdData.off), wait = !off && !tpFresh, pg = ltdData && ltdData.ok && ltdData.pages && ltdData.pages.long;
  const lost = ltdFails >= 2 && (!ltdOkAt || Date.now() - ltdOkAt > 60 * 1000);
  let cls = '', parts = [];
  if (tpOurs.length) {
    const hm = ltdHm(ltdData.pages.long.updated);
    cls = 'ltk-panel';
    parts = [['head', `<div class="ltk-head"><span class="ltk-title">${ogIcon('time')} Затримки поїздів</span><span class="ltk-cnt">${tpOurs.length}</span></div>`]];
    tpOurs.forEach((g, i) => parts.push(['q' + (g[0].key ? g[0].key.slice(0, 16) + g[0].nums : ltdKey(g[0].t)), tpTicket(g, i)]));
    parts.push(['foot', `<div class="ltk-foot">Дані Укрзалізниці${hm ? ` · оновлено о ${escapeHTML(hm)}` : ''}</div>`]);
  } else if (done) {
    cls = 'trains-status-ok wait'; parts = trStatus('train', 'Сьогодні поїздів більше немає', [tpFirst()]);
  } else if (rows && wait) {
    cls = 'trains-status-ok wait';
    parts = trStatus('refresh', 'Перевіряємо затримки поїздів…', [lost ? 'Немає зв’язку із сервером — спробуємо ще' : pg && pg.error ? 'Укрзалізниця не відповідає — спробуємо ще' : 'Оновлюємо дані Укрзалізниці']);
  } else if (rows && !off) {
    cls = 'trains-status-ok'; parts = trStatus('train', Object.keys(tpOff).some(k => k.slice(0, 10) === getKyivDateISO()) ? 'Решта поїздів — за розкладом' : 'Усі поїзди — за розкладом', ['Затримок зараз немає']);
  }
  if (host.className !== `lt-delays ${cls}`) host.className = `lt-delays ${cls}`;
  host.hidden = !cls;
  tpPatch(host, parts);
  if (rows) tpList(list, done ? 1 : 0);

  // Поїзди, що в нас не зупиняються, — одним рядком під розкладом; список — на дотик
  let more = document.getElementById('tp-more');
  if (!more) { more = document.createElement('div'); more.id = 'tp-more'; list.parentNode.insertBefore(more, list.nextSibling); }
  const on = tpOn.m === '1';
  tpPatch(more, !tpElse.length ? [] : [['b', `<button type="button" class="tp-more" data-tp="m" data-k="1" aria-expanded="${on}" aria-controls="tp-more-l"><span>Інші поїзди із затримкою · ${tpElse.length}<small>у Вільногірську не зупиняються</small></span>${ogIcon('down')}</button>`],
    ['l', `<div id="tp-more-l"${on ? '' : ' hidden'}>${on ? tpElse.map((o, i) => tpTicket([o], 100 + i)).join('') : ''}</div>`]]);
}

// Картки по дві в ряд, під парою — місце для розгорнутої. cols — два стовпчики: { key, card, open } або { text }
function tpGrid(list, id, on, head, cols) {
  let box = list.querySelector('.tr-g');
  if (!box) { list.innerHTML = '<div class="tr-g"></div>'; box = list.firstElementChild; }
  const parts = head.slice();
  for (let i = 0; i < Math.max(cols[0].length, cols[1].length); i++) {
    let open = '';
    cols.forEach((col, side) => {
      const c = col[i];
      if (c && c.key && c.key === on) open = c.open();
      parts.push(c && c.key ? [c.key, c.card(`${id}-${i}`)] : [`f${side}${i}`, `<p class="tr-f">${c ? trTie(c.text) : ''}</p>`]);
    });
    parts.push(['d' + i, `<div class="tr-d nx-two" id="${id}-${i}"${open ? '' : ' hidden'}>${open}</div>`]);
  }
  tpPatch(box, parts);
}
// o: { f — що розгортає, key, id, cls, no, time, cut — час закреслено, title, lines: [[текст, застереження?]], tag, st }
function tpCardHtml(o) {
  const on = tpOn[o.f] === o.key;
  return `<button type="button" class="tr-c tp-c${o.cls}${on ? ' tr-on' : ''}" data-tp="${o.f}" data-k="${escapeHTML(o.key)}" aria-expanded="${on}" aria-controls="${o.id}">`
    + `<span class="tr-a"><span class="tr-n">${o.no}</span>${o.cut ? `<s class="tr-t">${escapeHTML(o.time)}</s>` : `<span class="tr-t">${escapeHTML(o.time)}</span>`}</span>`
    + `<span class="tp-r">${nxSoft(trTie(o.title))}</span>` + o.lines.filter(l => l[0]).map(l => `<span class="tr-b${l[1] ? ' tr-w' : ''}">${nxSoft(trTie(l[0]))}</span>`).join('')
    + (o.tag ? `<span class="tr-tag">${o.tag}</span>` : '') + `<span class="tr-s"><span>${escapeHTML(o.st)}</span>${ogIcon('down')}</span></button>`;
}
function tpList(list, add) {
  const iso = getKyivDateISO(add), rows = tpRows(add), head = add ? [['day' + iso, `<h3 class="tr-day">Завтра, ${trDate(iso)}</h3>`]] : [];
  head.push(['h0', '<h3 class="tr-h"><i aria-hidden="true">→</i> до Дніпра</h3>'], ['h1', '<h3 class="tr-h"><i aria-hidden="true">→</i> з Дніпра</h3>']);
  const cols = [0, 1].map(side => {
    const mine = rows.filter(r => r.c.side === side), col = mine.map(r => ({ key: r.key, card: (id) => tpCard(r, id), open: () => tpStops(r) }));
    const text = !add && !mine.some(tpGo) ? tpFirst(side) : ''; // у цей бік сьогодні вже нічого не їде
    if (text) col.push({ text }); else if (!col.length) col.push({ text: 'Поїздів немає' });
    return col;
  });
  tpGrid(list, 'tp-d', tpOn.t, head, cols);
}
// «з Києва й Хелма», «до Трускавця», а проїздом через Дніпро — «з Києва до Запоріжжя»
function tpWay(c) {
  const ends = ['from', 'to'].map(k => tpUniq(c.vs.map(q => q[k]).filter(Boolean))), gen = ends.map(a => a.map(n => (TP_CITY[n] || [])[0]));
  if (!ends[0].length || !ends[1].length || !gen[0].concat(gen[1]).every(Boolean)) return ends.map(a => a.join(' / ')).filter(Boolean).join(' → ');
  const from = (/^(?:Льв|Зв|Ст)/.test(gen[0][0]) ? 'зі ' : /^[ЗС]/.test(gen[0][0]) ? 'із ' : 'з ') + tpAnd(gen[0]), to = 'до ' + tpAnd(gen[1]);
  return c.side ? (ends[0].every(n => n === 'Дніпро') ? to : `${from} ${to}`) : ends[1].every(n => n === 'Дніпро') ? from : `${from} ${to}`;
}
// Коли прибуде: до Дніпра — у Дніпрі, з Дніпра — у Києві чи Львові, а немає їх на маршруті — на кінцевій
function tpArr(c) {
  const q = c.vs[0], rest = q.vi >= 0 ? q.stops.slice(q.vi + 1) : [], s = (c.side ? ['Київ', 'Львів'] : ['Дніпро']).map(n => rest.find(z => tpShort(z.name) === n)).find(Boolean) || rest[rest.length - 1];
  return s && (s.arr || s.time) ? `${(TP_CITY[tpShort(s.name)] || [])[1] || 'прибуття'} о ${s.arr || s.time}` : '';
}
function tpCard(r, id) {
  const c = r.c, left = r.at - r.now, badge = String(c.x.badge == null ? '' : c.x.badge).trim(), from = parseScheduleDate(c.x.from), last = parseScheduleDate(c.x.badgeUntil), lines = [];
  let cls = '', st = '', tag = '';
  if (r.off === 'off') { cls = ' tr-off' + (r.past ? ' tr-past' : ''); st = 'скасовано'; }
  else if (r.off) { cls = ' tr-past'; st = r.add ? 'завтра не їде' : 'сьогодні не їде'; }
  else if (r.wait) cls = ' tr-wait';
  else if (r.past) { cls = ' tr-past'; st = tpFresh || (ltdData && ltdData.off) || left < -240 ? 'вже поїхав' : 'мав поїхати'; } // без свіжих даних — чесно: може, й запізнюється
  else if (r.delay) { cls = ' tr-late'; st = `запізнення ${tpLeft(r.delay)}`; }
  else if (!r.add) { cls = left <= 10 ? ' tr-soon' : ''; st = left <= 0 ? 'відправляється' : `через ${tpLeft(left)}`; }
  if (r.delay) lines.push([`${r.who ? `${tpNo(r.who)}, ` : ''}за розкладом${r.add < 0 ? ' вчора' : ''} о ${c.time}`]);
  else if (r.off === 'idle') { for (let n = r.add + 1; n < 15; n++) { const z = tpRow(c, n); if (z && tpGo(z)) { lines.push([`наступний — ${n === 1 ? 'завтра' : trDate(z.iso)}`]); break; } } }
  else if (!r.off) lines.push([tpArr(c)]);
  r.more.forEach(t => lines.push([t, 1]));
  if (r.win.fromText || (badge && !r.win.untilText && !(last && r.iso > last.iso) && !(from && from.iso <= LONG_TRAINS_NEW_FROM))) { cls += ' tr-new'; tag = `${ogIcon('spark')} ${escapeHTML(badge || 'НОВИЙ')}${from ? ` <span>з ${nxYear(from.text)}</span>` : ''}`; }
  else if (r.win.untilText) { cls += ' tr-end'; tag = `${ogIcon('time')} КУРСУЄ <span>до ${nxYear(r.win.untilText)}</span>`; }
  return tpCardHtml({ f: 't', key: r.key, id, cls, no: ltdNums(c.x.number).map(escapeHTML).join('/<wbr>'), time: r.at == null ? c.time : ltdHmOf(r.at), cut: r.off === 'off', title: tpWay(c), lines, tag, st });
}

// ---- Поїзди: зупинки ----
// Список зупинок: rows — [назва, час, клас часу, напис над зупинкою]; на телефоні — у дві колонки, ширше — у три
function tpGridHtml(rows) {
  const per = Math.ceil(rows.length / 3), one = (s, i) => {
    const row = `<div class="schedule-row${LTD_VIL.test(s[0]) ? ' row-highlight' : ''}${s[2] === 'tr-x' ? ' tr-x' : ''}"><div class="schedule-left"><span class="station-number">${i + 1}.</span><span class="station-name-text">${nxSoft(escapeHTML(s[0]))}</span></div><div class="${s[2] === 'tr-x' ? 'time-passed' : s[2]}">${escapeHTML(s[1])}</div></div>`;
    return s[3] ? `<div class="tp-u"><div class="tp-lab">${trTie(s[3])}</div>${row}</div>` : row;
  };
  return `<div class="schedule-grid">${[0, 1, 2].map(k => rows.slice(k * per, k * per + per).map((s, j) => one(s, k * per + j)).join('')).filter(Boolean).map(h => `<div class="schedule-column">${h}</div>`).join('')}</div>`;
}
// Зупинки поїзда одним списком: до Вільногірська — відправлення, далі — прибуття. У пари (37 і 79) спільні зупинки — раз,
// а де їде лише один — так і підписано
function tpStops(r) {
  const vs = r.c.vs.filter(q => q.stops.length), hm = (q, j) => (q.vi >= 0 && j > q.vi ? q.stops[j].arr || q.stops[j].time : q.stops[j].time);
  const list = (q, who) => {
    let day = 0, prev = null, was = null;
    const mins = q.stops.map((s, j) => { const m = ltdMinOf(hm(q, j)); if (m == null) return null; if (prev != null && m < prev) day += 1440; prev = m; return m + day; }), base = q.vi >= 0 ? mins[q.vi] : null;
    let night = 0;
    return tpGridHtml(q.stops.map((s, j) => {
      const m = mins[j] == null || base == null ? null : mins[j] - base + r.at, note = [], key = who ? who[j].join() : '';
      if (who && key !== was) { if (who[j].length < who.all) note.push(`${j ? 'далі лише' : 'лише'} ${tpNo(who[j])}`); else if (j) note.push(tpNo(who[j])); was = key; }
      if (mins[j] != null && Math.floor(mins[j] / 1440) > night) { night = Math.floor(mins[j] / 1440); note.push('наступного дня'); }
      return [s.name, hm(q, j), r.off === 'off' ? 'tr-x' : r.off || r.wait || r.add > 0 || m == null ? 'time-normal' : m < r.now ? 'time-passed' : 'time-green', note.join(', ')];
    }));
  };
  // Найдовший маршрут — основа; решта мають цілком лягти в нього. Не лягають — кожен окремо
  const main = vs.slice().sort((a, b) => b.stops.length - a.stops.length)[0], who = main ? main.stops.map(() => []) : [];
  const fits = vs.every(q => {
    const at = main.stops.findIndex(s => s.name === q.stops[0].name);
    if (at < 0 || !q.stops.every((s, j) => main.stops[at + j] && main.stops[at + j].name === s.name && hm(main, at + j) === hm(q, j))) return false;
    q.stops.forEach((s, j) => { who[at + j] = who[at + j].concat(q.nums); });
    return true;
  });
  who.all = vs.reduce((n, q) => n + q.nums.length, 0);
  const body = !vs.length ? '<p class="tr-f">Зупинок у розкладі немає</p>' : fits ? list(main, vs.length > 1 ? who : null)
    : vs.map(q => `<h4 class="tp-h">${tpNo(q.nums.map(escapeHTML))} ${escapeHTML(q.from)} → ${escapeHTML(q.to)}</h4>${list(q)}`).join('');

  // Зміни в розкладі — над зупинками, дні курсування — під ними; що вже минуло, не пишемо
  const today = getKyivDateISO(), several = r.c.vs.length > 1, say = r.c.vs.map(q => tpDays(q.v.periodicityText, today)), chg = {};
  r.c.vs.forEach(q => (Array.isArray(q.v.changes) ? q.v.changes : []).forEach(t => { if (!tpOld(t, today)) chg[t] = (chg[t] || []).concat(q.nums); }));
  const notes = Object.keys(chg).map(t => (several && chg[t].length < who.all ? `${tpNo(chg[t])}: ${t}` : t));
  const days = tpUniq(say).length === 1 ? (say[0] ? `${several ? 'Курсують' : 'Курсує'} ${say[0]}` : '') : r.c.vs.map((q, i) => (say[i] ? `${tpNo(q.nums)} — ${say[i]}` : '')).filter(Boolean).join('. ');
  return (notes.length ? `<div class="details-note tr-note">${notes.map(t => `<span class="note-line">${escapeHTML(t)}</span>`).join('')}</div>` : '') + body + (days ? `<p class="tr-f">${trTie(days)}</p>` : '');
}
// Дати в тексті: «26/12/2026», «31/07», «27 грудня» → «@2026-12-26@». Рік не вказано — за наступною датою, а немає її — найближчий до сьогодні
const TP_DATE = new RegExp(`(\\d{1,2})[/.](\\d{1,2})(?:[/.](\\d{4}|\\d{2}))?(?![\\d:])|(\\d{1,2})\\s+(${UA_MONTHS_GENITIVE.join('|')})(?:\\s+(\\d{4}))?`, 'gi'), TP_ISO = /@(\d{4}-\d\d-\d\d)@/g;
function tpMark(text, today) {
  const s = String(text == null ? '' : text), list = [], y0 = +today.slice(0, 4);
  s.replace(TP_DATE, (...a) => { list.push({ d: +(a[1] || a[4]), m: a[2] ? +a[2] : UA_MONTHS_GENITIVE.indexOf(a[5].toLowerCase()) + 1, y: +(a[3] || a[6]) || 0 }); return ''; });
  for (let i = list.length - 1; i >= 0; i--) {
    const x = list[i], z = list[i + 1], far = (y) => Math.abs(Date.UTC(y, x.m - 1, x.d) - Date.parse(today));
    if (x.y) x.y += x.y < 100 ? 2000 : 0; else x.y = z ? z.y - (x.m > z.m ? 1 : 0) : [y0 - 1, y0, y0 + 1].reduce((p, q) => (far(q) < far(p) ? q : p));
  }
  return s.replace(TP_DATE, (t) => { const x = list.shift(); return x.d && x.d < 32 && x.m && x.m < 13 ? `@${trIso(x.y, x.m, x.d)}@` : t; });
}
const tpDates = (s) => (s.match(TP_ISO) || []).map(t => t.slice(1, 11)).sort();
// Рядок «Змін», усі дати якого минули: «У Вільногірську за новим розкладом — з 27 грудня (…)». «З 20 жовтня не курсує» діє й далі
function tpOld(text, today) {
  const s = tpMark(text, today).trim(), d = tpDates(s);
  return !s || (d.length > 0 && d[d.length - 1] < today && !(d.length === 1 && /(?:^|[\s(])(?:з|із|зі|від)\s+@/i.test(s) && /не курсу|не їде|відмін|скасов|не зупин/i.test(s)));
}
// Дні курсування без минулого: «з 26/12/2026 щоденно» → «щоденно»; «1–31/08 по непарних; з 2/11/2026 по парних» → «по парних»
function tpDays(text, today) {
  return tpMark(text, today).split(/\s*[;*]\s*|,\s*(?=курсу)/).map(t => t.trim()).filter(Boolean).map(t => {
    const d = tpDates(t), last = d[d.length - 1];
    if (last && last <= today && /зі змінами/i.test(t)) return '';
    if (last && last <= today && d.length === 1 && /^з\s+@/i.test(t)) return t.replace(/^з\s+@[^@]+@\s*/i, '');
    return last && last < today ? '' : t.replace(TP_ISO, (m, iso) => trDate(iso));
  }).filter(Boolean).join('; ');
}

// ---- Автобуси ----
// Розклад лежить на іншому сервері, тож описки й скорочення виправляємо на показі, а зірочки з примітками внизу міняємо на слова
let tbList = null;
const tbFix = (s) => String(s == null ? '' : s).trim().replace(/['ʼ`]/g, '’').replace(/ч\/з\s*/g, 'через ').replace(/Кривого Рігу/g, 'Кривого Рогу').replace(/В-Дніпровську(?![а-яіїєґ])/g, 'Верхньодніпровська')
  .replace(/В-Дніпровськ(?![а-яіїєґ])/g, 'Верхньодніпровськ').replace(/зализнич?н?ий/g, 'залізничний').replace(/маг\. Ольга/g, 'маг. «Ольга»').replace(/^З с\. Дідове$/, 'З Дідового').replace(/^АС\s*-?\s*1$/, 'автостанція АС1');
const TB_TO = { 'Лихівка': 'Лихівки', 'Дідове': 'Дідового', 'Дніпро': 'Дніпра', 'Кривий Ріг': 'Кривого Рогу', 'Верхньодніпровськ': 'Верхньодніпровська' };
const TB_WORK = /крім\s+вихідних|(?:лише|тільки)\s+(?:в|у)\s+будні/i;
const tbLow = (s) => s.charAt(0).toLowerCase() + s.slice(1);
function tbSet(d) {
  tbList = d.buses.filter(Boolean).map((b, i) => {
    const foot = {}, used = {}, notes = [];
    [b.note, b.info].forEach(n => tbFix(n).split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach(l => { const m = /^(\*+)\s*(.+)$/.exec(l); if (m) foot[m[1]] = m[2]; else notes.push(l); }));
    const dirs = (Array.isArray(b.directions) ? b.directions : []).filter(Boolean).map(z => {
      const title = tbFix(z.title), m = /^(.*?)\s*\((.+)\)$/.exec(title), head = m ? m[1] : title;
      const rows = (Array.isArray(z.rows) ? z.rows : []).filter(Boolean).map(q => {
        const a = Array.isArray(q) ? { label: q[0], time: q[1] } : q, l = /^(.*?)\s*(\**)$/.exec(tbFix(a.label)), note = (l[2] && foot[l[2]]) || '';
        if (note) used[l[2]] = 1;
        const text = l[1].replace(/^(?:рейс\s*\d+|щоденно|крім вихідних)$/i, ''), at = /повз\s+(?:залізничний\s+)?вокзал\s+(.+?)\.?$/i.exec(note);
        if (/електро|електрич/i.test(note)) used.train = 1;
        const t = ltdMinOf(a.time);
        return { t, time: t == null ? String(a.time || '').trim() : ltdHmOf(t), text, work: TB_WORK.test(l[1]) || TB_WORK.test(note), stops: (Array.isArray(a.stops) ? a.stops : []).filter(s => Array.isArray(s) && s[0]).map(s => [tbFix(s[0]), String(s[1] || '')]),
          extra: !note || TB_WORK.test(note) || /електро|електрич/i.test(note) ? '' : at ? `повз вокзал ${at[1].replace(/-Пас$/, '-Пас.')}` : tbLow(note) };
      });
      return { head, sub: m ? tbFix(m[2]) : '', rows, out: /^З Вільногірська/i.test(head) || /^(?:Від|До) /.test(head), via: /^До /.test(head), city: /^Від /.test(head),
        from: /лікарн/i.test(title) ? 'від лікарні' : /вокзал/i.test(title) ? 'від вокзалу' : tbLow(head) };
    });
    // Примітка, на яку не посилається жоден рейс, — про весь маршрут
    Object.keys(foot).forEach(k => { if (used[k]) return; if (TB_WORK.test(foot[k])) dirs.forEach(z => z.rows.forEach(q => { q.work = true; })); else notes.push(foot[k]); });
    // «До Кривого Рогу» з рейсами «З Вільногірська»: звідки — у підписі напрямку, а не в кожному рядку
    dirs.forEach(z => { if (z.via && z.rows.length && z.rows.every(q => q.text === z.rows[0].text && /^з\s/i.test(q.text))) { z.sub = tbLow(z.rows[0].text); z.rows.forEach(q => { q.text = ''; }); } });
    if (dirs.length && !dirs.some(z => z.out)) dirs[0].out = true;
    if (used.train) notes.push('Час може змінитися разом із розкладом електричок — уточнюйте у водія');
    const route = tbFix(b.route), way = /^(.+?)\s*\((через .+)\)$/.exec(route), two = /^Вільногірськ\s*⇄\s*(?:с\.\s*)?(.+)$/.exec(route);
    return { key: String(b.id || i), dirs, notes, via: way ? way[2] : '', title: way ? way[1] : two && TB_TO[two[1]] ? 'До ' + TB_TO[two[1]] : route };
  });
}
const tbDay = (add) => { const n = getKyivNow(); n.setHours(12, 0, 0, 0); n.setDate(n.getDate() + add); return n.getDay(); };
const tbGoes = (q, add) => !q.work || tbDay(add) % 6 !== 0; // «крім вихідних»: субота — 6, неділя — 0
// Найближчий рейс напрямку: { q, d, add, left }; у вихідні рейс «у будні» — аж у понеділок
function tbNext(d) {
  const now = trNow();
  for (let add = 0; add < 8; add++) {
    const q = d.rows.filter(z => z.t != null && tbGoes(z, add) && (add || z.t >= now)).sort((a, b) => a.t - b.t)[0];
    if (q) return { q, d, add, left: q.t + add * 1440 - now };
  }
  return null;
}
const tbWhen = (n) => (!n.add ? (n.left <= 0 ? 'відправляється' : `через ${tpLeft(n.left)}`) : n.add === 1 ? 'завтра' : ['у неділю', 'у понеділок', 'у вівторок', 'у середу', 'у четвер', 'у п’ятницю', 'у суботу'][tbDay(n.add)]);
function tbRender() {
  const list = document.getElementById('buses-list');
  if (!list || !tbList) return;
  try {
    const all = tbList.map(b => ({ key: b.key, card: (id) => tbCard(b, id), open: () => tbOpen(b) }));
    tpGrid(list, 'tb-d', tpOn.b, [], [0, 1].map(side => all.filter((b, i) => i % 2 === side)));
  } catch (e) { logSectionError('автобуси', e); }
}
function tbCard(b, id) {
  const next = b.dirs.filter(d => d.out).map(tbNext).filter(Boolean).sort((a, z) => a.left - z.left), n = next[0], rest = next.slice(1), lines = [];
  const at = (x) => (x.add ? `${tbWhen(x)} о ${x.q.time}` : x.q.time), from = (x) => (/^від\s/i.test(x.q.text) ? x.q.text : [x.d.from, x.q.text].filter(Boolean).join(' '));
  let title = b.title;
  if (n && n.d.via) { title = n.d.head; rest.forEach(x => lines.push([`${tbLow(x.d.head)} — ${at(x)}`])); }
  else if (n && n.d.city) lines.push([[from(n)].concat(rest.map(x => `${from(x)} — ${at(x)}`)).join('; ')]);
  else if (n) {
    const more = n.d.rows.filter(q => q.t > n.q.t && tbGoes(q, n.add)).sort((a, z) => a.t - z.t)[0];
    lines.push([[b.via, more ? `далі\u00A0${more.time}` : !n.add && n.d.rows.length > 1 ? 'останній сьогодні' : ''].filter(Boolean).join(' · ')]);
  }
  return tpCardHtml({ f: 'b', key: b.key, id, cls: !n || n.add ? ' tr-wait' : n.left <= 10 ? ' tr-soon' : '', no: ogIcon('bus'), time: n ? n.q.time : 'Розклад', title, lines, st: n ? tbWhen(n) : '' });
}
// Увесь розклад маршруту: напрямки поруч. Сьогодні вже поїхали — тьмяні, найближчий — зелений; рейсів сьогодні більше немає — усі звичайні
function tbOpen(b) {
  const now = trNow(), size = Math.max(1, ...b.dirs.map(d => d.rows.length));
  let stops = '';
  const cols = b.dirs.map((d, di) => {
    const n = tbNext(d), today = !!n && !n.add;
    const rows = d.rows.map((q, qi) => {
      const on = !!n && n.q === q, dim = !on && ((today && q.t != null && q.t < now) || !tbGoes(q, 0)), key = `${b.key}|${di}|${qi}`, open = tpOn.s === key;
      if (open && q.stops.length) stops = `<div class="tb-s" id="tb-s"><h4 class="tp-h">${escapeHTML(q.time)} ${escapeHTML(q.stops[0][0])} → ${escapeHTML(q.stops[q.stops.length - 1][0])}</h4>${tpGridHtml(q.stops.map(s => [s[0], s[1], 'time-normal']))}</div>`;
      const text = [on ? `<i>${tbWhen(n)}</i>` : ''].concat([q.text, q.extra, q.work ? 'у будні' : ''].filter(Boolean).map(t => `<span>${nxSoft(trTie(t))}</span>`)).join('');
      return `<div class="tb-r${on ? ' tb-on' : ''}${dim ? ' tb-dim' : ''}"><b>${escapeHTML(q.time)}</b><div>${text}</div>`
        + (q.stops.length ? `<button type="button" class="tb-st" data-tp="s" data-k="${escapeHTML(key)}" aria-expanded="${open}" aria-controls="tb-s">${q.stops.length}\u00A0${pluralUk(q.stops.length, 'зупинка', 'зупинки', 'зупинок')} ${ogIcon('down')}</button>` : '') + '</div>';
    });
    while (rows.length < size) rows.push('<div></div>');
    return `<h4>${trTie(d.head)}${d.sub ? `<small>${trTie(d.sub)}</small>` : ''}</h4>${rows.join('')}`;
  });
  let html = '';
  for (let i = 0; i < cols.length; i += 2) html += `<div class="tb-g" style="grid-template-rows:repeat(${size + 1},auto)">${cols.slice(i, i + 2).join('')}</div>`;
  return (html || '<p class="tr-f">Рейсів у розкладі немає</p>') + stops + b.notes.map(t => `<p class="tr-f">${trTie(t)}</p>`).join('');
}

// Дотик: розгорнути картку, рейс чи «Інші поїзди» (або згорнути). Угору піднімаємо, лише коли розгорнуте не вміщається на екрані
function tpTap(e) {
  ltdToggle(e);
  const b = e.target.closest && e.target.closest('[data-tp]');
  if (!b) return;
  const f = b.dataset.tp, k = b.dataset.k, id = b.getAttribute('aria-controls');
  tpOn[f] = tpOn[f] === k ? '' : k;
  if (f === 'b') tpOn.s = '';
  if (f === 't' || f === 'm') tpSection(); else tbRender();
  const d = tpOn[f] && document.getElementById(id), box = document.getElementById('main-list-widget').getBoundingClientRect();
  if (!d || (d.getBoundingClientRect().bottom <= box.bottom && (f === 's' || b.getBoundingClientRect().top >= box.top))) return;
  if (f === 's') d.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); else b.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
if (TP_NEW) {
  ['long-trains', 'buses'].forEach(id => { const s = document.getElementById(id); if (s) s.addEventListener('click', tpTap); });
  const again = (now) => Object.keys(TP_SRC).forEach(k => { if (!TP_SRC[k].ok) { if (now) tpAgain(k); else tpLoad(k); } });
  setInterval(() => { if (!document.hidden) { tpRender(); tbRender(); } }, 30 * 1000); // «через … хв», «вже поїхав»
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { tpRender(); tbRender(); if (Object.keys(TP_SRC).some(k => TP_SRC[k].tries)) again(); } });
  window.addEventListener('online', () => again(true));
}

async function loadLongTrainsData() {
  if (TP_NEW) return tpLoad('trains');
  try {
    const d = await fetchCachedJson("https://grateful-enthusiasm-production-c1cc.up.railway.app/schedule", 'long_trains_api', 30);
    if(d&&d.trains) {
      ltdSetNumbers(d.trains); // вікно затримок звіряє з ними скасовані поїзди без маршруту
      let h = `<div class="table-head"><div>№</div><div>Маршрут</div><div>Відпр.</div></div>`;
      // Сортуємо поїзди за часом відправлення (00:01, 04:04, ...)
      const toMin = (t) => { const m = String(t || '').match(/(\d{1,2}):(\d{2})/); return m ? (+m[1]) * 60 + (+m[2]) : 99999; };
      // Поїзди з LONG_TRAINS_PINNED показуються першими у вказаному порядку, решта — за часом
      const pinIdx = (x) => { const nums = String(x.number || '').split('/'); const i = LONG_TRAINS_PINNED.findIndex(n => nums.includes(n)); return i < 0 ? Infinity : i; };
      const sortedTrains = Array.isArray(d.trains) ? d.trains.filter(Boolean).slice().sort((a, b) => (pinIdx(a) - pinIdx(b)) || (toMin(a.time) - toMin(b.time))) : [];
      // Дата теж у підписі: опівночі плашки змінюються, навіть якщо дані з кешу ті самі
      const today = getKyivDateISO();
      if (!dataChanged('render_longtrains', { today, trains: sortedTrains })) return; // без змін — не закриваємо відкриті деталі
      const rows = []; // рейси парами (nxPairs)
      sortedTrains.forEach((x,i) => {
        if(!x) return; const id = "lt-" + i; const sm = x.stops ? x.stops.map(s => [s.station, s.time]) : [];
        // Плашка зміни розкладу з сервера: «КУРСУЄ до …» (старий) або «НОВИЙ з …» (новий)
        const plate = longTrainPlate(x, today);
        if (plate && plate.gone) return; // останній день старого розкладу минув — рейсу вже немає
        // Об'єднаний поїзд (кілька поїздів з однаковим часом) — у шторці кожен окремо
        const isMulti = Array.isArray(x.variants) && x.variants.length > 1;
        const routeText = longTrainRouteHtml(x);
        // Зелена підсвітка рейсу (клас train-new забарвлює і рамку, і номер)
        const rawHighlight = plate ? undefined : findTrainHighlight(x.number);
        // Приймаємо і новий запис обʼєктом, і старий одним рядком
        const highlight = (typeof rawHighlight === 'string') ? { label: rawHighlight } : rawHighlight;
        const isHighlightActive = !!highlight && (!highlight.until || today <= highlight.until);
        const rowClass = plate ? plate.cls : isHighlightActive ? ' train-new' : '';
        // Після дати until підсвітка та плашка автоматично зникають
        const untilTxt = isHighlightActive ? String(highlight.label || '').trim() : '';
        const untilTag = plate ? plate.html : untilTxt ? `<div class="train-new-tag">${nxI('🚆', 'train')} КУРСУЄ <span class="train-new-date">${escapeHTML(untilTxt)}</span></div>` : '';
        const routeCell = `<div class="route-cell"><div class="route-text${isMulti ? ' multi' : ''}">${NX ? nxRouteHtml(routeText) : routeText}</div>${untilTag}</div>`;
        const numHtml = String(x.number || '').split('/').map(escapeHTML).join('/<wbr>');
        const detailsHtml = isMulti ? renderTrainVariants(x.variants) : `${sm.length ? renderGrid(sm, false, true) : "Немає даних"}${longTrainInfoHtml(x)}`;
        const row = `<div class="train${rowClass}" onclick="toggleTransportDetails('${id}', this)"><div class="train-num-box${isMulti ? ' multi' : ''}">${numHtml}</div>${routeCell}<div class="time-val">${escapeHTML(x.time)}</div></div><div class="details" id="${id}">${detailsHtml}</div>`;
        if (NX) rows.push({ n: String(x.number || ''), route: x.route, h: row }); else h += row;
      });
      document.getElementById("long-trains-list").innerHTML = NX ? h + nxPairs(rows) : h;
    }
  }catch(e){ logSectionError('потяги', e); invalidateRender('render_longtrains'); document.getElementById("long-trains-list").innerHTML='<div class="empty-msg">Помилка завантаження</div>'; }
}

// =========================================================================
// === ЗАТРИМКИ ПОЇЗДІВ ЧЕРЕЗ ВІЛЬНОГІРСЬК (вікно вгорі шторки «Потяги») ===
// Дані — Укрзалізниця, сторінки «Що з моїм поїздом?» (uz-vezemo.uz.gov.ua: дальні, регіональні й приміські)
// через наш сервер: він розбирає таблиці й віддає лише поїзди до Дніпра, з Дніпра чи через Дніпро лінією
// повз Вільногірськ (через П'ятихатки й Кам'янське). Оновлюємо раз на 5 с і лише поки шторка «Потяги»
// відкрита, а вкладка видима. Інформація — лише на сайті.
// Порядок: спершу поїзди із зупинкою у Вільногірську, нижче — решта. До Дніпра поїзд видно, доки не прибуде
// в Дніпро; з Дніпра — доки не мине П'ятихатки (-Пас. чи -Стик.).
// =========================================================================
const LTD_URL = 'https://vilnohirsk-blablacar-api-production-67d3.up.railway.app/api/uz-delays';
const LTD_EVERY = 5 * 1000;
const LTD_KIND = { long: 'далекий', regional: 'регіональний', suburban: 'електричка' };
let ltdData = null, ltdOkAt = 0, ltdBusy = false, ltdFails = 0;
let ltdNumbers = new Set(); // номери поїздів розкладу «Потяги» (лише цифри, без нулів на початку)
// Поїзди розкладу «Потяги» поодинці (й ті, що в об'єднаній картці): номери й усі зупинки з часом за розкладом.
// Звідси беремо зупинки, коли Укрзалізниця їх ще не показує (поїзд «Готується») чи пропускає Вільногірськ
let ltdSched = [];
const ltdOpenKeys = new Set(); // поїзди з розгорнутим розкладом по зупинках — лишаються розгорнутими після оновлення

const ltdNums = (number) => String(number || '').split('/').map(n => n.replace(/\D/g, '').replace(/^0+(?=\d)/, '')).filter(Boolean);
function ltdSetNumbers(trains) {
  const set = new Set(), list = [];
  (trains || []).forEach(x => {
    if (!x) return;
    ltdNums(x.number).forEach(n => set.add(n));
    (Array.isArray(x.variants) && x.variants.length ? x.variants : [x]).forEach(v => {
      if (!v) return;
      const nums = ltdNums(v.number);
      nums.forEach(n => set.add(n));
      const stops = (Array.isArray(v.stops) ? v.stops : []).filter(s => s && s.station && s.time)
        .map(s => ({ name: String(s.station).trim(), time: String(s.time).trim() }));
      if (nums.length && stops.length) list.push({ nums, stops, from: v.from || '', until: v.until || '' });
    });
  });
  const was = [...ltdNumbers].sort().join() + JSON.stringify(ltdSched), now = [...set].sort().join() + JSON.stringify(list);
  ltdNumbers = set;
  ltdSched = list;
  if (was !== now && ltdData) renderLtDelays();
}
function ltdIsOpen() {
  const sec = document.getElementById('long-trains'), drawer = document.getElementById('main-list-widget');
  return !!(sec && sec.classList.contains('active') && drawer && drawer.classList.contains('open'));
}

// Один запит до /api/uz-delays для обох місць: вікна «Потяги» й банера «Електрички». Запит уже йде — чекаємо його
let ltdPending = null;
function ltdFetch() {
  if (ltdPending) return ltdPending;
  ltdBusy = true;
  ltdPending = (async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const r = await fetch(LTD_URL, { cache: 'no-store', signal: ctrl.signal });
      const d = await r.json();
      if (d && typeof d === 'object') { ltdData = d; ltdOkAt = Date.now(); ltdFails = 0; }
    } catch (e) {
      ltdFails++; // мережа чи сервер — лишаємо попередні дані, вікно скаже, якщо зв'язку немає довго
    } finally {
      clearTimeout(timer);
      ltdBusy = false;
      ltdPending = null;
      if (TP_NEW) tpRender(); // і плитка на головній знає про затримку
    }
  })();
  return ltdPending;
}
// Дані сторінки Укрзалізниці key (long / regional / suburban), яким можна вірити зараз. Поїзд, якого вже немає на
// сторінці УЗ, не має лишатися й у нас, тож показуємо лише свіже. Браузер мав отримати відповідь сервера недавно:
// поки шторка «Потяги» чи «Електрички» відкрита й питає раз на 5 с — до 30 с; на головній, де дані оновлюються раз
// на 2 хв, — до 2,5 хв. А сервер мав брати цю сторінку УЗ не давніше 90 с тому (за його ж годинником).
// Вкладку повернули через годину чи шторку відкрили знову — старий список не показуємо, чекаємо свіжого
function ltdPageOk(key) {
  const d = ltdData;
  if (!d || !d.ok || !ltdOkAt) return false;
  if (Date.now() - ltdOkAt > (ltdIsOpen() || trainsSecIsOpen() ? 30 : 150) * 1000) return false;
  const p = d.pages && d.pages[key], at = p ? (+p.at || Date.parse(p.at) || 0) : 0, now = Date.parse(d.serverTime) || 0;
  return at > 0 && now > 0 && now - at <= 90 * 1000;
}
// Шторка «Електрички» відкрита
function trainsSecIsOpen() {
  const sec = document.getElementById('trains'), drawer = document.getElementById('main-list-widget');
  return !!(sec && sec.classList.contains('active') && drawer && drawer.classList.contains('open'));
}
// Раз на 5 с — лише поки відкрита шторка «Потяги» чи «Електрички» й вкладку видно
async function loadLtDelays() {
  if (document.hidden) return;
  const lt = ltdIsOpen(), tr = trainsSecIsOpen();
  if (!lt && !tr) return;
  await ltdFetch();
  renderLtDelays();
  if (tr) renderDelaysBanner();
}

// Вікно у вигляді «квитків»: кожен поїзд — квиток. Смуга «Поїзд № …» і дата, поля «Звідки / Куди / Вільногірськ /
// Дніпро / Статус», перфорація, нижче — причина й червоний штамп «Затримка +0:40»; кнопка «Маршрут» розгортає
// всі зупинки у форматі «Застосунок»: прогноз, закреслений розклад і червона плашка затримки.
// УЗ пише ту саму пару номерів («041/042») для обох напрямків — тож і звідки
const ltdKey = (t) => `${t.kind}|${t.number}|${t.date || ''}|${t.from || ''}`;
// «Дніпро-Головний» → «Дніпро», «Київ-Пас.» → «Київ», «Дніпро-Гол.» → «Дніпро»
const ltdShort = (n) => String(n || '').replace(/-Головний$/i, '').replace(/-(Пас|Гол)\.?$/i, '');
// 40 → «+0:40», 115 → «+1:55»
const ltdHmm = (min) => `+${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
// Відхилення на зупинці — плашкою: запізнення — червона «+0:50», «0:00» і менше — зелене «вчасно»
function ltdDevHtml(d) {
  const m = /^([+\-−])?\s*(\d{1,2}):(\d{2})$/.exec(String(d || '').trim());
  if (!m) return '<span></span>';
  const late = m[1] !== '-' && m[1] !== '−' && (+m[2] * 60 + +m[3]) > 0;
  return late ? `<span class="d">${escapeHTML(String(d).trim())}</span>` : '<span class="d ok">вчасно</span>';
}
// Час у форматі «Застосунок»: прогноз (із затримкою) — жирним, поруч чи під ним закреслений час за розкладом.
// Час лише один (вчасно чи немає розкладу) — тільки він. approx — прогноз рахували ми (розклад + затримка): «≈»
function ltdTimeHtml(sched, fc, approx) {
  const a = approx && fc ? '<span class="uz-sr">орієнтовно </span><span aria-hidden="true">≈</span>' : '';
  if (sched && fc && sched !== fc) return `<b>${a}${escapeHTML(fc)}</b><s><span class="uz-sr"> за розкладом </span>${escapeHTML(sched)}</s>`;
  const one = fc || sched;
  return `<b>${one ? a + escapeHTML(one) : '—'}</b>`;
}
// Розклад по зупинках (спільний для квитків «Потяги» й карток «Електрички»): лінія з точками — пройдені блакитні,
// назва, прогноз і закреслений розклад, праворуч — червона плашка затримки. Вільногірськ — жовтим, після останньої
// пройденої — «🚆 поїзд тут» (для електричок — «електричка тут»)
// days — доби зупинок (ltdStopDays): перед першою зупинкою нової доби — підпис «завтра, 10.12»; маршрут почався не
// сьогодні — такий підпис і над першою зупинкою (зупинки без часу на початку — тієї ж доби, що й перша з часом)
function ltdStopsHtml(stops, here = 'поїзд тут', days) {
  const n = stops.length;
  let last = days ? days.find(d => d != null) : null;
  const top = last != null && last !== 0 ? `<div class="uzs-day top">${ltdDayWord(last, true)}</div>` : '';
  return top + stops.map((x, j) => {
    const vil = /^вільногірськ/i.test(x.name || '');
    const d = days ? days[j] : null;
    let sep = '';
    if (d != null) {
      if (d !== last) sep = `<div class="uzs-day${x.passed ? ' p' : ''}">${ltdDayWord(d, true)}</div>`;
      last = d;
    }
    const row = `<div class="uzs${x.passed ? ' p' : ''}${vil ? ' vil' : ''}${j === 0 ? ' f' : ''}${j === n - 1 ? ' l' : ''}">` +
      `<span class="o" aria-hidden="true"></span><span class="n">${escapeHTML(x.name || '')}</span>` +
      `<span class="t">${ltdTimeHtml(x.sched, x.fc, x.est)}</span>${ltdDevHtml(x.dev)}</div>`;
    return sep + (x.here && j < n - 1 ? row + `<div class="uzs-now"><span aria-hidden="true">${nxI('🚆', 'train')}</span>${here}</div>` : row);
  }).join('');
}

// rt — маршрут із ltdRoute: зупинки УЗ або з розкладу «Потяги» (est)
function ltdTicketHtml(t, i, rt) {
  rt = rt || ltdRoute(t);
  const stops = rt.stops;
  // Статус і де зараз поїзд: між останньою пройденою зупинкою й наступною. Маршрут лише з розкладу — де поїзд, не знаємо
  const hi = stops.findIndex(x => x.here);
  let status = t.cancelled ? 'Рейс скасовано' : String(t.status || '');
  if (!t.cancelled && rt.est !== 'all') {
    if (hi >= 0 && hi < stops.length - 1) status += ` · між ${stops[hi].name} і ${stops[hi + 1].name}`;
    else if (hi >= 0) status += ` · прибув до ${stops[hi].name}`;
    else if (stops.length && !stops.some(x => x.passed)) status += ` · ще не відправився з ${stops[0].name}`;
  }
  // Маршрут відомий, а Вільногірська в ньому немає — поїзд тут не зупиняється. Про це — окрема помітна смуга під
  // шапкою квитка (не в рядку з часом, щоб не загубилось і не сплутали з часом у Вільногірську). Маршруту немає
  // (скасований) — не знаємо, тож і не пишемо
  const v = stops.find(x => LTD_VIL.test(String(x.name || '')));
  const nostop = stops.length > 0 && !v;
  // Головний час: Вільногірськ. Не зупиняється (чи часу у Вільногірську немає) — час у Дніпрі (з Дніпра — на кінцевій).
  // Не сьогодні — поруч «завтра» / «вчора» / дата, щоб ранковий час завтрашнього прибуття не здавався давнім
  const days = ltdStopDays(t, stops);
  let when = '';
  if (!t.cancelled) {
    if (v && (v.fc || v.sched)) when = `<div class="ltk-tm${v.passed ? '' : ' vil'}">${v.passed ? 'Проїхав Вільногірськ' : 'Вільногірськ'} ${ltdDayBadge(days[stops.indexOf(v)])}${ltdTimeHtml(v.sched, v.fc, v.est)}</div>`;
    else {
      const dn = (Array.isArray(t.line) ? t.line : []).find(x => x && /^дніпро/i.test(x.name || '') && (x.fc || x.sched));
      const st = t.dir === 'from' || !dn ? { fc: t.fc, sched: t.sched } : dn;
      const lbl = t.dir === 'from' || !dn ? ltdShort(t.to) : 'Дніпро';
      const di = t.dir === 'from' || !dn ? stops.length - 1 : stops.findIndex(x => LTD_DN.test(String(x.name || '')));
      if (st.fc || st.sched) when = `<div class="ltk-tm">${escapeHTML(lbl)} ${ltdDayBadge(di >= 0 ? days[di] : null)}${ltdTimeHtml(st.sched, st.fc)}</div>`;
    }
  }
  const kind = t.kind && t.kind !== 'long' ? LTD_KIND[t.kind] : '';
  // Дата УЗ — день відправлення з першої станції (не день, коли поїзд буде в нас): так і підписуємо
  const band = [t.date ? 'відпр. ' + t.date : '', kind].filter(Boolean).map(escapeHTML).join(' · ');
  const stamp = t.cancelled ? `<div class="ltk-stamp x"><span>Рейс</span><b>скасовано</b></div>`
    : t.delayMin > 0 ? `<div class="ltk-stamp"><span>Затримка</span><b>${ltdHmm(t.delayMin)}</b></div>` : '';
  // Без маршруту (скасований) причину показуємо одразу — розгорнути нічого
  const why = !stops.length && t.reason ? `<div class="ltk-st">${escapeHTML(t.reason)}</div>` : '';
  const r = ltdRouteHtml(t, stops, i, rt.est);
  return `<article class="ltk ltd-row">` +
    `<div class="ltk-band"><span>Поїзд № ${escapeHTML(t.number || '')}</span><span>${band}</span></div>` +
    (nostop ? `<div class="ltk-nostop"><span class="i" aria-hidden="true">⊘</span>Не зупиняється у Вільногірську</div>` : '') +
    `<div class="ltk-main"><div class="ltk-info">` +
      `<div class="ltk-rt">${escapeHTML(ltdShort(t.from))} → ${escapeHTML(ltdShort(t.to))}</div>` +
      when + `<div class="ltk-st">${escapeHTML(status)}</div>` + why + r.btn +
    `</div>${stamp ? `<div class="ltk-side">${stamp}</div>` : ''}</div>` +
    r.list +
  `</article>`;
}

// Маршрут: розклад по зупинках у форматі «Застосунок» (ltdStopsHtml). Угорі — звідки зупинки (якщо з розкладу
// «Потяги»), причина затримки й надійність прогнозу
function ltdRouteHtml(t, stops, i, est) {
  if (!stops.length) return { btn: '', list: '' };
  const key = ltdKey(t), open = ltdOpenKeys.has(key), id = `ltd-st-${i}`, n = stops.length;
  const src = est === 'all' ? 'Укрзалізниця ще не показала зупинки — це розклад «Потяги».'
    : est === 'vil' ? 'Вільногірськ — з розкладу «Потяги»: в Укрзалізниці його немає.' : '';
  const approx = stops.some(x => x.est && x.fc) ? ' ≈ — орієнтовний час: розклад + поточна затримка.' : '';
  const note = src ? `<div class="ltk-why ltk-est">${src}${approx}</div>` : '';
  const why = t.reason ? `<div class="ltk-why">Причина: ${escapeHTML(t.reason.charAt(0).toLowerCase() + t.reason.slice(1))}</div>` : '';
  const rel = t.reliability && !/висок/i.test(t.reliability) ? `<div class="ltk-why ltk-rel">Прогноз: ${escapeHTML(String(t.reliability).toLowerCase())} надійність</div>` : '';
  return {
    btn: `<button type="button" class="ltd-stops-btn ltk-btn" aria-expanded="${open}" aria-controls="${id}" data-ltd-key="${escapeHTML(key)}">` +
      `<span class="ltk-closed">Маршрут · ${n} ${pluralUk(n, 'зупинка', 'зупинки', 'зупинок')}</span><span class="ltk-opened">Сховати маршрут</span><span class="ltd-caret" aria-hidden="true">⌄</span></button>`,
    list: `<div class="ltk-route" id="${id}"${open ? '' : ' hidden'}>${note}${why}${rel}<div class="uzs-list">${ltdStopsHtml(stops, 'поїзд тут', ltdStopDays(t, stops))}</div></div>`
  };
}

// «06 грудня 17:04» → «17:04»
const ltdHm = (s) => { const m = /(\d{1,2}:\d{2})\s*$/.exec(String(s || '')); return m ? m[1] : ''; };

// Станції нашої лінії в назвах УЗ: «Дніпро-Головний», «Кам'янське-Пас.», «П'ятихатки-Пас.», «П'ятихатки-Стик.»
const LTD_DN = /^дніпро(?:[-\s.]|$)/i;
const LTD_PYAT = /^п['’ʼ`]?ятихатки/i;
const LTD_LINE = /^(?:кам['’ʼ`]?янське|верхньодніпровськ|вільногірськ|п['’ʼ`]?ятихатки)/i;
const LTD_VIL = /^вільногірськ/i;
const ltdStopsOf = (t) => (Array.isArray(t.stops) ? t.stops.filter(Boolean) : []);
// Номер є в розкладі «Потяги» — отже, поїзд зупиняється у Вільногірську
const ltdInSchedule = (t) => ltdNums(t.number).some(n => ltdNumbers.has(n));

// «16:37» ↔ хвилини від півночі; «+3:00» → 180, «-0:05» → -5
const ltdMinOf = (hm) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(hm || '').trim()); return m ? +m[1] * 60 + +m[2] : null; };
const ltdHmOf = (min) => { const v = ((min % 1440) + 1440) % 1440; return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; };
const ltdDevOf = (d) => { const m = /^([+\-−])?\s*(\d{1,2}):(\d{2})$/.exec(String(d || '').trim()); if (!m) return null; const v = +m[2] * 60 + +m[3]; return m[1] === '-' || m[1] === '−' ? -v : v; };
// Назва для порівняння кінцевих: «Дніпро-Головний» = «Дніпро», «П’ятихатки-Пас.» = «П'ятихатки»
const ltdNameKey = (s) => String(s || '').toLowerCase().replace(/[’ʼ`]/g, "'").replace(/-(головний|гол|пас|стик)\.?$/, '').trim();

// Доби: ранковий час завтрашнього прибуття ввечері легко прийняти за давній («старий розклад»), тож біля часу
// пишемо «завтра», а в маршруті — де настає нова доба.
// Сьогодні за Києвом + n діб → «10.12»
function ltdDateOf(n) {
  const d = getKyivNow();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
}
// Дата УЗ «09.12» → скільки діб від сьогодні (0 — сьогодні, -1 — учора); рік — найближчий до сьогодні
function ltdDayDiff(ddmm) {
  const m = /^(\d{1,2})\.(\d{1,2})/.exec(String(ddmm || '').trim());
  if (!m) return null;
  const n = getKyivNow(), today = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
  let best = null;
  [n.getFullYear() - 1, n.getFullYear(), n.getFullYear() + 1].forEach(y => {
    const v = Math.round((Date.UTC(y, +m[2] - 1, +m[1]) - today) / 86400000);
    if (best == null || Math.abs(v) < Math.abs(best)) best = v;
  });
  return best;
}
// 1 → «завтра», -1 → «вчора», 0 → «сьогодні», інше — дата; full — ще й з датою: «завтра, 10.12»
const ltdDayWord = (d, full) => {
  const w = d === 0 ? 'сьогодні' : d === 1 ? 'завтра' : d === -1 ? 'вчора' : '', dt = ltdDateOf(d);
  return full ? (w ? `${w}, ${dt}` : dt) : (w || dt);
};
// Доба кожної зупинки відносно сьогодні (0 — сьогодні, 1 — завтра, -1 — вчора; null — невідомо). Беремо час, який
// показуємо: прогноз (а якщо прогнозу немає в жодної зупинки — розклад). Зупинками він іде вперед, і менший за
// попередній — це вже наступна доба. Зупинки без прогнозу (полустанки, де поїзд не відмічається) пропускаємо: їхній
// розклад раніший за прогноз і збив би лік. Опора — остання пройдена зупинка: її час уже минув, тож це сьогодні
// (помітно пізніший за «зараз» — учора). Жодної пройденої — перша зупинка в день відправлення (дата УЗ); прогноз
// раніший за її розклад — затримка перенесла відправлення за північ
function ltdStopDays(t, stops) {
  const useFc = stops.some(x => x.fc);
  const mins = stops.map(x => ltdMinOf(useFc ? x.fc : x.sched));
  const rel = [];
  let d = 0, prev = null, hi = -1;
  mins.forEach((m, j) => { if (m != null) { if (prev != null && m < prev) d++; prev = m; } rel[j] = m != null ? d : null; });
  stops.forEach((x, j) => { if (x.passed && rel[j] != null) hi = j; });
  let base = null;
  if (hi >= 0) {
    const n = getKyivNow();
    base = (mins[hi] - (n.getHours() * 60 + n.getMinutes()) > 30 ? -1 : 0) - rel[hi];
  } else {
    const dep = ltdDayDiff(t.date), j0 = rel.findIndex(r => r != null);
    if (dep != null && j0 >= 0) {
      const s0 = ltdMinOf(stops[j0].sched);
      base = dep + (useFc && s0 != null && mins[j0] < s0 ? 1 : 0) - rel[j0];
    }
  }
  return rel.map(r => (r == null || base == null ? null : base + r));
}
// Позначка доби біля часу у квитку: сьогодні — нічого, інакше «завтра» / «вчора» / дата
const ltdDayBadge = (d) => (d == null || d === 0 ? '' : `<span class="ltk-day">${ltdDayWord(d)}</span> `);

// Поїзд УЗ → запис розкладу «Потяги» з тим самим номером і в той самий бік. УЗ пише пару номерів («041/042»)
// для обох напрямків, тож звіряємо порядок Дніпра й Вільногірська та кінцеві; запис, що діє сьогодні, — краще
function ltdSchedFor(t) {
  const nums = ltdNums(t.number), today = getKyivDateISO();
  const way = t.dir === 'to' || t.dir === 'from' ? t.dir : '';
  let best = null, top = -1;
  ltdSched.forEach(e => {
    if (!e.nums.some(n => nums.includes(n))) return;
    const names = e.stops.map(s => s.name);
    const vil = names.findIndex(n => LTD_VIL.test(n)), dn = names.findIndex(n => LTD_DN.test(n));
    if (vil < 0) return;
    const eWay = dn < 0 ? '' : dn < vil ? 'from' : 'to';
    if (way && eWay && way !== eWay) return; // інший напрямок
    let score = (ltdNameKey(names[0]) === ltdNameKey(t.from) ? 2 : 0) + (ltdNameKey(names[names.length - 1]) === ltdNameKey(t.to) ? 2 : 0);
    if (!way && score < 2) return; // транзитний: без збігу кінцевих не вгадуємо
    if ((!e.from || today >= e.from) && (!e.until || today <= e.until)) score += 1;
    if (score > top) { best = e; top = score; }
  });
  return best;
}
// Зупинка з розкладу «Потяги»: орієнтовний прогноз = розклад + затримка. Затримки не знаємо — лише розклад
function ltdEstStop(name, sched, delay) {
  const o = { name, sched, est: true }, s = ltdMinOf(sched);
  if (s != null && delay != null && isFinite(delay)) {
    const d = Math.max(0, delay);
    o.fc = ltdHmOf(s + d);
    o.dev = d > 0 ? ltdHmm(d) : '0:00';
  }
  return o;
}
// Маршрут поїзда для вікна: { stops, est }. Зупинки Укрзалізниці. Якщо їх ще немає (поїзд «Готується»), а поїзд є
// в розкладі «Потяги», — усі зупинки з розкладу з поточною затримкою (est: 'all'). Якщо в зупинках УЗ немає
// Вільногірська, а за розкладом «Потяги» поїзд тут зупиняється, — додаємо його на своє місце (est: 'vil'):
// між П'ятихатками й Верхньодніпровськом / Кам'янським; затримка — як на сусідній зупинці
function ltdRoute(t) {
  const uz = ltdStopsOf(t), plain = { stops: uz, est: '' };
  if (t.cancelled) return plain;
  const sc = ltdSchedFor(t);
  if (!sc) return plain;
  if (!uz.length) return { stops: sc.stops.map(s => ltdEstStop(s.name, s.time, t.delayMin)), est: 'all' };
  const name = (x) => String(x.name || '');
  const vs = sc.stops.find(s => LTD_VIL.test(s.name)), dn = uz.findIndex(x => LTD_DN.test(name(x)));
  if (uz.some(x => LTD_VIL.test(name(x))) || !vs || dn < 0) return plain;
  let at = -1;
  for (const re of [LTD_PYAT, /^верхньодніпровськ/i, /^кам['’ʼ`]?янське/i]) {
    const k = uz.findIndex(x => re.test(name(x)));
    if (k < 0) continue;
    // Від П'ятихаток Вільногірськ — з боку Дніпра, від Верхньодніпровська й Кам'янського — з протилежного
    at = (k > dn) === (re === LTD_PYAT) ? k : k + 1;
    break;
  }
  if (at < 0) return plain;
  const prev = uz[at - 1], next = uz[at];
  let d = prev ? ltdDevOf(prev.dev) : null;
  if (d == null && next) d = ltdDevOf(next.dev);
  if (d == null) d = t.delayMin;
  const v = ltdEstStop(vs.name, vs.time, d);
  if (next ? next.passed : prev && prev.passed) v.passed = true;
  return { stops: uz.slice(0, at).concat([v], uz.slice(at)), est: 'vil' };
}
// Зупиняється у Вільногірську: така зупинка є в маршруті (УЗ чи доданому з розкладу «Потяги»).
// Маршруту немає (скасований) — звіряємо номер із розкладом «Потяги»
function ltdStopsAtVil(t, stops) {
  const s = stops || ltdRoute(t).stops;
  return s.length ? s.some(x => LTD_VIL.test(String(x.name || ''))) : !!t.vil || ltdInSchedule(t);
}
// Чи поїзд ще показувати. Куди він їде щодо Дніпра — за порядком зупинок (так само й транзитні через Дніпро):
// до Дніпра — доки не прибуде в Дніпро; з Дніпра — доки не мине П'ятихатки-Пас. чи П'ятихатки-Стик.
// (у П'ятихатках не зупиняється — доки не мине першу зупинку після нашої лінії). Без маршруту — показуємо
function ltdOnWay(t, stops) {
  stops = stops || ltdStopsOf(t);
  const name = (x) => String(x.name || '');
  const dn = stops.findIndex(x => LTD_DN.test(name(x)));
  const line = stops.map((x, j) => (LTD_LINE.test(name(x)) ? j : -1)).filter(j => j >= 0);
  if (dn < 0 || !line.length) return true;
  if (line[0] < dn) return !stops[dn].passed;
  const after = stops.slice(dn + 1).filter(x => LTD_PYAT.test(name(x)));
  if (after.length) return !after.some(x => x.passed);
  const last = line[line.length - 1];
  return !(stops[last + 1] || stops[last]).passed;
}

function renderLtDelays() {
  if (TP_NEW) return tpRender();
  const host = document.getElementById('lt-delays');
  if (!host) return;
  const d = ltdData;
  const hide = () => { host.hidden = true; host.innerHTML = ''; host.className = 'lt-delays'; invalidateRender('render_ltdelays'); };
  // Вимкнено на сервері — вікна немає
  if (d && d.off) { hide(); return; }
  const lost = ltdFails >= 2 && (!ltdOkAt || Date.now() - ltdOkAt > 60 * 1000);
  // Свіжість — окремо для дальніх і регіональних (ltdPageOk): поїздів несвіжої сторінки не показуємо, доки сервер
  // її не оновить. Несвіжі дальні (майже всі наші поїзди) — замість списку «оновлюємо дані…», а не «затримок немає»
  const okKind = { long: ltdPageOk('long'), regional: ltdPageOk('regional') };
  if (!d || !d.ok || !okKind.long) {
    if (!d && !ltdFails) { hide(); return; } // перша відповідь ще в дорозі
    const pg = (d && d.pages) || {};
    const down = !!(d && d.ok) && !!(pg.long && pg.long.error);
    const txt = !d || lost ? 'немає зв\'язку із сервером — спробуємо ще' : !d.ok ? 'отримуємо дані Укрзалізниці…'
      : down ? 'Укрзалізниця не відповідає — спробуємо ще' : 'оновлюємо дані Укрзалізниці…';
    if (!dataChanged('render_ltdelays', { wait: txt })) return;
    host.className = 'lt-delays';
    host.innerHTML = `<div class="ltd-wait">${nxI('🎫', 'time')} <span>Затримки поїздів: ${txt}</span></div>`;
    host.hidden = false;
    return;
  }
  // Електрички — у розділі «Електрички» (банер затримок), тут лише дальні й регіональні — і лише зі свіжої сторінки УЗ
  // (зник поїзд зі сторінки УЗ — зникає й тут). Скасовані дальні без маршруту — лише якщо номер є в розкладі «Потяги».
  // Маршрут — від УЗ або з розкладу «Потяги» (ltdRoute). Хто вже не їде повз нас (ltdOnWay), прибираємо. Спершу —
  // поїзди із зупинкою у Вільногірську, нижче — решта (усередині групи — як із сервера)
  const all = (Array.isArray(d.trains) ? d.trains : [])
    .filter(t => t && t.kind !== 'suburban' && okKind[t.kind] && (t.pathKnown !== false || ltdInSchedule(t)))
    .map(t => Object.assign({ t }, ltdRoute(t)))
    .filter(v => ltdOnWay(v.t, v.stops));
  const ours = all.filter(v => ltdStopsAtVil(v.t, v.stops)), rest = all.filter(v => !ltdStopsAtVil(v.t, v.stops));
  const trains = ours.concat(rest);
  const pages = d.pages || {}, fresh = ['long', 'regional'].filter(k => okKind[k]);
  const uzHm = fresh.map(k => ltdHm(pages[k] && pages[k].updated)).filter(Boolean).sort().pop() || '';
  const checkedAt = Math.max(0, ...fresh.map(k => +(pages[k] && pages[k].at) || Date.parse(pages[k] && pages[k].at) || 0));
  // Регіональні несвіжі — їхніх поїздів немає в списку; кажемо, що вони з'являться, щойно сервер оновить сторінку
  const part = okKind.regional ? '' : 'Регіональні';
  const foot = `Дані Укрзалізниці${uzHm ? ` · оновлено о ${uzHm}` : ''}${checkedAt ? ` · перевірено о ${alarmKyiv(checkedAt).hms}` : ''}`;
  if (!dataChanged('render_ltdelays', { trains, ours: ours.length, foot, part })) return;
  const head = `<div class="ltk-head"><span class="ltk-title">${nxI('🎫', 'time')} Затримки поїздів</span>${trains.length ? `<span class="ltk-cnt">${trains.length}</span>` : ''}</div>` +
    `<div class="ltk-sub">До Дніпра — до прибуття, з Дніпра — до П'ятихаток</div>`;
  const staleNote = part ? `<div class="ltk-note">${nxI('⚠️', 'alert')} ${part} поїзди: оновлюємо дані Укрзалізниці — покажемо, щойно надійдуть</div>` : '';
  // Підпис групи: назва, тонка лінія, кількість. Немає затримок у поїздів, що зупиняються в нас, — так і пишемо
  const grp = (cls, label, n) => `<div class="ltk-grp${cls}" role="heading" aria-level="3"><span>${label}</span><span class="ltk-grp-n">${n}</span></div>`;
  const body = !trains.length
    ? `<div class="ltk ltk-ok"><div class="ltk-ok-txt"><b>Затримок немає</b><span>Поїзди йдуть за розкладом</span></div><div class="ltk-stamp ok"><span>Усі</span><b>вчасно</b></div></div>`
    : grp('', 'Із зупинкою у Вільногірську', ours.length) +
      (ours.length ? ours.map((v, i) => ltdTicketHtml(v.t, i, v)).join('') : `<div class="ltk-none">Затримок немає — їдуть за розкладом</div>`) +
      (rest.length ? grp(' oth', 'Інші поїзди', rest.length) + rest.map((v, i) => ltdTicketHtml(v.t, ours.length + i, v)).join('') : '');
  host.className = 'lt-delays ltk-panel';
  host.innerHTML = head + staleNote + body + `<div class="ltk-foot">${escapeHTML(foot)}</div>`;
  host.hidden = false;
}

// Розгорнути / згорнути зупинки — у вікні «Потяги» й у банері «Електрички»
function ltdToggle(e) {
  const b = e.target.closest('.ltd-stops-btn');
  if (!b) return;
  const open = b.getAttribute('aria-expanded') !== 'true';
  b.setAttribute('aria-expanded', String(open));
  const list = document.getElementById(b.getAttribute('aria-controls'));
  if (list) list.hidden = !open;
  if (open) ltdOpenKeys.add(b.dataset.ltdKey); else ltdOpenKeys.delete(b.dataset.ltdKey);
}
function initLtDelays() {
  // У новому вигляді «Потяги» натискання по всьому розділу слухає tpTap
  (TP_NEW ? [] : ['lt-delays']).concat('trains-delays-banner').forEach(id => { const h = document.getElementById(id); if (h) h.addEventListener('click', ltdToggle); });
  setInterval(loadLtDelays, LTD_EVERY);
  // Повернулись на вкладку (чи браузер відновив сторінку з пам'яті): давні дані УЗ одразу прибираємо з екрана —
  // поїзда, якого вже немає на сторінці УЗ, не має бути видно й на мить, — і тут же питаємо свіжі
  const back = () => { if (ltdIsOpen()) renderLtDelays(); renderDelaysBanner(); loadLtDelays(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) back(); });
  window.addEventListener('pageshow', (e) => { if (e.persisted) back(); });
}

async function loadBusesData(){ 
  if (TP_NEW) return tpLoad('buses');
  try {
    const d = await fetchCachedJson("https://vilnohirskbuses-production.up.railway.app/api/buses", 'buses_api', 30);
    if(d&&d.buses) {
      let h = `<div class="table-head"><div>Тип</div><div>Маршрут</div><div>Статус</div></div>`;
      const rows = []; // маршрути парами (nxPairs)
      d.buses.forEach((b,i) => {
        if(!b) return; const id = "bus-" + i; let ch = '';
        if(b.directions) b.directions.forEach((dir, dIdx) => {
          let rh = dir.rows.map((row, rIdx) => {
            if (Array.isArray(row)) {
              return `<div class="schedule-row"><div class="schedule-left"><span class="station-name-text">${escapeHTML(row[0])}</span></div><div class="time-normal">${escapeHTML(row[1])}</div></div>`;
            }
            const label = row.label || ''; const time = row.time || '';
            const hasStops = Array.isArray(row.stops) && row.stops.length > 0;
            if (!hasStops) {
              return `<div class="schedule-row"><div class="schedule-left"><span class="station-name-text">${escapeHTML(label)}</span></div><div class="time-normal">${escapeHTML(time)}</div></div>`;
            }
            const stopsId = `bus-stops-${i}-${dIdx}-${rIdx}`;
            const stopsHtml = row.stops.map(s => `<div class="bus-stop-row"><span class="bus-stop-name">${NX ? nxSoft(escapeHTML(s[0])) : escapeHTML(s[0])}</span><span class="bus-stop-time">${escapeHTML(s[1])}</span></div>`).join('');
            return `<div class="schedule-row bus-row-clickable" onclick="event.stopPropagation(); document.getElementById('${stopsId}').classList.toggle('open'); this.classList.toggle('expanded');"><div class="schedule-left"><span class="station-name-text">${escapeHTML(label)} <span class="bus-stops-chevron">${nxI('▾', 'down')}</span></span></div><div class="time-normal">${escapeHTML(time)}</div></div><div class="bus-stops-list" id="${stopsId}">${stopsHtml}</div>`;
          }).join('');
          ch += `<div class="schedule-column"><div style="text-align:center; color:var(--highlight-color); font-size:11px; margin-bottom:10px; font-weight:800; text-transform:uppercase;">${escapeHTML(dir.title)}</div>${NX ? `<div class="nx-rows">${rh}</div>` : rh}</div>`;
        });
        let extraInfo = '';
        if (b.note) extraInfo += `<div class="details-divider"></div><div class="details-note">${noteLinesHtml(b.note)}</div>`;
        if (b.info) extraInfo += `<div class="details-divider"></div><div class="details-note" style="color: #74b9ff; background: rgba(116, 185, 255, 0.1); border-color: rgba(116, 185, 255, 0.15);">${noteLinesHtml(b.info)}</div>`;
        const row = `<div class="train" onclick="toggleTransportDetails('${id}', this)"><div class="train-num-box" style="background:transparent; font-size:20px;">${nxI('🚌', 'bus')}</div><div class="route-text">${NX ? nxRouteHtml(escapeHTML(b.route)) : escapeHTML(b.route)}</div><div class="time-val future" style="font-size:11px;">Розклад ${nxI('▾', 'down')}</div></div><div class="details" id="${id}"><div class="bus-grid">${ch}</div>${extraInfo}</div>`;
        if (NX) rows.push({ h: row }); else h += row;
      });
      // Перемальовуємо лише коли розклад справді змінився, інакше автооновлення
      // щоразу згортало б відкриті деталі маршруту
      if (dataChanged('render_buses', d.buses)) document.getElementById("buses-list").innerHTML = NX ? h + nxPairs(rows) : h;
    }
  }catch(e){ logSectionError('автобуси', e); invalidateRender('render_buses'); document.getElementById("buses-list").innerHTML='<div class="empty-msg">Помилка завантаження</div>'; } 
}

// =========================================================================
// === «ПОПУТНИКИ» ПІСЛЯ РЕВІЗІЇ 28.12.2026 — поки що лише в беті (BB_NEW) ===
// Замість двох вкладок — один список за днями: найближча поїздка вгорі, сьогоднішні минулі — тьмяні, у самому кінці; водіїв і пасажирів
// розділяє вибір «Усі / Водії / Пасажири». У водія й пасажира — своя форма (bbForm). Назви міст показуємо однаково, хоч би як їх
// написали («М. ВІЛЬНОГІРСЬК», «Вольногорск»): поїздку з такою назвою сайт раніше не показував. Подана поїздка з'являється в списку
// одразу, а хто ввійшов у кабінет, тут же може її й видалити. Завантаження — спільне з «Транспортом» (tpLoad).
// Відкрити для всіх: BB_NEW → NX і прибрати старе — гілку в loadBlaBlaCarData, switchBlaBlaList, submitBlaBlaForm, updateBlaBlaToggleCounts,
// fillRideTimes, syncRideTimeTo, rideTimeOptions, nxRide й nxRidesHtml (rozdily.js), розмітку #blablacar і форми в index.html, стилі .blabla-…
// =========================================================================
const BB_HOME = 'Вільногірськ', BB_QUICK = [BB_HOME, 'Кам’янське', 'Дніпро', 'П’ятихатки', 'Верхівцеве']; // швидкі кнопки — звідки й куди їздять найчастіше
// Місто → родовий відмінок («з Дніпра»); ті, що є в електричок, автобусів і поїздів, — звідти
const BB_GEN = Object.assign({ 'Кременчук': 'Кременчука', 'Полтава': 'Полтави', 'Кропивницький': 'Кропивницького', 'Черкаси': 'Черкас', 'Олександрія': 'Олександрії', 'Павлоград': 'Павлограда',
  'Нікополь': 'Нікополя', 'Миколаїв': 'Миколаєва', 'Вінниця': 'Вінниці', 'Синельникове': 'Синельникового', 'Божедарівка': 'Божедарівки' }, TB_TO, TRAIN_TO_GEN);
Object.keys(TP_CITY).forEach(c => { BB_GEN[c] = TP_CITY[c][0]; });
// Як ще пишуть ті самі міста: російською, по-старому, латинкою
const BB_ALSO = { 'Дніпро': 'днепр днепра днепро днипро днепропетровск дніпропетровськ dnipro dnepr', 'Кам’янське': 'каменское каменского каменское каменськое каменське камянское камянск камянськ каменск днепродзержинск дніпродзержинськ kamianske kamyanske',
  'Кривий Ріг': 'кривой-рог кривого-рога кривий-рог кривой-ріг kryvyi-rih krivoy-rog', 'Київ': 'киев киева киів kyiv kiev', 'П’ятихатки': 'пятихаток пятихатка пятихатку пятихаткі', 'Верхньодніпровськ': 'верхнеднепровск верхнеднепровска верхнедніпровськ',
  'Жовті Води': 'желтые-воды желтых-вод', 'Верхівцеве': 'верховцево верховцеве верховцевого верховцевое верхівцево верхивцеве верхивцево', 'Запоріжжя': 'запорожье запорожья', 'Харків': 'харьков харькова', 'Львів': 'львов', 'Одеса': 'одесса одессы', 'Кременчук': 'кременчуг кременчуга',
  'Кропивницький': 'кропивницкий кировоград кіровоград', 'Черкаси': 'черкассы черкасс', 'Олександрія': 'александрия александрии', 'Нікополь': 'никополь никополя', 'Миколаїв': 'николаев николаева', 'Вінниця': 'винница винницы',
  'Синельникове': 'синельниково', 'Лихівка': 'лиховка лиховки' };
// Малі літери, а латинські двійники («Bільногірськ» з англійською B) — кирилицею; довжина рядка та сама
const BB_TWIN = { a: 'а', b: 'в', c: 'с', e: 'е', h: 'н', i: 'і', k: 'к', m: 'м', o: 'о', p: 'р', t: 'т', x: 'х', y: 'у' };
const bbLow = (s) => { const t = String(s == null ? '' : s).toLowerCase(); return /[а-яёіїєґ]/.test(t) ? t.replace(/[a-z]/g, c => BB_TWIN[c] || c) : t; };
const bbKey = (s) => bbLow(s).replace(/^\s*5[\s-]*(?=хат)/, 'пяти').replace(/[^a-zа-яёіїєґ]/g, '').replace(/[ьъ]/g, '').replace(/ё|є/g, 'е').replace(/ї/g, 'і').replace(/ы/g, 'и').replace(/ґ/g, 'г');
const BB_CITY = {};
Object.keys(BB_GEN).forEach(c => { [c, BB_GEN[c]].concat((BB_ALSO[c] || '').split(' ')).forEach(w => { if (w) BB_CITY[bbKey(w)] = c; }); });
// Саме слово «Вільногірськ» — з будь-якими помилками: «Вольногорск», «Вілногірськ», «Vilnogirsk»
const BB_VIL = /(?:в[іиїыое]л[ьъ’'ʼ]?[\s-]?н[оае]?[гґ][а-яёіїєґ’'ʼ]*|v[iyou]l['’ʼ]?n[oa]?[hg][a-z]*)/;
const bbHome = (s) => isVilnohirsk(s) || BB_VIL.test(bbLow(s));

// Назва міста для людей: «М. ВІЛЬНОГІРСЬК» → «Вільногірськ», «кривий ріг» → «Кривий Ріг», «Днепр» → «Дніпро».
// Незнайому лишаємо, як написали, — хіба що великі літери ставимо на місце
function bbCity(v) {
  let s = ogClean(v).replace(/\s+/g, ' ').replace(/['ʼ`´]/g, '’');
  if (/[А-ЯЁІЇЄҐ]{4}/.test(s) && s === s.toUpperCase()) s = s.toLowerCase();
  return s.split(/(\s*[,;/+()→]\s*|\s+[-–—]\s+)/).map((part, i) => {
    if (i % 2) return part;
    const p = part.replace(/^(?:[мг]\.\s*|[мг]\s+|(?:місто|мисто|город)\s+)/i, '').replace(/^(?:із|зі|з|до|від|из|от)\s+/i, ''), low = bbLow(p), vil = BB_VIL.exec(low);
    if (BB_CITY[bbKey(p)]) return BB_CITY[bbKey(p)];
    if (vil) return p.slice(0, vil.index) + BB_HOME + p.slice(vil.index + vil[0].length);
    return i || !/^[а-яёіїєґ]/.test(p) || p.split(' ').length > 3 ? p : p.replace(/(^|[\s-])(?!над|під|біля|через|вул)([а-яёіїєґ])(?=[а-яёіїєґ’]{2})/g, (m, a, c) => a + c.toUpperCase());
  }).join('').trim();
}
const bbFrom = (c) => { const g = BB_GEN[c]; return g ? (/^(?:Льв|Зв|Ст)/.test(g) ? 'зі ' : /^[ЗС]/.test(g) ? 'із ' : 'з ') + g : ''; };

// ---- Дані ----
let bbList = null;                              // остання вдала відповідь сервера
let bbAdded = [];                               // подані щойно звідси: видно одразу, ще до нового списку
const bbGone = new Set(), bbOwn = new Set();    // щойно видалені звідси; подані звідси з входом у кабінет
const bbDots = new Set(), bbSeen = new Set();   // з точкою «Нове»; ті, чию точку вже бачили
let bbKind = 'all', bbAsk = '', bbHot = '';     // кого показуємо; яку поїздку питаємо «Видалити?»; щойно подана
TP_SRC.rides = { url: BLABLA_API + '/api/rides', key: 'blabla_api', ttl: 2, name: 'попутники', list: 'bb-list', again: 'bbAgain', good: (d) => Array.isArray(d) || (!!d && Array.isArray(d.rides)), set: bbSet, draw: bbRender };
function bbAgain() { tpAgain('rides'); }
function bbSet(d) {
  const now = kyivWallNow();
  bbList = (Array.isArray(d) ? d : d.rides).filter(x => x && !rideExpired(x, now));
  markNewItems(bbList, 'blablacar');
  checkNotification('blablacar', bbList);
  bbAdded = bbAdded.filter(a => !bbList.some(x => String(x._id) === String(a._id)));
  bbList.forEach(x => { const id = String(x._id); if (x.isNewItem && !bbSeen.has(id)) bbDots.add(id); });
}
// Поїздки за днями й часом, минулі — наприкінці: { x, id, kind, day, at — початок, past — час уже минув }. Учорашня, що ще триває («23:30 – 00:30»), — у «Сьогодні»
function bbRides() {
  const now = kyivWallNow(), today = getKyivDateISO();
  return bbAdded.concat(bbList || []).filter(x => !bbGone.has(String(x._id)) && !rideExpired(x, now) && (bbHome(x.from) || bbHome(x.to))).map(x => {
    const d = parseScheduleDate(x.date), t = (String(x.time || '').match(/\d{1,2}:\d{2}/g) || []).map(ltdMinOf), a = t.length ? t[0] : null, z = t.length ? t[t.length - 1] : null;
    const base = d ? Date.UTC(+d.iso.slice(0, 4), d.iso.slice(5, 7) - 1, +d.iso.slice(8)) : 0, end = base + (z + (z < a ? 1440 : 0)) * 60000;
    return { x, id: String(x._id), kind: x.type === 'passenger' ? 'passenger' : 'driver', day: !d ? '9' : d.iso < today ? today : d.iso, at: base + (a == null ? 1439 : a) * 60000, past: !!d && a != null && now > end };
  }).sort((p, q) => p.past - q.past || (p.day < q.day ? -1 : p.day > q.day ? 1 : p.at - q.at));
}
const bbMine = (id) => !!cabUser && (bbOwn.has(id) || cabAds.rides.some(x => String(x._id) === id));
const bbWeek = (iso) => UA_WEEKDAYS_FULL[new Date(iso + 'T00:00:00Z').getUTCDay()];
// Через скільки днів: 0 — сьогодні, 1 — завтра
const bbAway = (iso) => Math.round((new Date(iso + 'T00:00:00Z') - new Date(getKyivDateISO() + 'T00:00:00Z')) / 864e5);

// ---- Розділ і плитка на головній ----
function bbRender() {
  if (!bbList && !bbAdded.length) return; // ще вантажиться або не завантажилось: на екрані — відповідне повідомлення
  const rows = bbRides(), n = (k) => rows.filter(r => r.kind === k && !r.past).length;
  updateBlaBlaTabBadge(n('driver'), n('passenger'));
  try { bbTile(rows); } catch (e) { logSectionError('плитка «Попутники»', e); }
  try { bbSection(rows, n); } catch (e) { logSectionError('попутники', e); }
}
// Плитка: найближча поїздка — «завтра 07:00» і «→ Кривий Ріг»
function bbTile(rows) {
  const el = document.querySelector('#tile-home [data-tab="blablacar"] .th-d'), r = rows.find(z => !z.past && z.day !== '9');
  if (!el) return;
  if (!el.dataset.t) el.dataset.t = el.innerHTML;
  let html = el.dataset.t;
  if (r) {
    const from = bbCity(r.x.from), to = bbCity(r.x.to), way = bbHome(from) ? '→ ' + to : bbFrom(from) || from + ' →';
    html = `<span class="bb-w">${html}</span><span class="bb-go"><span>${['сьогодні', 'завтра', 'післязавтра'][bbAway(r.day)] || trDate(r.day)} <b>${escapeHTML((String(r.x.time).match(/\d{1,2}:\d{2}/) || [''])[0])}</b></span> <span>${escapeHTML(way)}</span></span>`;
  }
  if (el.dataset.v !== html) { el.dataset.v = html; el.innerHTML = html; el.closest('.th-tile').classList.toggle('bb-near', !!r); }
}
function bbSection(rows, n) {
  const seg = document.getElementById('bb-seg'), list = document.getElementById('bb-list');
  if (!seg || !list) return;
  tpPatch(seg, bbSegs(n));
  const parts = [], show = rows.filter(r => bbKind === 'all' || r.kind === bbKind);
  let day = '';
  if (!show.some(r => !r.past)) parts.push(['no', nxEmpty(bbKind === 'passenger' ? 'user' : 'car', bbKind === 'all' ? 'Поїздок поки немає' : bbKind === 'driver' ? 'Пропозицій немає' : 'Запитів немає')]);
  show.forEach(r => {
    const d = r.past ? 'past' : r.day;
    if (d !== day) { day = d; parts.push(['d' + d, bbDay(r)]); }
    parts.push([r.id, bbCard(r)]);
    if (bbDots.has(r.id) && bbIsOpen()) bbSeen.add(r.id);
  });
  let box = list.querySelector('.bb-g');
  if (!box) { list.className = ''; list.innerHTML = '<div class="nb-list nb-two bb-g"></div>'; box = list.firstElementChild; }
  tpPatch(box, parts);
}
const bbSegs = (n) => [['all', 'Усі'], ['driver', 'Водії'], ['passenger', 'Пасажири']].map(k =>
  [k[0], `<button type="button" data-tp="seg" data-k="${k[0]}" aria-pressed="${bbKind === k[0]}">${k[1]}${n ? ` <b>${k[0] === 'all' ? n('driver') + n('passenger') : n(k[0])}</b>` : ''}</button>`]);
function bbDay(r) {
  if (r.past) return '<h3 class="bb-day"><b>Раніше сьогодні</b></h3>';
  if (r.day === '9') return `<h3 class="bb-day"><b>${escapeHTML(rideDateText(r.x.date) || 'Дату не вказано')}</b></h3>`;
  const n = bbAway(r.day), wd = bbWeek(r.day), date = trDate(r.day), near = ['Сьогодні', 'Завтра', 'Післязавтра'][n];
  return `<h3 class="bb-day"><b>${near || wd.charAt(0).toUpperCase() + wd.slice(1)}</b> ${near ? wd + ', ' : ''}${date}</h3>`;
}
function bbCard(r) {
  const x = r.x, drv = r.kind === 'driver', id = escapeHTML(r.id), n = ogClean(x.seats), say = ogClean(x.comment);
  const own = !bbMine(r.id) ? '' : bbAsk === r.id
    ? `<div class="bb-ask"><b>Видалити поїздку?</b><span>Її більше не буде видно в «Попутниках».</span><button type="button" class="bb-yes" data-tp="yes" data-k="${id}" data-id="${id}">Так, видалити</button><button type="button" data-tp="no" data-k="${id}">Скасувати</button></div>`
    : `<button type="button" class="bb-del" data-tp="del" data-k="${id}">${ogIcon('bin')}Видалити</button>`;
  return `<article class="nb nb-ride bb-c${r.past ? ' bb-past' : ''}${bbHot === r.id ? ' bb-hot' : ''}" data-id="${id}" style="--rgb:${NX_RGB.blablacar}">
    <div class="bb-top"><span class="bb-k${drv ? '' : ' bb-p'}">${ogIcon(drv ? 'car' : 'user')}${drv ? 'Водій' : 'Пасажир'}</span>${drv ? `<span class="og-price${x.price > 0 ? '' : ' bb-deal'}">${x.price > 0 ? ogMoney(x.price + ' грн') : 'Договірна'}</span>` : ''}</div>
    <h3><span>${nxSoft(escapeHTML(bbCity(x.from)))}</span> <span><i>→</i> ${nxSoft(escapeHTML(bbCity(x.to)))}${bbDots.has(r.id) ? NEW_BADGE_HTML : ''}</span></h3>
    <div class="nb-when"><span>${ogIcon('time')}${escapeHTML(ogClean(x.time).replace(/\s*[-–—]\s*/g, ' – '))}</span>${r.past ? '<em>час минув</em>' : ''}</div>
    <div class="nb-who"><span>${ogIcon('user')}${escapeHTML(ogClean(x.name))}</span>${n ? `<span>${drv ? 'Місць' : 'Потрібно місць'}: <b>${escapeHTML(n)}</b></span>` : ''}</div>
    ${say ? `<p class="nb-say">${nl2br(say)}</p>` : ''}
    <div class="nb-calls">${ogCallsHtml(x.phone)}</div>${own}
  </article>`;
}
// Розділ відкрили: список — свіжий, а точки «Нове», які людина вже бачила минулого разу, гаснуть
function bbEnter() {
  bbAsk = bbHot = '';
  bbSeen.forEach(id => bbDots.delete(id));
  bbRender();
  tpLoad('rides');
}
const bbIsOpen = () => { const s = document.getElementById('blablacar'); return !!s && s.classList.contains('active') && document.documentElement.classList.contains('section-open'); };
function bbTap(e) {
  const b = e.target.closest && e.target.closest('[data-tp]');
  if (!b) return;
  const act = b.dataset.tp, k = b.dataset.k;
  if (act === 'yes') { cabAdsAction('ride-del-yes', b); return; } // питання, сервер і повідомлення — ті самі, що в «Моїх оголошеннях»
  if (act === 'seg') { if (bbKind === k) return; bbKind = k; bbAsk = ''; if (k !== 'all') siteStat(`blablacar_${k}s`, 'blablacar_sub'); }
  else bbAsk = act === 'del' ? k : '';
  if (bbList || bbAdded.length) bbRender(); else tpPatch(document.getElementById('bb-seg'), bbSegs());
}

// ---- Форма: своя для водія й для пасажира ----
// kind → [значок, заголовок, час, місця, скільки місць обрано спершу]
const BB_FORM = { driver: ['car', 'Пропоную поїздку', 'Час виїзду', 'Вільних місць', '2'], passenger: ['user', 'Шукаю поїздку', 'О котрій зручно', 'Скільки вас', '1'] };
const bbEl = (id) => document.getElementById(id);
function bbNew(kind) {
  const f = BB_FORM[kind], h = bbEl('form-modal-title');
  h.innerHTML = ogIcon(f[0]) + '<span></span>'; h.lastChild.textContent = f[1];
  bbEl('input-type').value = kind;
  bbEl('label-time').textContent = f[2]; bbEl('label-seats').textContent = f[3];
  bbEl('group-price').hidden = kind !== 'driver';
  openModalForm('custom-blabla-form', 'blabla-modal');
}
function bbFormInit(form) {
  // Анти-спам, «Опублікувати» й примітку про чат беремо з попередньої форми
  const rest = ['.captcha-group', '#form-submit-btn', '.form-note'].map(s => form.querySelector(s));
  const pick = (name, list) => list.map(v => `<label><input type="radio" name="${name}" value="${v[0]}" required><span>${v[1]}</span></label>`).join('');
  const word = 'required maxlength="30" pattern=".*\\S.*" autocomplete="off"';
  form.innerHTML = `<input type="hidden" id="input-type" value="driver"><input type="hidden" id="input-date">
    <div class="form-group"><div class="bb-ab">
      <div><label class="form-label" for="input-from">Звідки</label><input type="text" class="form-input" id="input-from" placeholder="Місто" ${word}></div>
      <button type="button" class="bb-sw" data-bb="swap" aria-label="Поміняти місцями «Звідки» й «Куди»"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8.5h15M15 4.5l4 4-4 4M20 15.5H5M9 11.5l-4 4 4 4"/></svg></button>
      <div><label class="form-label" for="input-to">Куди</label><input type="text" class="form-input" id="input-to" placeholder="Місто" ${word}></div></div>
      <div class="bb-ch" role="group" aria-label="Швидкий вибір міста">${BB_QUICK.map(c => `<button type="button" data-bb="${c}">${c}</button>`).join('')}</div>
      <p class="bb-bad" id="bb-bad" role="alert" hidden></p></div>
    <div class="form-group" role="radiogroup" aria-labelledby="bb-when"><span class="form-label" id="bb-when">Коли</span>
      <div class="bb-s bb-s3">${pick('bbday', [['0', 'Сьогодні'], ['1', 'Завтра'], ['x', 'Інша дата']])}</div>
      <div class="bb-2 bb-other" id="bb-other" hidden><select class="form-input" id="input-day" required aria-label="Число"></select><select class="form-input" id="input-month" required aria-label="Місяць"></select></div>
      <span class="ride-date-hint" id="input-date-hint" aria-live="polite"></span></div>
    <div class="form-group"><label class="form-label" id="label-time" for="input-time-from"></label>
      <div class="bb-2"><select class="form-input" id="input-time-from" required></select><select class="form-input" id="input-time-to" aria-label="До котрої (не обов’язково)"></select></div></div>
    <div class="form-group" role="radiogroup" aria-labelledby="label-seats"><span class="form-label" id="label-seats"></span><div class="bb-s bb-s4">${pick('bbseats', [1, 2, 3, 4].map(n => [n, n]))}</div></div>
    <div class="form-group" id="group-price"><label class="form-label" for="input-price">Ціна (грн)</label><input type="tel" class="form-input" id="input-price" placeholder="Договірна" maxlength="6" inputmode="numeric" autocomplete="off"></div>
    <div class="bb-2 bb-me"><div class="form-group"><label class="form-label" for="input-name">Ім'я</label><input type="text" class="form-input" id="input-name" required maxlength="30" pattern=".*\\S.*" autocomplete="given-name"></div>
      <div class="form-group"><label class="form-label" for="input-phone">Телефон</label><input type="tel" class="form-input" id="input-phone" pattern="^\\+380[0-9]{9}$" value="+380" placeholder="+380971234567" required autocomplete="tel" oninput="formatUAPhone(this)"></div></div>
    <div class="form-group"><label class="form-label" for="input-comment">Коментар</label><textarea class="form-input" id="input-comment" rows="2" maxlength="1000"></textarea></div>`;
  rest.forEach(el => { if (el) form.appendChild(el); });
  form.addEventListener('input', bbFormSync);
  form.addEventListener('change', bbFormSync);
  form.addEventListener('reset', () => { delete form.dataset.seats; bbEl('bb-bad').hidden = true; });
  // Захист від збільшення подвійним дотиком (index.html) глушить дотики, частіші за 0,35 с, — а «Вільногірськ», «Дніпро», «Завтра» натискають швидко
  form.addEventListener('touchend', (e) => { if (e.target.closest('.bb-ch,.bb-s,.bb-sw')) e.stopPropagation(); });
  // Де курсор — у «Звідки» чи «Куди» (дотик до самої кнопки міста не рахується): туди й стане обране місто
  form.addEventListener('focusin', (e) => { if (e.target.tagName !== 'BUTTON') form.dataset.aim = e.target.id; });
  form.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bb]'), from = bbEl('input-from'), to = bbEl('input-to');
    if (!b) return;
    if (b.dataset.bb === 'swap') { const v = from.value; from.value = to.value; to.value = v; }
    else bbPut(b.dataset.bb, from, to, form.dataset.aim);
    delete form.dataset.aim;
    form.dataset.draft = '1';
    bbFormSync({ type: 'change' });
  });
  bbEl('input-to').addEventListener('invalid', () => { bbWay(true); });
}
// Кнопка міста. Воно вже обране — повторний дотик його прибирає. Інакше стає туди, де його почали писати, або в порожнє поле
// (спершу — де був курсор, далі «Звідки», «Куди»), а коли заповнені обидва — замість того, що не Вільногірськ
function bbPut(city, from, to, aim) {
  const two = [from, to], same = two.find(f => bbCity(f.value) === city);
  if (same) { same.value = ''; return; }
  const begun = (f) => { const k = bbKey(f.value); return !!k && Object.keys(BB_CITY).some(w => BB_CITY[w] === city && w.startsWith(k)); };
  const free = two.filter(f => !f.value.trim());
  (two.find(begun) || free.find(f => f.id === aim) || free[0] || (bbHome(to.value) && !bbHome(from.value) ? from : to)).value = city;
}
// Форму відкрили: порожню — з початковими значеннями, а недописану — такою, якою її лишили
function bbFormReady() {
  const form = bbEl('custom-blabla-form');
  delete form.dataset.aim;
  if (!form.dataset.draft || !bbEl('input-day').options.length) fillRideDate();
  if (!form.dataset.seats) form.querySelector(`[name="bbseats"][value="${BB_FORM[bbEl('input-type').value][4]}"]`).checked = true;
  bbFormSync();
}
function bbFormSync(e) {
  const form = bbEl('custom-blabla-form'), t = e && e.target, id = t ? t.id : '', done = !!e && e.type === 'change', today = getKyivDateISO();
  if (done && (id === 'input-from' || id === 'input-to')) t.value = bbCity(t.value);
  if (id === 'input-price' && /\D/.test(t.value)) t.value = t.value.replace(/\D/g, '');
  if (t && t.name === 'bbseats') form.dataset.seats = '1';
  // Дату рахуємо в мить вибору. Поки форма стояла відкрита, настав новий день — «Завтра» вже інше, тож просимо обрати ще раз
  let day = form.querySelector('[name="bbday"]:checked');
  if (form.dataset.day !== today) { form.dataset.day = today; if (day && day.value !== 'x') { day.checked = false; day = null; } }
  const other = !!day && day.value === 'x', hint = bbEl('input-date-hint');
  bbEl('bb-other').hidden = !other;
  ['input-day', 'input-month'].forEach(k => { bbEl(k).disabled = !other; });
  if (other) syncRideDate();
  else {
    const iso = day ? getKyivDateISO(+day.value) : '', wd = iso && bbWeek(iso);
    bbEl('input-date').value = iso;
    hint.textContent = iso ? `${wd.charAt(0).toUpperCase() + wd.slice(1)}, ${trDate(iso)}` : ''; hint.classList.remove('bad');
  }
  bbTimes();
  bbWay(done);
}
// Час кожні 30 хвилин; сьогодні — лише той, що ще не минув, а «до» — лише пізніший за «з»
function bbTimes() {
  const now = getKyivNow(), from = bbEl('input-time-from'), min = bbEl('input-date').value === getKyivDateISO() ? Math.floor((now.getHours() * 60 + now.getMinutes()) / 30) * 30 : 0;
  const fill = (sel, word, start) => {
    let html = `<option value="">${word} …</option>`;
    for (let m = start; m < 1440; m += 30) html += `<option value="${ltdHmOf(m)}">${word} ${ltdHmOf(m)}</option>`;
    if (sel.dataset.v === html) return;
    const keep = sel.value;
    sel.dataset.v = html; sel.innerHTML = html;
    if (keep && html.includes(`"${keep}"`)) sel.value = keep;
  };
  fill(from, 'з', min);
  fill(bbEl('input-time-to'), 'до', from.value ? ltdMinOf(from.value) + 30 : min + 30);
}
// Маршрут: одне з міст — Вільногірськ. show — людина дописала поле чи надсилає форму (поки друкує, не заважаємо)
function bbWay(show) {
  const from = bbCity(bbEl('input-from').value), to = bbCity(bbEl('input-to').value), a = bbHome(from), b = bbHome(to), bad = bbEl('bb-bad');
  const why = !from || !to ? '' : !a && !b ? 'Тут лише поїздки з Вільногірська або до нього' : (a && b) || from === to ? 'Звідки й куди — те саме місто' : '';
  bbEl('input-to').setCustomValidity(why);
  if (!why || show) { bad.textContent = why; bad.hidden = !why; }
  document.querySelectorAll('.bb-ch button').forEach(c => { c.setAttribute('aria-pressed', c.dataset.bb === from || c.dataset.bb === to); });
}
async function bbSend(event) {
  event.preventDefault();
  const form = bbEl('custom-blabla-form'), btn = bbEl('form-submit-btn'), v = (id) => ogClean(bbEl(id).value);
  bbFormSync(); // поки форма стояла відкрита, обраний час чи день міг минути
  if (!form.checkValidity()) { form.reportValidity(); return; }
  if (btn.disabled || cabBlockedSubmit() || !validateCaptcha('custom-blabla-form')) return;
  const kind = v('input-type'), ride = { type: kind, name: v('input-name'), from: bbCity(v('input-from')), to: bbCity(v('input-to')), date: v('input-date'), time: [v('input-time-from'), v('input-time-to')].filter(Boolean).join(' - '),
    seats: Number(form.querySelector('[name="bbseats"]:checked').value), price: kind === 'driver' ? Number(v('input-price')) || 0 : 0, phone: v('input-phone'), comment: v('input-comment') };
  const label = btn.textContent;
  btn.textContent = 'Відправка...'; btn.disabled = true; btn.style.opacity = '0.7';
  let saved = null, bad = '';
  const token = await cabAdsToken(); // є вхід у кабінет — сервер запам'ятає, чия поїздка, і її можна буде видалити самому
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const r = await fetchWithTimeout(TP_SRC.rides.url, { method: 'POST', headers: headers, body: JSON.stringify(ride) }, 30000), d = await r.json().catch(() => null);
    if (r.ok) saved = d || {}; else bad = (d && d.error) || 'Помилка сервера при збереженні';
  } catch (e) {
    // Зв'язок обірвався, і невідомо, чи поїздка дійшла. Не надсилаємо вдруге (у чаті був би дубль), а дивимось у список
    saved = await bbFind(ride);
    if (!saved) bad = 'Немає зв’язку. Перевірте інтернет і спробуйте ще раз — усе написане лишилось у формі';
  }
  btn.textContent = label; btn.disabled = false; btn.style.opacity = '1';
  if (!saved) { showToast('❌ ' + bad, 'error'); return; }
  showToast('✅ Ваше оголошення успішно додано!', 'success');
  if (saved._id) {
    bbHot = String(saved._id); bbAdded.unshift(saved); bbSeen.add(bbHot);
    if (token) bbOwn.add(bbHot);
  }
  if (bbKind !== kind) bbKind = 'all';
  closeModalForm(null, 'blabla-modal'); form.reset();
  bbRender();
  const card = bbIsOpen() && document.querySelector('#bb-list .bb-hot');
  if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
  delete memoryDataCache.blabla_api; tpLoad('rides');
  if (token) cabAdsChanged(); // «Мої оголошення»
}
async function bbFind(ride) {
  try {
    const r = await fetchWithTimeout(TP_SRC.rides.url + '?_nocache=' + Date.now(), { cache: 'no-store' }, 8000), d = await r.json();
    return (Array.isArray(d) ? d : d.rides).find(x => ['type', 'date', 'time', 'phone', 'from', 'to'].every(k => String(x[k]) === String(ride[k]))) || null;
  } catch (e) { return null; }
}

if (BB_NEW) {
  const sec = document.getElementById('blablacar'), form = document.getElementById('custom-blabla-form'), acts = sec && sec.querySelector('.blabla-actions');
  if (acts && form) {
    [].slice.call(sec.children).forEach(c => { if (c !== acts) c.remove(); });
    [].slice.call(acts.children).forEach((b, i) => { b.onclick = () => bbNew(i ? 'passenger' : 'driver'); });
    acts.insertAdjacentHTML('afterend', `<div class="bb-seg" id="bb-seg" role="group" aria-label="Кого показати"></div><div id="bb-list" class="empty-msg">Завантаження...</div>`
      + `<div class="nb nb-tip bb-foot"><b>Поїздка вже не потрібна?</b> Видаліть її самі: «Мій кабінет» → «Мої оголошення».<br>Подані без входу — напишіть нам у Telegram ${NX_TG}.</div>`
      + `<div class="nb-note">Більше поїздок — у чаті <a href="https://t.me/blablacarvln" target="_blank" rel="noopener">@blablacarvln</a></div>`);
    tpPatch(document.getElementById('bb-seg'), bbSegs());
    sec.addEventListener('click', bbTap);
    bbFormInit(form);
  }
  // Час іде: «час минув», найближча поїздка на плитці. Поки розділ відкритий, список оновлюється раз на 2 хвилини
  const tick = () => { if (document.hidden) return; bbRender(); if (bbIsOpen()) tpLoad('rides'); };
  setInterval(tick, 30 * 1000);
  document.addEventListener('visibilitychange', () => { tick(); if (!document.hidden) tpLoad('rides'); });

  // Усі форми: Esc закриває, набране лишається (openModalForm не скидає форму з data-draft), доки її не надішлють
  document.querySelectorAll('.custom-modal-overlay .close-modal-btn').forEach(b => { b.setAttribute('aria-label', 'Закрити'); });
  const draft = (e) => { const f = e.target && e.target.form; if (f && f.closest('.custom-modal-overlay')) f.dataset.draft = '1'; };
  document.addEventListener('input', draft);
  document.addEventListener('change', draft);
  document.addEventListener('reset', (e) => { delete e.target.dataset.draft; });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !fmOn || alarmTorch || document.querySelector('.image-modal.active')) return;
    e.stopPropagation();
    const drop = document.querySelector(`#${fmOn[1]} details[open]`); // розгорнутий список у «Шукаю роботу» — спершу він
    if (drop) drop.open = false; else closeModalForm(null, fmOn[1]);
  }, true);
}

function switchBlaBlaList(type, auto) { // auto — перемкнув сам сайт, а не людина
  document.querySelectorAll('.blabla-tab-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('blabla-drivers-list').style.display = 'none'; document.getElementById('blabla-passengers-list').style.display = 'none';
  if (type === 'drivers') { document.getElementById('btn-show-drivers').classList.add('active'); document.getElementById('blabla-drivers-list').style.display = 'block'; } 
  else { document.getElementById('btn-show-passengers').classList.add('active'); document.getElementById('blabla-passengers-list').style.display = 'block'; }
  if (!auto) siteStat('blablacar_' + type, 'blablacar_sub');
}

async function submitBlaBlaForm(event) {
  if (BB_NEW) return bbSend(event);
  event.preventDefault(); if (cabBlockedSubmit() || !validateCaptcha('custom-blabla-form')) return;
  const submitBtn = document.getElementById('form-submit-btn'); const originalBtnText = submitBtn.innerText; submitBtn.innerText = 'Відправка...'; submitBtn.disabled = true; submitBtn.style.opacity = '0.7';
  const formData = { type: document.getElementById('input-type').value, name: document.getElementById('input-name').value, from: document.getElementById('input-from').value, to: document.getElementById('input-to').value, date: document.getElementById('input-date').value, time: document.getElementById('input-time-to').value ? `${document.getElementById('input-time-from').value} - ${document.getElementById('input-time-to').value}` : document.getElementById('input-time-from').value, seats: parseInt(document.getElementById('input-seats').value, 10), price: document.getElementById('input-price').value ? parseInt(document.getElementById('input-price').value, 10) : 0, phone: document.getElementById('input-phone').value, comment: document.getElementById('input-comment').value };
  try {
    // Поїздку, яка вже минула (проміжок закінчився понад годину тому), сервер однаково не прийме — кажемо одразу
    if (rideExpired(formData)) throw new Error('час цієї поїздки вже минув. Перевірте дату й час.');
    const headers = { 'Content-Type': 'application/json' };
    // Є вхід у кабінет (бета) — додаємо токен: сервер запам'ятає, чия поїздка, і вона з'явиться в «Моїх оголошеннях»
    const idToken = await cabAdsToken(); if (idToken) headers.Authorization = 'Bearer ' + idToken;
    const response = await fetch(BLABLA_API + '/api/rides', { method: 'POST', headers: headers, body: JSON.stringify(formData) });
    if (!response.ok) { let why = ''; try { why = (await response.json()).error || ''; } catch (e) {} throw new Error(why || 'Помилка сервера при збереженні'); }
    showToast('✅ Ваше оголошення успішно додано!', 'success');
    closeModalForm(null, 'blabla-modal'); switchBlaBlaList(formData.type === 'driver' ? 'drivers' : 'passengers', true); loadBlaBlaCarData(); 
    if (idToken) cabAdsChanged(); // подали з кабінету — оновити «Мої оголошення»
  } catch (error) { showToast('❌ Помилка при відправці: ' + error.message, 'error'); } finally { submitBtn.innerText = originalBtnText; submitBtn.disabled = false; submitBtn.style.opacity = '1'; }
}

// Компактні монохромні SVG-іконки типів для бейджів вкладок (успадковують колір тексту)
const TAB_ICONS = {
  car: '<path d="M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5S7.33 16 6.5 16zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z"/>',
  person: '<path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>',
  key: '<path d="M12.65 10C11.83 7.67 9.61 6 7 6c-3.31 0-6 2.69-6 6s2.69 6 6 6c2.61 0 4.83-1.67 5.65-4H17v4h4v-4h2v-4H12.65zM7 14c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z"/>',
  sell: '<path d="M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58s1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41s-.23-1.06-.59-1.42zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z"/>',
  star: '<path d="M12 2l2.6 6.6L22 9.2l-5.5 4.4L18.2 21 12 16.9 5.8 21l1.7-7.4L2 9.2l7.4-.6z"/>',
  wrench: '<path d="M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z"/>',
  search: '<path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>',
  warn: '<path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/>',
  home: '<path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>',
  box: '<path d="M20 2H4c-1 0-2 .9-2 2v3.01c0 .72.43 1.34 1 1.69V20c0 1.1 1.1 2 2 2h14c.9 0 2-.9 2-2V8.7c.57-.35 1-.97 1-1.69V4c0-1.1-1-2-2-2zm-5 12H9v-2h6v2zm5-7H4V4h16v3z"/>',
  event: '<path d="M20 12c0-1.1.9-2 2-2V6c0-1.1-.9-2-2-2H4c-1.1 0-2 .9-2 2v4c1.1 0 2 .9 2 2s-.9 2-2 2v4c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2v-4c-1.1 0-2-.9-2-2zm-4.42 4.8L12 14.5l-3.58 2.3 1.08-4.12-3.29-2.69 4.24-.25L12 5.8l1.54 3.95 4.24.25-3.29 2.69 1.09 4.11z"/>',
  volunteer: '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>',
  train: '<path d="M12 2c-4.42 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h12v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4zM7.5 17c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm3.5-7H6V6h5v4zm2 0V6h5v4h-5zm3.5 7c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/>',
  briefcase: '<path d="M20 6h-4V4c0-1.11-.89-2-2-2h-4c-1.11 0-2 .89-2 2v2H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-6 0h-4V4h4v2z"/>',
  clock: '<path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"/>',
  bolt: '<path d="M11 21h-1l1-7H7.5c-.58 0-.57-.32-.38-.66.19-.34.05-.08.07-.12C8.48 10.94 10.42 7.54 13 3h1l-1 7h3.5c.49 0 .56.33.47.51l-.07.15C12.96 17.55 11 21 11 21z"/>',
  tag: '<path d="M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58s1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41s-.23-1.06-.59-1.42zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z"/>'
};
function tabIco(name) {
  return TAB_ICONS[name] ? `<svg class="tab-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${TAB_ICONS[name]}</svg>` : '';
}
// Сегментований бейдж: одна половинка з іконкою-типом і лічильником
function tabSeg(icon, count) {
  return `<span class="tab-seg">${tabIco(icon)}<b>${count}</b></span>`;
}
// Дві половинки з вертикальним розділювачем; якщо активний лише один тип — показуємо одну
function buildTwoTypeBadge(a, b) {
  if (a.count > 0 && b.count > 0) return tabSeg(a.icon, a.count) + '<span class="tab-seg-div"></span>' + tabSeg(b.icon, b.count);
  if (a.count > 0) return tabSeg(a.icon, a.count);
  if (b.count > 0) return tabSeg(b.icon, b.count);
  return '';
}

// Бейдж на вкладці. Якщо вміст той самий — не чіпаємо DOM: інакше кожне
// автооновлення видаляло й створювало елемент заново, і анімація пульсу
// щоразу починалась спочатку (у бейджа затримок це вже було полагоджено).
function setTabBadge(tab, cls, html, title) {
  if (!tab) return;
  tab.style.position = 'relative';
  const old = tab.querySelector('.' + cls);
  const wanted = html || '';
  if (old && old.dataset.v === wanted) { if (title) old.title = title; return; }
  if (old) old.remove();
  if (!wanted) return;
  const badge = document.createElement('span');
  badge.className = cls;
  badge.dataset.v = wanted;
  badge.innerHTML = wanted;
  if (title) badge.title = title;
  tab.appendChild(badge);
}

function updateBlaBlaTabBadge(driversCount, passengersCount) {
  const tab = document.querySelector('.tab-btn[onclick*="\'blablacar\'"]');
  const total = driversCount + passengersCount;
  const html = total === 0 ? '' : '<span class="bb-dot"></span>' + buildTwoTypeBadge({icon:'car', count:driversCount}, {icon:'person', count:passengersCount});
  setTabBadge(tab, 'blabla-live-badge', html, `Активних поїздок: ${total} (водії: ${driversCount}, пасажири: ${passengersCount})`);
}

function updateCommunalTabBadge(total) {
  setTabBadge(document.querySelector('.tab-alert.communal'), 'communal-live-badge',
    total ? tabSeg('bolt', total) : '', `Активних комунальних повідомлень: ${total}`);
}

function updatePromosTabBadge(total) {
  setTabBadge(document.querySelector('.tab-alert.promos'), 'promos-live-badge',
    total ? tabSeg('tag', total) : '', `Активних акцій: ${total}`);
}

function updateEventsTabBadge(total) {
  if (typeof total === 'number') {
    try { localStorage.setItem('events_active_count', String(total)); } catch(e) {}
  }
  setTabBadge(document.querySelector('.tab-alert.events'), 'events-live-badge',
    total ? tabSeg('event', total) : '', `Активних афіш: ${total}`);
}

function updateTrainsTabBadge(total) {
  setTabBadge(document.querySelector('.tab-btn[onclick*="\'trains\'"]'), 'trains-live-badge',
    total ? '<span class="tr-dot"></span>' + tabSeg('train', total) : '',
    `Електричок зі змінами в розкладі: ${total}`);
}

function updateJobsTabBadge(total) {
  setTabBadge(document.querySelector('.tab-btn[onclick*="\'jobs-tab\'"]'), 'jobs-live-badge',
    total ? '<span class="jb-dot"></span>' + tabSeg('briefcase', total) : '',
    `Активних вакансій: ${total}`);
}

function updateEstateTabBadge(rentCount, saleCount, total) {
  let inner = '';
  if (total) {
    inner = '<span class="ef-dot"></span>';
    inner += ((rentCount > 0 || saleCount > 0) && rentCount + saleCount === total)
      ? buildTwoTypeBadge({icon:'key', count:rentCount}, {icon:'sell', count:saleCount})
      : tabSeg('home', total);
  }
  setTabBadge(document.querySelector('.tab-btn[onclick*="\'estate-tab\'"]'), 'estate-live-badge', inner,
    `Активних оголошень: ${total} (оренда: ${rentCount}, продаж: ${saleCount})`);
}

function updateFleaTabBadge(newCount, usedCount, total) {
  let inner = '';
  if (total) {
    inner = '<span class="ef-dot"></span>';
    inner += ((newCount > 0 || usedCount > 0) && newCount + usedCount === total)
      ? buildTwoTypeBadge({icon:'star', count:newCount}, {icon:'wrench', count:usedCount})
      : tabSeg('box', total);
  }
  setTabBadge(document.querySelector('.tab-btn[onclick*="\'flea-market-tab\'"]'), 'flea-live-badge', inner,
    `Активних оголошень: ${total} (нові: ${newCount}, вживані: ${usedCount})`);
}

function updateLostTabBadge(foundCount, lostCount) {
  const total = foundCount + lostCount;
  const html = total === 0 ? '' : '<span class="lf-dot"></span>' + buildTwoTypeBadge({icon:'search', count:foundCount}, {icon:'warn', count:lostCount});
  setTabBadge(document.querySelector('.tab-btn[onclick*="\'lost-found-tab\'"]'), 'lost-live-badge', html,
    `Активних оголошень: ${total} (знайдено: ${foundCount}, втрачено: ${lostCount})`);
}

function updateBlaBlaToggleCounts(driversCount, passengersCount) {
  const btnD = document.getElementById('btn-show-drivers');
  const btnP = document.getElementById('btn-show-passengers');
  const dCls = driversCount === 0 ? 'blabla-count zero' : 'blabla-count';
  const pCls = passengersCount === 0 ? 'blabla-count zero' : 'blabla-count';
  if (btnD) btnD.innerHTML = `${nxI('🚘', 'car')} Пропозиції водіїв <span class="${dCls}">${driversCount}</span>`;
  if (btnP) btnP.innerHTML = `${nxI('🙋‍♂️', 'user')} Запити пасажирів <span class="${pCls}">${passengersCount}</span>`;
}

async function loadBlaBlaCarData() {
  if (BB_NEW) return tpLoad('rides');
  try {
    const raw = await fetchCachedJson(BLABLA_API + '/api/rides', 'blabla_api', 2);
    // Минулі поїздки не показуємо, навіть якщо список узято з кешу або сервер ще не встиг їх прибрати
    // (проміжок «з … до …» — до години після його кінця, один час — до кінця доби; див. rideEndsAtKyiv)
    const nowWall = kyivWallNow();
    const d = (Array.isArray(raw) ? raw : (raw && Array.isArray(raw.rides) ? raw.rides : []))
      .filter(x => x && !rideExpired(x, nowWall));
    markNewItems(d, 'blablacar');
    checkNotification('blablacar', d);

    const dr = d.filter(x => x && x.type === 'driver' && (isVilnohirsk(x.from) || isVilnohirsk(x.to))).reverse();
    const ps = d.filter(x => x && x.type === 'passenger' && (isVilnohirsk(x.from) || isVilnohirsk(x.to))).reverse();
    updateBlaBlaTabBadge(dr.length, ps.length);
    updateBlaBlaToggleCounts(dr.length, ps.length);

    if (!dataChanged('render_blabla', d)) return; // дані ті самі — списки не чіпаємо
    if (NX) {
      document.getElementById('blabla-drivers-list').innerHTML = nxRidesHtml(dr, true);
      document.getElementById('blabla-passengers-list').innerHTML = nxRidesHtml(ps, false);
      return;
    }
    let htmlD = dr.length ? dr.map(x => `<div class="blabla-card"><div class="blabla-route">📍 ${escapeHTML(x.from)} - ${escapeHTML(x.to)}</div><div class="blabla-date">🗓 ${escapeHTML(rideDateText(x.date))} | 🕒 ${escapeHTML(x.time)}</div><div style="font-size:12px; margin-bottom:5px;">👤 <b>${escapeHTML(x.name)}</b>${x.isNewItem ? NEW_BADGE_HTML : ''}</div><div class="blabla-info-row"><span>💺 Місць: <b>${escapeHTML(x.seats)}</b></span><span>💵 <b>${x.price > 0 ? escapeHTML(x.price) + ' грн' : 'Договірна'}</b></span></div>${x.comment ? `<div class="card-desc">💬 ${escapeHTML(x.comment)}</div>` : ''}<div style="text-align:right; margin-top:5px;">${phoneLinkHtml(x.phone, 'blabla-phone', '📞 ')}</div></div>`).join('') : '<div class="empty-msg">Пропозицій немає</div>';
    let htmlP = ps.length ? ps.map(x => `<div class="blabla-card"><div class="blabla-route">📍 ${escapeHTML(x.from)} - ${escapeHTML(x.to)}</div><div class="blabla-date">🗓 ${escapeHTML(rideDateText(x.date))} | 🕒 ${escapeHTML(x.time)}</div><div style="font-size:12px; margin-bottom:5px;">👤 <b>${escapeHTML(x.name)}</b>${x.isNewItem ? NEW_BADGE_HTML : ''}</div><div class="blabla-info-row"><span>🧍 Потрібно місць: <b>${escapeHTML(x.seats)}</b></span></div>${x.comment ? `<div class="card-desc">💬 ${escapeHTML(x.comment)}</div>` : ''}<div style="text-align:right; margin-top:5px;">${phoneLinkHtml(x.phone, 'blabla-phone', '📞 ')}</div></div>`).join('') : '<div class="empty-msg">Запитів немає</div>';
    
    document.getElementById('blabla-drivers-list').innerHTML = htmlD;
    document.getElementById('blabla-passengers-list').innerHTML = htmlP;
  } catch(e) {
    logSectionError('попутники', e); invalidateRender('render_blabla');
    // Раніше тут не було жодного повідомлення — розділ просто лишався порожнім
    const errHtml = '<div class="empty-msg" style="color:#ff6b6b;">Помилка завантаження попутників</div>';
    const dl = document.getElementById('blabla-drivers-list'); if (dl) dl.innerHTML = errHtml;
    const pl = document.getElementById('blabla-passengers-list'); if (pl) pl.innerHTML = errHtml;
    updateBlaBlaTabBadge(0, 0); updateBlaBlaToggleCounts(0, 0);
  }
}

async function loadTickerData() {
  try {
    const data = await fetchCachedJson('https://vilnohirsk-ticker-api-production.up.railway.app/api/ticker', 'ticker_api', 2);
    const container = document.getElementById('ticker-container');
    const content = document.getElementById('ticker-content');
    
    if (data && data.messages && data.messages.length > 0) {
      content.innerHTML = data.messages.map(m => `<span class="ticker-item">${escapeHTML(m)}</span>`).join('<span class="ticker-divider">🟢</span>');
      container.style.display = 'block';
    } else {
      container.style.display = 'none';
    }
  } catch(e) {
    logSectionError('рядок новин', e);
    const tc = document.getElementById('ticker-container');
    if (tc) tc.style.display = 'none';
  }
}

// Дві подачі одного й того ж шаблону картки. Розшук лишається червоним,
// як був, полон робимо синім: людина не зникла, місцеперебування відоме.
const PHOENIX_VIEWS = {
  missing: {
    groupTitle: 'Зниклі безвісти',
    groupSub: '',
    ribbon: 'Зник безвісти',
    ribbonBg: 'linear-gradient(90deg, rgba(220, 38, 38, 0.9), rgba(153, 27, 27, 0.9))',
    tileTint: 'rgba(255, 77, 77, 0.05)',
    tileBorder: 'rgba(255, 77, 77, 0.3)',
    infoBg: 'rgba(255, 77, 77, 0.1)',
    infoBorder: 'rgba(255,77,77,0.2)',
    accent: '#ff4d4d',
    dateLabel: 'Зник:'
  },
  captive: {
    groupTitle: 'У полоні',
    groupSub: 'їх знайшли, чекаємо на повернення додому',
    ribbon: 'У полоні',
    ribbonBg: 'linear-gradient(90deg, rgba(37, 99, 235, 0.9), rgba(23, 55, 128, 0.9))',
    tileTint: 'rgba(96, 165, 250, 0.06)',
    tileBorder: 'rgba(96, 165, 250, 0.35)',
    infoBg: 'rgba(96, 165, 250, 0.1)',
    infoBorder: 'rgba(96,165,250,0.25)',
    accent: '#60a5fa',
    dateLabel: 'У полоні з:'
  }
};

// Усе живе в одній вкладці ФЕНІКС. Полонені йдуть окремою групою попереду:
// їх небагато, а новина про те, що людину знайшли, не має губитись серед
// карток розшуку. Заголовки груп показуємо лише коли є обидві — інакше
// розділ виглядає рівно так, як виглядав до появи полону.
// Пошук по розділу ФЕНІКС. Людей уже кілька десятків, гортати весь список,
// щоб знайти одне прізвище, довго.
let allPhoenixItems = [];   // повний список, щоб фільтрувати без перезавантаження
let phoenixQuery = '';
let phoenixSearchTimer = null;

// Пошук має прощати дрібниці: різні апострофи, і/ї/й/и, е/є, г/ґ, латинську i.
// Прізвище часто набирають на слух і легко влучають не в ту літеру.
function foldForSearch(value) {
  return String(value == null ? '' : value)
    .toLowerCase()
    .replace(/[\u02bc'\u2019`\u00b4]/g, '')
    .replace(/[іїийы]/g, 'и')
    .replace(/i/g, 'и')
    .replace(/[еєэё]/g, 'е')
    .replace(/ґ/g, 'г')
    .replace(/\s+/g, ' ')
    .trim();
}

// Основний пошук — саме за прізвищем: воно стоїть першим у полі name, тож
// звіряємо ПОЧАТОК рядка. Інакше запит «Іванов» витягував би ще й усіх
// Івановичів по батькові. Позивний перевіряємо так само з початку.
// Заразом працює уточнення на кшталт «абаза є» — прізвище плюс початок імені.
function phoenixStartsWith(item, folded) {
  if (!item) return false;
  const name = foldForSearch(item.name);
  if (name.indexOf(folded) === 0) return true;
  const callsign = foldForSearch(item.callsign);
  return !!callsign && callsign.indexOf(folded) === 0;
}

// Запасний, ширший пошук: збіг будь-де в імені чи позивному. Вмикається лише
// коли за прізвищем не знайшлось нічого — щоб людина не впиралась у порожній
// екран, якщо пам'ятає лише ім'я або по батькові.
function phoenixMatches(item, folded) {
  if (!folded) return true;
  if (!item) return false;
  const hay = foldForSearch(item.name) + ' ' + foldForSearch(item.callsign);
  return hay.indexOf(folded) !== -1;
}

function filterPhoenix() {
  const input = document.getElementById('phoenix-search');
  if (!input) return;
  clearTimeout(phoenixSearchTimer);
  phoenixSearchTimer = setTimeout(() => {
    phoenixQuery = input.value;
    const clearBtn = document.getElementById('phoenix-search-clear');
    if (clearBtn) clearBtn.style.display = input.value ? 'flex' : 'none';
    renderPhoenixList(allPhoenixItems);
  }, 150);
}

function clearPhoenixSearch() {
  const input = document.getElementById('phoenix-search');
  if (input) { input.value = ''; input.focus(); }
  phoenixQuery = '';
  const clearBtn = document.getElementById('phoenix-search-clear');
  if (clearBtn) clearBtn.style.display = 'none';
  renderPhoenixList(allPhoenixItems);
}

function renderPhoenixList(items) {
  const cont = document.getElementById('phoenix-list-content');
  if (!cont) return;
  const box = document.getElementById('phoenix-search-box');
  // Поле пошуку показуємо лише коли є що шукати
  if (box) box.style.display = (items && items.length) ? 'flex' : 'none';
  if (!items || !items.length) { cont.innerHTML = NX ? nxEmpty('search', 'Актуальної інформації немає') : '<div class="empty-msg">Актуальної інформації немає</div>'; return; }

  const folded = foldForSearch(phoenixQuery);
  let found = items, wide = false;
  if (folded) {
    found = items.filter(it => phoenixStartsWith(it, folded));
    if (!found.length) { found = items.filter(it => phoenixMatches(it, folded)); wide = found.length > 0; }
  }
  if (!found.length) {
    cont.innerHTML = `<div class="phoenix-nores">`
      + `<div class="phoenix-nores-ico">${nxI('🔎', 'search')}</div>`
      + `<div class="phoenix-nores-title">Нікого не знайдено</div>`
      + `<div class="phoenix-nores-sub">За запитом «${escapeHTML(String(phoenixQuery).trim())}» збігів немає. Спробуйте ввести лише початок прізвища.</div>`
      + `<button type="button" class="phoenix-nores-btn" onclick="clearPhoenixSearch()">Показати всіх</button>`
      + `</div>`;
    return;
  }

  const captives = found.filter(isPhoenixCaptive);
  const missing = found.filter(item => !isPhoenixCaptive(item));
  const withHeads = captives.length > 0 && missing.length > 0;
  // Під час пошуку показуємо, скільки знайшли, щоб не рахувати картки очима
  const counter = folded
    ? `<div class="phoenix-found">Знайдено: <b>${found.length}</b> з ${items.length}${wide ? ' <span class="phoenix-found-note">(за прізвищем збігів немає — шукали в імені)</span>' : ''}</div>`
    : '';
  cont.innerHTML = counter
                 + phoenixGroupHtml(captives, PHOENIX_VIEWS.captive, captives.length > 0)
                 + phoenixGroupHtml(missing, PHOENIX_VIEWS.missing, withHeads);
}

function phoenixGroupHtml(items, view, withHead) {
  if (!items || !items.length) return '';
  if (NX) return nxPhoenixGroup(items, view, withHead);
  let html = '';
  if (withHead) {
    const sub = view.groupSub
      ? `<div style="font-size: 9px; font-weight: 700; text-transform: none; letter-spacing: 0; color: rgba(255,255,255,0.85); margin-top: 3px;">${escapeHTML(view.groupSub)}</div>`
      : '';
    html += `<div style="text-align: center; margin: 4px 0 10px; padding: 7px 12px; border-radius: 12px; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #fff; background: ${view.ribbonBg}; box-shadow: 0 4px 12px rgba(0,0,0,0.35); text-shadow: 0 1px 2px rgba(0,0,0,0.8);">${escapeHTML(view.groupTitle)} · ${items.length}${sub}</div>`;
  }
  html += '<div class="shops-tile-grid">';
  items.forEach((item, i) => {
    if(!item) return;
    
    let thumbUrl = item.photos && item.photos.length > 0 ? getDriveImageUrl(item.photos[0]) : '';
    
    let photoClickAttr = '';
    if (item.photos && item.photos.length > 0) {
      photoClickAttr = `onclick="openImageModal(JSON.parse(decodeURIComponent('${packForAttr(item.photos.map(getDriveImageUrl))}')), 0, event)"`;
    }

    const thumb = thumbUrl 
      ? `<img alt="Фото" src="${escapeHTML(thumbUrl)}" loading="lazy" decoding="async" onload="this.style.opacity='1'" style="object-fit: contain !important; width: 100%; height: 100%; border-radius: 8px; cursor: pointer; opacity:0; transition:opacity 0.3s ease;" ${photoClickAttr}>` 
      : `<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:12px;font-weight:bold;color:rgba(255,255,255,0.3);background:#111;border-radius:8px;">ФОТО ВІДСУТНЄ</div>`;
    
    const dot = item.isNewItem ? NEW_BADGE_HTML : '';
    
    const callsignHtml = item.callsign 
      ? `<div style="font-size: 11px; color: #ffcc00; font-weight: 800; text-align: center; margin-bottom: 6px; text-transform: uppercase;">Позивний: «${escapeHTML(item.callsign)}»</div>` 
      : '';
    
    // У полоні дата зникнення сама по собі ні про що не каже, а в файлі там
    // зазвичай стоїть текст «у полоні». Якщо цифр немає — пишемо статус,
    // якщо дата відома — «У полоні з».
    let dateValue = String(item.date_missing == null ? '' : item.date_missing).trim();
    let dateLabel = view.dateLabel;
    if (view === PHOENIX_VIEWS.captive && !/\d/.test(dateValue)) { dateLabel = 'Статус:'; dateValue = 'У полоні'; }
    if (!dateValue) dateValue = '-';

    const photoBadge = (item.photos && item.photos.length > 1) 
      ? `<div style="position:absolute; bottom:6px; right:6px; background:rgba(0,0,0,0.7); color:#fff; font-size:9px; padding:3px 8px; border-radius:6px; font-weight:bold; pointer-events:none; border: 1px solid rgba(255,255,255,0.2);">📸 ${item.photos.length}</div>` 
      : '';

    html += `
    <div class="shop-tile" style="background: linear-gradient(180deg, ${view.tileTint} 0%, rgba(0,0,0,0.6) 100%); border: 1px solid ${view.tileBorder}; box-shadow: 0 8px 20px rgba(0,0,0,0.5); justify-content: flex-start; cursor: default; padding: 10px;">
      <div style="background: ${view.ribbonBg}; color: #fff; text-align: center; font-weight: 800; font-size: 10px; text-transform: uppercase; padding: 4px; border-radius: 6px 6px 0 0; margin: -10px -10px 10px -10px; letter-spacing: 0.5px; box-shadow: 0 2px 5px rgba(0,0,0,0.5); text-shadow: 0 1px 2px rgba(0,0,0,0.8);">${view.ribbon}</div>
      
      <div class="shop-tile-photo" style="height: 180px; padding: 0; background: #000; border: none; border-radius: 8px; margin-bottom: 10px; box-shadow: inset 0 4px 10px rgba(0,0,0,0.5); position: relative;">
        ${thumb}
        ${photoBadge}
      </div>
      
      <div style="font-size: 9px; font-weight: 800; color: #f8fafc; text-align: center; line-height: 1.4; margin-bottom: 8px; text-transform: uppercase; word-break: break-word;">
        ${escapeHTML(item.name)}${dot}
      </div>
      
      ${callsignHtml}
      
      <div style="background: ${view.infoBg}; border-radius: 8px; padding: 8px 0; margin-top: auto; border: 1px solid ${view.infoBorder}; display: flex; flex-direction: column; gap: 6px;">
        <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 4px; padding-left: 8px; padding-right: 8px;">
          <span style="font-size: 8px; color: rgba(255,255,255,0.6); text-transform: uppercase; margin-bottom: 2px;">Народився:</span>
          <span style="font-size: 10px; color: #fff; font-weight: 700;">${escapeHTML(item.dob || '-')}</span>
        </div>
        <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding-left: 8px; padding-right: 8px;">
          <span style="font-size: 8px; color: rgba(255,255,255,0.6); text-transform: uppercase; margin-bottom: 2px;">${escapeHTML(dateLabel)}</span>
          <span style="font-size: 11px; color: ${view.accent}; font-weight: 800;">${escapeHTML(dateValue)}</span>
        </div>
      </div>
    </div>`;
  });
  html += '</div>';
  return html;
}

// Список розшуку впорядковуємо за прізвищем. Просте порівняння рядків тут не
// годиться: в Юнікоді І, Ї, Є та Ґ стоять ПЕРЕД А, тому «Іванов» опинявся б
// вище за «Абазу». Тому беремо українське мовне впорядкування, а якщо його
// раптом немає (дуже старий браузер), лишаємо порядок такий, як у файлі.
const phoenixCollator = (function () {
  try { return new Intl.Collator('uk'); } catch (e) { return null; }
})();
function comparePhoenixByName(a, b) {
  // Ім'я записане як «Прізвище Ім'я По батькові», тож порівняння всього рядка
  // сортує спершу за прізвищем, а однофамільців — за іменем. Подвійні пробіли
  // всередині трапляються, тому зводимо їх до одного.
  const norm = (x) => String((x && x.name) || '').replace(/\s+/g, ' ').trim();
  const an = norm(a), bn = norm(b);
  if (phoenixCollator) return phoenixCollator.compare(an, bn);
  return an < bn ? -1 : (an > bn ? 1 : 0);
}

// Людина у полоні — це не «зник безвісти»: місцеперебування відоме. У файлі це
// вже позначається текстом «у полоні» замість дати в date_missing, тож окремих
// правок даних не треба. Про запас розуміємо і явне поле status.
function isPhoenixCaptive(item) {
  const s = (String((item && item.status) || '') + ' ' + String((item && item.date_missing) || '')).toLowerCase();
  return s.indexOf('полон') !== -1 || s.indexOf('плен') !== -1;
}

// Скільки людей у списку — одразу в назві вкладки, щоб число було видно
// ще до того, як людина відкриє розділ. Порожнє значення нічого не дописує,
// тож при збої завантаження напис лишається таким, як був.
function updateTabCount(elId, n) {
  const el = document.getElementById(elId);
  if (!el) return;
  // Нерозривні пробіли: звичайний на початку рядка вставки браузер стискає,
  // і виходило «РОЗШУК· 37». Заодно число не відірветься від слова при переносі.
  const txt = n > 0 ? ' · ' + n : '';
  if (el.textContent !== txt) el.textContent = txt;
}

// Розшук ФЕНІКС — дані з data/phoenix.yaml.
// Раніше список приходив з окремого сервісу на Railway, який лише пересилав
// той самий перелік у JSON. 04.08 він почав падати: 8 запитів поспіль — 8
// відповідей HTTP 500 за 0.2 секунди, і розділ показував помилку завантаження.
// Тепер файл лежить поруч із сайтом: поки працює сайт, працює й розділ.
// Фотографії як лежали в GitHub, так і лишились — у файлі ті самі посилання.
//
// PHOENIX_NAMES — виправлені імена: як записано у файлі → як правильно. На сайті показуємо, шукаємо й сортуємо
// за правильним, а у файлі лишаємо, як було: за ним сповіщення (Notify.gs) і позначка «Нове» впізнають людину,
// і після зміни підписникам пішло б «нові люди в розшуку», хоча ніхто новий не зник.
const PHOENIX_NAMES = {
  'Ігнатова Олександр Олександровича': 'Ігнатов Олександр Олександрович',
  'Біленко Олег Володимировича': 'Біленко Олег Володимирович'
};
async function loadPhoenixData() {
  const cont = document.getElementById('phoenix-list-content');
  if (!cont) return;
  if (!yamlReady('phoenix', loadPhoenixData, () => showSectionFailure('phoenix-list-content', 'loadPhoenixData', 'phoenix'))) return;
  try {
    const res = await fetch('./data/phoenix.yaml?v=' + Date.now());
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = jsyaml.load(await res.text()) || {};
    const list = Array.isArray(data.phoenix) ? data.phoenix : [];
    // active: false ховає окрему картку, не видаляючи її з файлу
    const found = list.filter(item => item && item.active !== false && String(item.name || '').trim() !== '');
    markNewItems(found, 'phoenix');
    checkNotification('phoenix', found);
    const activeItems = found
      .map(item => { const right = PHOENIX_NAMES[String(item.name).trim()]; return right ? Object.assign({}, item, { name: right }) : item; })
      .sort(comparePhoenixByName); // за абеткою, щоб людину було легко знайти в списку
    // На вкладці — усі картки розділу: і розшук, і полон (з 20.12.2026). Раніше
    // полонених не рахували, тож коли людина поверталась з полону і її прибирали
    // з файлу, число не мінялось і здавалось, що сайт не оновився.
    allPhoenixItems = activeItems; // щоб пошук фільтрував без повторного завантаження
    updateTabCount('phoenix-tab-count', activeItems.length);
    if (dataChanged('render_phoenix', activeItems)) renderPhoenixList(activeItems);
  } catch(e) {
    logSectionError('ФЕНІКС', e); invalidateRender('render_phoenix');
    cont.innerHTML = `<div class="empty-msg" style="color: #ff6b6b;">Помилка завантаження даних Фенікс</div>`;
  }
}

function updateZsuTabIndicator(activeItems) {
  const tab = document.querySelector('.tab-alert.volunteers');
  if (!tab) return;
  if (!activeItems || activeItems.length === 0) {
    tab.classList.remove('has-active-collection');
    tab.style.removeProperty('--collection-progress');
    const oldBadge = tab.querySelector('.zsu-live-badge');
    if (oldBadge) oldBadge.remove();
    const oldBar = tab.querySelector('.zsu-progress-bar');
    if (oldBar) oldBar.remove();
    return;
  }
  // Збираємо прогрес кожного збору окремо (щоб показати сегменти знизу вкладки)
  const progresses = activeItems.map(item => {
    const goal = item.goal ? parseInt(String(item.goal).replace(/\D/g, ''), 10) : 0;
    const collected = item.collected ? parseInt(String(item.collected).replace(/\D/g, ''), 10) : 0;
    return goal > 0 ? Math.min(Math.round((collected / goal) * 100), 100) : 0;
  });
  const bestPercent = progresses.length ? Math.max.apply(null, progresses) : 0;

  tab.classList.add('has-active-collection');
  tab.style.setProperty('--collection-progress', bestPercent + '%');

  // Бейдж — показуємо кількість, якщо зборів більше одного
  const n = activeItems.length;
  let badge = tab.querySelector('.zsu-live-badge');
  if (!badge) {
    badge = document.createElement('span');
    badge.className = 'zsu-live-badge';
    tab.appendChild(badge);
  }
  if (n === 1) {
    badge.innerHTML = `<span class="tab-seg">${tabIco('volunteer')}<b>ЗБІР</b></span>`;
    badge.title = 'Активний збір';
  } else {
    const word = (n >= 2 && n <= 4) ? 'ЗБОРИ' : 'ЗБОРІВ';
    badge.innerHTML = `<span class="tab-seg">${tabIco('volunteer')}<b>${word} ×${n}</b></span>`;
    badge.title = `Активних зборів: ${n}`;
  }

  // Сегментована прогрес-смуга під вкладкою (один сегмент на збір)
  let bar = tab.querySelector('.zsu-progress-bar');
  if (!bar) {
    bar = document.createElement('span');
    bar.className = 'zsu-progress-bar';
    tab.appendChild(bar);
  }
  bar.innerHTML = progresses.map(p =>
    `<span class="zsu-progress-seg"><span class="zsu-progress-fill" style="width:${p}%"></span></span>`
  ).join('');
}

// Збірка карток зборів (використовується і для живих даних, і для збережених локально)
function buildZsuCardsHtml(items) {
    if (NX) return nxZsuHtml(items);
    const useGrid = items.length >= 2;
    let html = useGrid ? '<div class="zsu-grid">' : '';
    items.forEach((item, i) => {
        const title = item.title || 'ЗБІР НА ЗСУ'; const desc = item.description ? nl2br(item.description) : 'Підтримайте наших захисників!';
        // Посилання на банку — лише http(s), щоб у href не потрапило щось небезпечне
        const jarUrl = /^https?:\/\//i.test(String(item.jar_url || '').trim()) ? String(item.jar_url).trim() : '';
        const cardNumber = item.card_number || ''; const id = Math.random().toString(36).substr(2, 5);
        const collected = item.collected ? parseInt(item.collected.toString().replace(/\D/g, ''), 10) : 0; const goal = item.goal ? parseInt(item.goal.toString().replace(/\D/g, ''), 10) : 0;
        let progressHtml = '';
        if (goal > 0) {
            const percent = Math.min(Math.round((collected / goal) * 100), 100);
            progressHtml = `<div class="zsu-card-progress" style="width: 100%; margin-top: 15px; margin-bottom: 5px;"><div class="zsu-progress-labels" style="display: flex; justify-content: space-between; font-size: 11px; font-weight: 700; margin-bottom: 6px;"><span style="color: #00ff9c;">Зібрано: ${collected.toLocaleString('uk-UA')} ₴</span><span style="color: rgba(255,255,255,0.5);">Ціль: ${goal.toLocaleString('uk-UA')} ₴</span></div><div style="width: 100%; height: 6px; background: rgba(0,0,0,0.3); border-radius: 10px; overflow: hidden; box-shadow: inset 0 1px 3px rgba(0,0,0,0.5);"><div style="width: ${percent}%; height: 100%; background: linear-gradient(90deg, #38bdf8, #ffcc00); border-radius: 10px; transition: width 1s ease-in-out;"></div></div></div>`;
        }
        let reqsHtml = '';
        if (jarUrl) reqsHtml += `<a class="zsu-req-jar" href="${escapeHTML(jarUrl)}" target="_blank" rel="noopener" style="display: block; background: rgba(0,0,0,0.25); border: 1px solid rgba(255,255,255,0.05); border-radius: 12px; padding: 12px; margin-bottom: 10px; text-decoration: none; transition: background 0.2s;" onmouseover="this.style.background='rgba(255,255,255,0.05)'" onmouseout="this.style.background='rgba(0,0,0,0.25)'"><div class="zsu-req-jar-label" style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;"><span style="font-size: 16px;">🏦</span><span style="font-size: 10px; color: rgba(255,255,255,0.5); text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">Посилання на Банку</span></div><div class="zsu-req-jar-url" style="font-size: 13px; color: var(--time-green); font-weight: 800; word-break: break-all; line-height: 1.4;" id="jar-${id}">${escapeHTML(jarUrl)}</div></a>`;
        if (cardNumber) reqsHtml += `<div class="zsu-req-card" style="background: rgba(0,0,0,0.25); border: 1px solid rgba(255,255,255,0.05); border-radius: 12px; padding: 12px;"><div class="zsu-req-card-label" style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;"><span style="font-size: 16px;">💳</span><span style="font-size: 10px; color: rgba(255,255,255,0.5); text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">Номер картки</span></div><div class="zsu-req-card-num" style="font-size: ${String(cardNumber).length > 19 ? '13px' : '18px'}; font-weight: 800; font-family: monospace; letter-spacing: 1px; color: #fff; margin-bottom: 12px; text-align: center; word-break: break-all; overflow-wrap: anywhere;" id="card-${id}">${escapeHTML(cardNumber)}</div><button class="zsu-req-card-btn" onclick="copyToClipboardBtn('${String(cardNumber).replace(/[^A-Za-z0-9]/g, '')}', this)" style="width: 100%; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: #fff; padding: 10px; font-size: 12px; font-weight: 700; cursor: pointer; transition: 0.2s;">📋 Копіювати номер</button></div>`;

        const dot = item.isNewItem ? NEW_BADGE_HTML : '';
        html += `<div class="zsu-card" style="margin-bottom: 20px; background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 20px; padding: 20px; box-shadow: 0 10px 30px rgba(0,0,0,0.2); position: relative;"><div class="zsu-card-header" style="display: flex; align-items: flex-start; gap: 12px; margin-bottom: 12px; padding-right: 15px;"><div style="width: 10px; height: 10px; border-radius: 50%; background: #ffcc00; box-shadow: 0 0 10px rgba(255, 204, 0, 0.6); margin-top: 4px; flex-shrink: 0; animation: pulseAlert 2s infinite;"></div><div class="zsu-card-title" style="font-size: 15px; font-weight: 800; color: #fff; line-height: 1.3; text-align: left;">${escapeHTML(title)}${dot}</div></div><div class="zsu-card-desc" style="font-size: 12px; color: rgba(255,255,255,0.8); line-height: 1.6; text-align: left; margin-bottom: 15px; word-break: break-word;">${desc}</div>${progressHtml}<div class="zsu-card-reqs" style="margin-top: 20px; border-top: 1px dashed rgba(255,255,255,0.1); padding-top: 15px;"><div class="zsu-card-reqs-title" style="font-size: 10px; font-weight: 700; color: var(--highlight-color); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 10px; text-align: left;">Реквізити для допомоги:</div>${reqsHtml}</div></div>`;
    });
    if (useGrid) html += '</div>';
    return html;
}

// Збори на ЗСУ — дані з data/zsu.yaml (формат той самий, що був у сервері зборів).
// Раніше дані йшли через окремий сервіс на Railway, який читав цей же yaml і був
// зайвою ланкою: 25.07 він почав віддавати HTTP 500 і розділ лишився порожнім.
// Тепер файл лежить поруч із сайтом — поки працює сайт, працює й розділ.
async function loadVolunteersData(opts) {
  const container = document.getElementById('volunteers-list-content'); if (!container) return;
  const forceRefresh = opts && opts.forceRefresh;
  if (!yamlReady('zsu', () => loadVolunteersData(opts), () => showSectionFailure('volunteers-list-content', 'loadVolunteersData', 'zsu'))) return;
  const emptyZsuHtml = `<div style="padding: 24px 18px; text-align: center; background: linear-gradient(145deg, rgba(56, 189, 248, 0.12), rgba(255, 204, 0, 0.08)); border: 1px solid rgba(56, 189, 248, 0.35); border-radius: 18px; box-shadow: 0 10px 30px rgba(0,0,0,0.25), inset 0 1px 2px rgba(255,255,255,0.06);"><div style="font-size: 44px; margin-bottom: 8px;">💙💛</div><div style="font-size: 15px; font-weight: 800; color: #fff; margin-bottom: 14px; line-height: 1.3;">Активних зборів зараз немає</div><div style="padding: 12px; background: rgba(0,0,0,0.25); border: 1px dashed rgba(255,255,255,0.12); border-radius: 12px; font-size: 11px; color: rgba(255,255,255,0.75); line-height: 1.5;">🤝 Ви волонтер? Маєте офіційний збір?<br>Напишіть нам у Telegram: <a href="https://t.me/vilnohirsk" target="_blank" rel="noopener" style="color: var(--time-green); text-decoration: none; font-weight: 800; font-size: 13px;">@vilnohirsk</a></div><div style="margin-top: 14px; font-size: 13px; font-weight: 800; color: #ffcc00; letter-spacing: 0.5px; text-shadow: 0 0 10px rgba(255,204,0,0.4);">Слава Україні! 🇺🇦</div></div>`;
  try {
    const res = await fetch('./data/zsu.yaml?v=' + Date.now());
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = jsyaml.load(await res.text()) || {};
    const list = Array.isArray(data.volunteers) ? data.volunteers : [];
    // active: false ховає окремий збір, не видаляючи його з файлу
    const activeItems = list.filter(item => item && item.active !== false && String(item.title || '').trim() !== '');

    markNewItems(activeItems, 'volunteers');
    checkNotification('volunteers', activeItems);
    updateZsuTabIndicator(activeItems);

    // Без змін — не перезбираємо відкриту секцію
    if (!dataChanged('render_zsu', activeItems) && !forceRefresh) return;

    container.innerHTML = activeItems.length ? buildZsuCardsHtml(activeItems) : NX ? nxZsuEmpty() : emptyZsuHtml;
  } catch (e) {
    logSectionError('збори ЗСУ', e); invalidateRender('render_zsu');
    if (NX) { container.innerHTML = nxZsuFail(); return; }
    container.innerHTML = `<div style="padding: 24px 18px; text-align: center; background: linear-gradient(145deg, rgba(255, 77, 77, 0.12), rgba(255, 204, 0, 0.08)); border: 1px solid rgba(255, 77, 77, 0.35); border-radius: 18px;"><div style="font-size: 44px; margin-bottom: 8px;">⚠️</div><div style="font-size: 15px; font-weight: 800; color: #fff; margin-bottom: 10px;">Не вдалося завантажити збори</div><div style="font-size: 12px; color: rgba(255,255,255,0.8); line-height: 1.5; margin-bottom: 14px;">Перевірте інтернет і спробуйте ще раз:</div><button onclick="loadVolunteersData({forceRefresh:true})" style="width:100%; padding: 12px; margin-bottom: 14px; background: linear-gradient(135deg, #38bdf8, #2a5298); color: #fff; border: none; border-radius: 12px; font-weight: 800; font-size: 13px; cursor: pointer; box-shadow: 0 4px 12px rgba(56,189,248,0.3);">🔄 Спробувати ще раз</button><div style="padding: 12px; background: rgba(0,0,0,0.25); border: 1px dashed rgba(255,255,255,0.12); border-radius: 12px; font-size: 11px; color: rgba(255,255,255,0.75); line-height: 1.5;">🤝 Маєте офіційний збір? Напишіть: <a href="https://t.me/vilnohirsk" target="_blank" rel="noopener" style="color: var(--time-green); text-decoration: none; font-weight: 800;">@vilnohirsk</a></div><div style="margin-top: 14px; font-size: 13px; font-weight: 800; color: #ffcc00;">Слава Україні! 🇺🇦</div></div>`;
  }
}

// === Стан сортування для ДЦЗ-секції ===
let dczSortMode = 'date'; // 'date' (спочатку нові) | 'date_asc' (спочатку старі) | 'salary_asc' | 'salary_desc'
let allDczJobs = [];

function parseSalaryNum(s) {
  if (!s) return 0;
  const m = String(s).replace(/\s/g, '').match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}

function parseDczDate(s) {
  if (!s) return 0;
  // Очікуваний формат YAML: "10.05.26" або "10.05.2026", але страхуємось будь-якими розділювачами
  const m = String(s).match(/(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{2,4})/);
  if (!m) return 0;
  const day = parseInt(m[1], 10);
  const month = parseInt(m[2], 10) - 1;
  let year = parseInt(m[3], 10);
  if (year < 100) year += 2000;
  return new Date(year, month, day).getTime();
}

function setDczSort(mode, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  dczSortMode = mode;
  const d = document.getElementById('dcz-list');
  if (d) d.innerHTML = renderDczListContent();
}

function renderDczListContent() {
  let filtered = allDczJobs.slice();
  if (dczSortMode === 'salary_asc')  filtered.sort((a, b) => parseSalaryNum(a.salary) - parseSalaryNum(b.salary));
  if (dczSortMode === 'salary_desc') filtered.sort((a, b) => parseSalaryNum(b.salary) - parseSalaryNum(a.salary));
  // Вакансії без розпізнаної дати parseDczDate віддає як 0. При сортуванні
  // від нових вони й так опиняються в кінці, а от від старих 0 виштовхнув би
  // їх на самий верх, ніби вони найдавніші. Тому тримаємо їх у кінці завжди.
  if (dczSortMode === 'date')        filtered.sort((a, b) => parseDczDate(b.date) - parseDczDate(a.date));
  if (dczSortMode === 'date_asc')    filtered.sort((a, b) => {
    const da = parseDczDate(a.date), db = parseDczDate(b.date);
    if (!da && !db) return 0;
    if (!da) return 1;
    if (!db) return -1;
    return da - db;
  });

  const subtitle = '<div class="og-note">Офіційні вакансії з державного центру зайнятості Вільногірська</div>';

  const sortBar = `<div class="flea-categories-wrapper og-sort">
    <div class="flea-category-tag${dczSortMode === 'date' ? ' active' : ''}" onclick="setDczSort('date', event)">${nxI('📅', 'week')} Спочатку нові</div>
    <div class="flea-category-tag${dczSortMode === 'date_asc' ? ' active' : ''}" onclick="setDczSort('date_asc', event)">${nxI('📅', 'week')} Спочатку старі</div>
    <div class="flea-category-tag${dczSortMode === 'salary_asc' ? ' active' : ''}" onclick="setDczSort('salary_asc', event)">${nxI('💵', 'card')} Зарплата ↑</div>
    <div class="flea-category-tag${dczSortMode === 'salary_desc' ? ' active' : ''}" onclick="setDczSort('salary_desc', event)">${nxI('💵', 'card')} Зарплата ↓</div>
  </div>`;

  const grid = filtered.length > 0
    ? ogJobsHtml(filtered, 'd')
    : '<div class="empty-msg" style="padding: 20px;">Немає вакансій</div>';

  return subtitle + sortBar + grid;
}

// === Джерело вакансії ===
// Раніше ці дві перевірки жили всередині renderJobs і потрібні були тільки
// щоб розкласти вакансії по групах. Тепер підпис стоїть на кожній картці —
// групи більше не згортаються, і поки прокручуєш сорок вакансій поспіль,
// заголовок групи давно поїхав угору.
function isWorkUaJob(j) {
  const s = (((j && j.source) || '') + ' ' + ((j && j.date) || '')).toLowerCase().replace(/[\s._-]/g, '');
  return s.includes('workua');
}
// Джерело ДЦЗ визначаємо терпимо: зайвий пробіл чи інший регістр раніше
// мовчки перекидав державні вакансії у «Від місцевих підприємців».
function isDczJob(j) {
  return String((j && j.source) || '').toLowerCase().replace(/[\s._-]/g, '').includes('дцз');
}
const JOB_SOURCES = {
  dcz:    { icon: '\u{1F3DB}\uFE0F', badge: 'Центр зайнятості',      head: 'Державний центр зайнятості' },
  workua: { icon: '\u{1F310}',        badge: 'Work.ua',               head: 'Вакансії з Work.ua' },
  local:  { icon: '\u{1F465}',        badge: 'Від місцевих',          head: 'Від місцевих підприємців' },
};
function jobSourceKey(job) {
  if (isDczJob(job)) return 'dcz';
  if (isWorkUaJob(job)) return 'workua';
  return 'local';
}
function jobsGroupHeadHtml(key, count) {
  const src = JOB_SOURCES[key];
  return `<div class="jobs-head jobs-head-${key}"><span class="jobs-head-name">`
       + `<span aria-hidden="true">${NX ? ogIcon(key) : src.icon}</span>${escapeHTML(src.head)}</span>`
       + `<span class="jobs-head-count">${count}</span></div>`;
}

// Вакансії військового призначення на сайті не показуємо.
// Фільтр винесено з renderJobs, щоб бейдж на вкладці рахував рівно те,
// що людина побачить: раніше він рахував список ДО фільтра й завищував число.
const JOB_STOP_WORDS = ['зсу', 'батальйон', 'бригада', 'військов', 'взвод', 'міномет', 'штурмов', 'розвідувальн', 'десантн', 'тцк', 'сил оборони', 'військкомат', 'навідник', 'кулеметник', 'гранатометник', 'зенітн', 'артилері', 'морськ', 'піхот', 'снайпер', 'сапер', 'командир відділення', 'бойов', 'дшв'];
function filterSafeJobs(jobs) {
  if (!Array.isArray(jobs)) return [];
  return jobs.filter(job => {
    if (!job) return false;
    const text = ((job.title || '') + ' ' + (job.company || '') + ' ' + (job.description || '')).toLowerCase();
    return !JOB_STOP_WORDS.some(word => text.includes(word));
  });
}

function renderJobs(jobs) {
  const container = document.getElementById('jobs-list-content'); if (!container) return;
  if (!jobs || jobs.length === 0) { container.innerHTML = '<div class="empty-msg">Актуальних вакансій немає</div>'; return; }

  let safeJobs = filterSafeJobs(jobs); // ідемпотентно: список уже відфільтрований
  if (!safeJobs.length) { container.innerHTML = '<div class="empty-msg">Актуальних вакансій немає</div>'; return; }
  if (typeof rbOn === 'function' && rbOn()) { // вибір «Повний день | Підробіток» (js/robota.js)
    safeJobs = rbJobsShown(safeJobs);
    if (!safeJobs.length) { container.classList.remove('empty-msg'); container.innerHTML = nxEmpty('firm', 'Таких вакансій зараз немає'); return; }
  }
  
  // Розкладка по групах: визначення джерела тепер спільне з підписом на картці
  const vipJobs = safeJobs.filter(j => j.isVip || j.vip).reverse();
  const plain = safeJobs.filter(j => !j.isVip && !j.vip);
  const dczJobs = plain.filter(j => jobSourceKey(j) === 'dcz');
  const internetJobs = plain.filter(j => jobSourceKey(j) === 'workua');
  const regularJobs = plain.filter(j => jobSourceKey(j) === 'local');
  
  let html = '';
  container.classList.remove('empty-msg'); // відступи й центрування «Завантаження…» карткам зайві
  if (vipJobs.length > 0) {
      html += NX ? `<div class="jobs-head nx-vip"><span class="jobs-head-name"><span aria-hidden="true">${ogIcon('star')}</span>VIP Вакансії</span></div>` : '<div style="font-size:11px; color:var(--highlight-color); text-transform:uppercase; font-weight:800; margin-bottom:10px; text-align:left; padding-left:5px; letter-spacing: 0.5px;">🌟 VIP Вакансії</div>';
      html += `<div class="jobs-group">${ogJobsHtml(vipJobs, 'v')}</div>`;
  }

  // Порядок груп: після VIP — спершу місцеві роботодавці, далі центр зайнятості й Work.ua
  if (regularJobs.length > 0) {
      html += `<div class="jobs-group">
        ${jobsGroupHeadHtml('local', regularJobs.length)}
        <div class="og-note">Оголошення, які додали місцеві підприємці та роботодавці</div>
        ${ogJobsHtml(getStableShuffled(regularJobs, 'jobs'), 'r')}
      </div>`;
  }

  if (dczJobs.length > 0) {
      allDczJobs = dczJobs;
      html += `<div class="jobs-group">
        ${jobsGroupHeadHtml('dcz', dczJobs.length)}
        <div id="dcz-list">${renderDczListContent()}</div>
      </div>`;
  }

  if (internetJobs.length > 0) {
      html += `<div class="jobs-group">
        ${jobsGroupHeadHtml('workua', internetJobs.length)}
        ${ogJobsHtml(internetJobs, 'i')}
      </div>`;
  }
  container.innerHTML = html;
}

// Бейдж, позначки «Нове» і сам список — усе від одного відфільтрованого набору
function publishJobs(allJobs) {
  const visible = filterSafeJobs(allJobs);
  markNewItems(visible, 'jobs');
  checkNotification('jobs', visible);
  jobsTileState = { total: visible.length, fresh: visible.filter(j => j && j.isNewItem).length };
  updateJobsTabBadge(visible.length);
  if (dataChanged('render_jobs', visible)) renderJobs(visible);
  syncTileHome();
}

async function loadJobsData() {
  if (typeof loadSeekData === 'function') loadSeekData(); // анкети «Шукаю роботу» (js/robota.js)
  if (!cardsReady('jobs', loadJobsData, () => showSectionFailure('jobs-list-content', 'loadJobsData', 'jobs'))) return;
  let allJobs = [];
  try { const parsedJobs = await fetchCachedJson('https://vilnohirsk-jobs-api-production.up.railway.app/api/jobs', 'jobs_api', 1); if (Array.isArray(parsedJobs)) { allJobs = allJobs.concat(parsedJobs); } } catch(e) { logSectionError('вакансії (сервер)', e); }
  const SHEET_GID = '1809375718'; const csvUrl = `https://docs.google.com/spreadsheets/d/10MgSaPFFh0mDE094UkrG1BQwHabmGvSg124F5B4T1lg/gviz/tq?tqx=out:csv&gid=${SHEET_GID}`;
  try {
    const csvText = await fetchCachedText(csvUrl, 'jobs_csv', 3);
    Papa.parse(csvText, {
      // Аркуш вакансій вивантажується БЕЗ рядка заголовків: перший рядок — уже дані.
      // З header:true PapaParse «з'їдав» першу вакансію як заголовки, а коли в
      // таблиці лишалась одна — розділ «Від місцевих підприємців» ставав порожнім.
      header: false, skipEmptyLines: true,
      complete: function(results) {
        // Позиційні колонки аркуша: [0] дата, [1] статус, [2] посада, [3] зарплата,
        // [4] компанія, [5] опис, [6] телефон, [7] стать, [8] зайнятість, [9] VIP
        const cell = (r, i) => String(r && r[i] != null ? r[i] : '').trim();
        const userJobs = results.data
          .filter(r => Array.isArray(r) && cell(r, 1).toLowerCase() === 'одобрено')
          .map(r => {
            const phone = cell(r, 6);
            return { title: cell(r, 2) || 'Без назви', salary: cell(r, 3) || '-', company: cell(r, 4) || 'Не вказано', description: cell(r, 5), date: cell(r, 0) ? cell(r, 0).split(' ')[0] : 'Нещодавно', phone: phone, gender: cell(r, 7), employment: cell(r, 8), url: phone ? `tel:${phone.replace(/[^0-9+]/g, '')}` : '#', isVip: isVipFlag(cell(r, 9)), source: 'User' };
          });
        allJobs = allJobs.concat(userJobs);
        publishJobs(allJobs);
      }
    });
  } catch (e) {
    logSectionError('вакансії (таблиця)', e);
    // Якщо мовчать обидва джерела — це збій зв'язку, а не «вакансій немає».
    // Писати «Актуальних вакансій немає» у такому разі означало б збрехати.
    if (!allJobs.length) { invalidateRender('render_jobs'); showSectionFailure('jobs-list-content', 'loadJobsData', 'jobs'); return; }
    publishJobs(allJobs);
  }
}

async function showDailyVolunteerAlert() {
    // Доба рахується за Києвом, як і весь інший час на сайті
    const today = getKyivNow().toDateString(); const lastSeen = localStorage.getItem('last_zsu_alert_date'); if (lastSeen === today) return;
    // Сайт відкрили сповіщенням — не закриваємо собою розділ, по який людина прийшла: покажемося, коли вона повернеться на головну
    if (pushCame && (pushWait || document.documentElement.classList.contains('section-open') || document.querySelector('.custom-modal-overlay.active'))) { setTimeout(showDailyVolunteerAlert, 1500); return; }
    try {
        if (typeof jsyaml === 'undefined') return; // парсер ще вантажиться — покажемо наступного разу
        const res = await fetch('./data/zsu.yaml?v=' + Date.now());
        if (!res.ok) return;
        const data = jsyaml.load(await res.text()) || {};
        const itemsArray = Array.isArray(data.volunteers) ? data.volunteers : [];
        const activeItems = itemsArray.filter(item => item && item.active !== false && String(item.title || '').trim() !== '');
        if (activeItems && activeItems.length > 0) {
            const cardsHtml = activeItems.map((item, idx) => {
                const title = item.title || 'ЗБІР НА ЗСУ';
                const desc = item.description ? nl2br(item.description) : '';
                const jarUrl = /^https?:\/\//i.test(String(item.jar_url || '').trim()) ? String(item.jar_url).trim() : '';
                const collected = item.collected ? parseInt(item.collected.toString().replace(/\D/g, ''), 10) : 0;
                const goal = item.goal ? parseInt(item.goal.toString().replace(/\D/g, ''), 10) : 0;
                let progressHtml = '';
                if (goal > 0) {
                    const percent = Math.min(Math.round((collected / goal) * 100), 100);
                    progressHtml = `<div style="width: 100%; margin-top: 10px; margin-bottom: 10px;"><div style="display: flex; justify-content: space-between; font-size: 11px; font-weight: 700; margin-bottom: 5px;"><span style="color: #00ff9c;">Зібрано: ${collected.toLocaleString('uk-UA')} ₴</span><span style="color: rgba(255,255,255,0.5);">Ціль: ${goal.toLocaleString('uk-UA')} ₴</span></div><div style="width: 100%; height: 7px; background: rgba(0,0,0,0.3); border-radius: 10px; overflow: hidden; box-shadow: inset 0 1px 3px rgba(0,0,0,0.5);"><div style="width: ${percent}%; height: 100%; background: linear-gradient(90deg, #38bdf8, #ffcc00); border-radius: 10px; transition: width 1s ease-in-out;"></div></div></div>`;
                }
                let btnHtml = '';
                if (jarUrl) { btnHtml = `<a href="${escapeHTML(jarUrl)}" target="_blank" rel="noopener" style="display: block; width: 100%; box-sizing: border-box; background: #fff; color: #000; text-align: center; padding: 12px; border-radius: 12px; font-weight: 900; text-decoration: none; font-size: 15px; margin-top: 8px; box-shadow: 0 4px 15px rgba(255,255,255,0.2);">💸 Підтримати банку</a>`; }
                const descHtml = desc ? `<div style="font-size: 12px; color: rgba(255,255,255,0.8); line-height: 1.5; text-align: left; margin-top: 8px; max-height: 120px; overflow-y: auto; padding: 8px 10px; background: rgba(0,0,0,0.2); border-radius: 10px; border: 1px solid rgba(255,255,255,0.05);">${desc}</div>` : '';
                return `<div style="margin-bottom: 14px; padding: 14px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.1); border-radius: 16px;"><div style="display:flex; align-items:flex-start; gap:8px;"><span style="flex:0 0 auto; min-width:22px; height:22px; display:inline-flex; align-items:center; justify-content:center; background:linear-gradient(135deg,#38bdf8,#2a5298); color:#fff; font-size:11px; font-weight:900; border-radius:8px; margin-top:2px;">${idx + 1}</span><h3 style="margin: 0; font-size: 15px; font-weight: 800; text-align: left; color: #fff; line-height: 1.3; flex:1;">${escapeHTML(title)}</h3></div>${descHtml}${progressHtml}${btnHtml}</div>`;
            }).join('');

            const n = activeItems.length;
            const headerWord = n === 1 ? 'АКТИВНИЙ ЗБІР' : (n >= 2 && n <= 4 ? `АКТИВНІ ЗБОРИ · ${n}` : `АКТИВНИХ ЗБОРІВ · ${n}`);
            const modalContent = document.getElementById('daily-zsu-content');
            modalContent.innerHTML = NX ? nxZsuDaily(headerWord, activeItems) : `<div style="text-align: center; font-size: 38px; margin-bottom: 4px;">🇺🇦</div><div style="text-align:center; font-size: 13px; font-weight: 900; letter-spacing: 0.5px; color: #ffcc00; text-transform: uppercase; margin-bottom: 14px;">${headerWord}</div><div style="max-height: 60vh; overflow-y: auto; padding-right: 2px;">${cardsHtml}</div><button onclick="closeModalForm(null, 'daily-zsu-modal')" style="width: 100%; background: transparent; border: 1px solid rgba(255,255,255,0.2); color: rgba(255,255,255,0.8); padding: 12px; border-radius: 14px; font-weight: 700; margin-top: 6px; font-size: 14px; cursor: pointer; transition: 0.2s;">Повернутися до сайту</button>`;
            document.getElementById('daily-zsu-modal').classList.add('active'); document.body.style.overflow = 'hidden'; localStorage.setItem('last_zsu_alert_date', today);
        }
    } catch (e) { console.error("Failed to load daily ZSU alert", e); }
}

// === ТЕХПІДТРИМКА: звернення → Apps Script (Support.gs) → адміністраторам у Telegram (@Vilnogirsk_bot) ===
// Людина обирає, куди відповісти: «У кабінеті» (потрібен вхід; адмін відповідає в боті — відповідь з'являється
// в «Мій кабінет → Техпідтримка»), «У Telegram» (нік або телефон) чи «Не треба». Сервер перевіряє так само.
const SUPPORT_TOPIC_LABEL = { bug: '🐞 Помилка', question: '❓ Питання', idea: '💡 Ідея', place: '🏪 Додати заклад', ads: '📢 Реклама', other: '💬 Інше' };
const SUPPORT_BAD = 'Не схоже на нік чи номер. Нік — як @ivan, номер — як +380971234567.';
// Контакт більше не запам'ятовуємо (поле щоразу порожнє) — прибираємо збережений раніше
try { localStorage.removeItem('support_contact'); } catch (e) {}
let supportDraft = null; // пішли входити в кабінет — текст звернення (і фото) повернемо, коли знову відкриють вікно
// Фото до звернення (09.12.2026: «чтобы в техподдержку можно было отправлять фото чтобы информировали про
// ошибки на сайте»): до 3 скріншотів чи фото, зменшених тут же (shrinkPhoto). Скрипт кладе їх на Диск
// адміністратора й надсилає в бот під зверненням (Support.gs).
const SUP_PHOTOS = 3;
let supPhotos = [], supPhotosBusy = false; // data:image/jpeg;base64,…
const SUP_ICO_CAMERA = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3.5"/></svg>';
const SUP_ICO_X = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
function supPhotosRender() {
  const box = document.getElementById('sup-photos');
  if (!box) return;
  box.innerHTML = supPhotos.map((src, i) => `<div class="sup-ph"><img src="${src}" alt="Фото ${i + 1}"><button type="button" class="sup-ph-rm" data-sup-rm="${i}" aria-label="Прибрати фото ${i + 1}">${SUP_ICO_X}</button></div>`).join('')
    + (supPhotos.length < SUP_PHOTOS ? `<button type="button" class="sup-ph sup-ph-add" id="sup-ph-add"${supPhotosBusy ? ' disabled' : ''}>${SUP_ICO_CAMERA}<span>${supPhotosBusy ? 'Обробляємо…' : 'Додати'}</span></button>` : '');
}
async function supPhotosAdd(files) {
  supPhotosBusy = true; supPhotosRender();
  try {
    for (const f of files) {
      if (supPhotos.length >= SUP_PHOTOS) { showToast(`Не більше ${SUP_PHOTOS} фото`, 'info'); break; }
      try { supPhotos.push(await shrinkPhoto(f, 2000, 1200000)); }
      catch (e) { showToast('Не вдалося прочитати фото — оберіть інше (JPG чи PNG)', 'error'); }
    }
  } finally { supPhotosBusy = false; supPhotosRender(); }
}
document.addEventListener('change', (e) => {
  if (!e.target || e.target.id !== 'sup-file') return;
  const files = Array.from(e.target.files || []); e.target.value = '';
  if (files.length) supPhotosAdd(files);
});
// «@nick», «t.me/nick», «nick» → «@nick»; «097…», «+380…», «380…» → «+380…»; інше — null
function supportContactParse(raw) {
  const s = String(raw == null ? '' : raw).trim().slice(0, 64).replace(/^(https?:\/\/)?(www\.)?(t\.me|telegram\.me)\//i, '@');
  if (/^\+?[\d\s()\-]+$/.test(s)) {
    let d = s.replace(/\D/g, '');
    if (d.length === 10 && d.charAt(0) === '0') d = '38' + d;
    if (d.length === 9) d = '380' + d;
    return /^380\d{9}$/.test(d) || (d.length >= 10 && d.length <= 15 && d.indexOf('380') !== 0) ? '+' + d : null;
  }
  const nick = s.replace(/^@/, '');
  return /^[A-Za-z][A-Za-z0-9_]{3,31}$/.test(nick) ? '@' + nick : null;
}
// «iPhone · Safari · застосунок» — щоб адміністратор розумів, де шукати помилку
function supportDevice() {
  const ua = navigator.userAgent || '';
  const os = /iPad/.test(ua) ? 'iPad' : /iPhone|iPod/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'інший пристрій';
  const br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'браузер';
  return os + ' · ' + br + (typeof isPWA === 'function' && isPWA() ? ' · застосунок' : '');
}
function supportMode() { const r = document.querySelector('#custom-feedback-form input[name="replyTo"]:checked'); return r ? r.value : ''; }
function supportModeSet(v) {
  const r = document.querySelector(`#custom-feedback-form input[name="replyTo"][value="${v}"]`);
  if (r) r.checked = true;
  supportReplyRender(false);
}
// Вікно щойно відкрили (форму скинуто): хто увійшов — «У кабінеті», решта — «Не треба»
function supportModeInit() {
  const d = supportDraft; supportDraft = null;
  if (d) {
    const t = document.getElementById('beta-feedback-text'); if (t && !t.value) t.value = d.text || '';
    const tp = d.topic && document.querySelector(`#custom-feedback-form input[name="topic"][value="${d.topic}"]`); if (tp) tp.checked = true;
  }
  if (!supPhotosBusy) { supPhotos = d && Array.isArray(d.photos) ? d.photos : []; supPhotosRender(); }
  let signedIn = !!cabUser;
  if (!signedIn && !cabKnown) { try { signedIn = localStorage.getItem('cab_auth') === '1'; } catch (e) {} } // вхід ще підтягується
  supportModeSet(d ? 'cabinet' : signedIn ? 'cabinet' : 'none');
}
function supportOpen() { openModalForm('custom-feedback-form', 'feedback-modal'); supportModeSet(cabUser ? 'cabinet' : 'none'); }
function supportPushTokenNow() { try { return cabPushSubscribed() ? (localStorage.getItem('push_token') || '') : ''; } catch (e) { return ''; } }
// Підказка під вибором: як саме відповімо (✓) або що не так. strict — показати помилку (вийшли з поля чи надсилають);
// поки людина друкує — без червоного. → true, якщо можна надсилати
function supportReplyRender(strict) {
  const form = document.getElementById('custom-feedback-form');
  if (!form) return true;
  const mode = supportMode(), el = document.getElementById('beta-feedback-contact'), hint = document.getElementById('sup-contact-hint'), login = document.getElementById('sup-login');
  let txt = '', kind = '', ok = true;
  if (mode === 'telegram') {
    const raw = el.value.trim(), c = raw ? supportContactParse(raw) : null;
    ok = !!c;
    if (c) { txt = c.charAt(0) === '@' ? '✓ Відповімо вам у Telegram: ' + c : '✓ Напишемо в Telegram або зателефонуємо: ' + c; kind = 'ok'; }
    else if (strict) { txt = raw ? SUPPORT_BAD + ' Або оберіть інший варіант.' : 'Вкажіть Telegram-нік або номер — або оберіть інший варіант.'; kind = 'bad'; }
    else txt = 'Ваш Telegram-нік (@ivan) або номер телефону — туди й відповімо.';
    el.classList.toggle('sup-ok', !!c);
    el.classList.toggle('sup-bad', !c && !!strict);
  } else if (mode === 'cabinet') {
    if (cabUser) { txt = `✓ Відповідь прийде в «Мій кабінет» → «${KB ? KB_TITLES.support : 'Техпідтримка'}»` + (cabPushSubscribed() ? ' і сповіщенням на цей пристрій.' : '.'); kind = 'ok'; }
    else {
      ok = false; kind = strict ? 'bad' : '';
      txt = strict ? 'Спершу увійдіть — або оберіть інший варіант.' : 'Відповідь прийде у ваш кабінет на сайті — увійдіть, це кілька секунд.';
      ensureAuth(); // бібліотеку входу — заздалегідь, щоб вікно Google відкрилось одразу
    }
  } else txt = 'Повідомлення дійде, але відповісти ми не зможемо.';
  if (el) el.hidden = mode !== 'telegram';
  if (login) login.hidden = !(mode === 'cabinet' && !cabUser);
  if (hint) { hint.textContent = txt; hint.classList.toggle('sup-hint-ok', kind === 'ok'); hint.classList.toggle('sup-hint-bad', kind === 'bad'); }
  return ok;
}
document.addEventListener('input', (e) => {
  const id = e.target && e.target.id;
  if (id === 'beta-feedback-text') e.target.classList.remove('sup-bad');
  else if (id === 'beta-feedback-contact') supportReplyRender(false);
});
document.addEventListener('change', (e) => {
  if (!e.target || e.target.name !== 'replyTo' || !e.target.closest('#custom-feedback-form')) return;
  supportReplyRender(false);
  if (e.target.value === 'telegram') { const c = document.getElementById('beta-feedback-contact'); if (c) c.focus(); }
});
document.addEventListener('focusout', (e) => { if (e.target && e.target.id === 'beta-feedback-contact') supportReplyRender(true); });
// Вікно техпідтримки зупиняє спливання кліків (event.stopPropagation) — ловимо їх на етапі занурення
document.addEventListener('click', (e) => {
  const p = e.target.closest && e.target.closest('#sup-ph-add, [data-sup-rm]');
  if (p) {
    if (p.id === 'sup-ph-add') { const f = document.getElementById('sup-file'); if (f && !supPhotosBusy) f.click(); }
    else { supPhotos.splice(Number(p.dataset.supRm) || 0, 1); supPhotosRender(); }
    return;
  }
  const b = e.target.closest && e.target.closest('#sup-google, #sup-email');
  if (!b) return;
  if (b.id === 'sup-google') { supportSignIn(b); return; }
  // Інший спосіб входу — у кабінеті; текст звернення (і фото) збережемо до наступного відкриття вікна
  const t = document.getElementById('beta-feedback-text'), tp = document.querySelector('#custom-feedback-form input[name="topic"]:checked');
  supportDraft = { text: t ? t.value : '', topic: tp ? tp.value : '', photos: supPhotos.slice() };
  fmLeave('feedback-modal', () => {
    if (!KB || !document.documentElement.classList.contains('cabinet-open')) openCabinet();
    if (KB) cabShowView('me');
  });
}, true);
async function supportSignIn(btn) {
  ensureAuth();
  btn.disabled = true;
  try {
    for (let i = 0; i < 100 && cabState !== 'ready' && cabState !== 'error'; i++) await new Promise(r => setTimeout(r, 100));
    if (!cabAuth) throw new Error('вхід не завантажився');
    const p = new firebase.auth.GoogleAuthProvider();
    p.setCustomParameters({ prompt: 'select_account' });
    await cabAuth.signInWithPopup(p);
    showToast('✅ Ви увійшли — відповідь прийде в кабінет', 'success');
  } catch (e) {
    if (!(e && /popup-closed|cancelled-popup/.test(e.code || ''))) showToast('❌ Не вдалося увійти. Спробуйте ще раз або «Інший спосіб входу»', 'error');
  } finally { btn.disabled = false; supportReplyRender(false); }
}
async function submitSupport(event) {
  event.preventDefault();
  const form = event.target;
  const textEl = document.getElementById('beta-feedback-text'), contactEl = document.getElementById('beta-feedback-contact');
  const text = textEl.value.trim();
  if (!supportMode()) supportModeSet(cabUser ? 'cabinet' : 'none');
  const mode = supportMode();
  if (text.length < 3) { textEl.classList.add('sup-bad'); textEl.focus(); showToast('Напишіть кілька слів — що сталося чи що хочете запропонувати', 'error'); return; }
  if (!supportReplyRender(true)) { const f = mode === 'telegram' ? contactEl : document.getElementById('sup-google'); if (f) f.focus(); return; }
  if (supPhotosBusy) { showToast('Зачекайте секунду — фото ще обробляється', 'info'); return; }
  if (!validateCaptcha('custom-feedback-form')) return;
  const contact = mode === 'telegram' ? supportContactParse(contactEl.value) : '';
  const topicEl = form.querySelector('input[name="topic"]:checked'), topic = topicEl ? topicEl.value : 'other';
  const btn = document.getElementById('feedback-submit-btn'), label = btn.textContent;
  btn.textContent = 'Надсилаємо…'; btn.disabled = true;
  try {
    const payload = { formType: 'support', text: text, contact: contact, replyTo: mode, topic: topic, device: supportDevice() };
    const photos = supPhotos.map(s => s.slice(s.indexOf(',') + 1));
    if (photos.length) payload.photosBase64 = photos;
    const tok = await cabAdsToken();
    if (tok) { payload.idToken = tok; const pt = supportPushTokenNow(); if (pt) payload.pushToken = pt; } // сповіщення про відповідь — на цей пристрій
    let d = null, offline = false;
    // З фото запит більший — на повільному інтернеті чекаємо довше
    try { d = await cabScript(payload, photos.length ? 120000 : 30000); } catch (e) { d = null; offline = !/не JSON/.test(String(e && e.message)); }
    if (d && d.status === 'limit') { showToast('⏳ Забагато повідомлень поспіль — спробуйте за 10 хвилин', 'error'); return; }
    if (d && d.status === 'auth') { showToast('Увійдіть у кабінет ще раз — і надішліть знову', 'error'); supportReplyRender(true); return; }
    if (d && d.status === 'error' && contact) { showToast('❌ ' + (d.message || 'Не вдалося надіслати'), 'error'); return; }
    // З фото й без зв'язку — не запасним шляхом (там фото загубились би): хай спробують ще раз, усе лишається у формі
    if (!d && offline && photos.length) { showToast('❌ Не вдалося надіслати — перевірте інтернет і спробуйте ще раз', 'error'); return; }
    if (!d || d.status !== 'ok') {
      // Apps Script ще без техпідтримки (або стара версія, де контакт обов'язковий) — запасний шлях:
      // у таблицю «Відгуки», як раніше, щоб повідомлення не загубилось
      await fetch(APP_SCRIPT_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ formType: 'feedback', text: `[${SUPPORT_TOPIC_LABEL[topic] || SUPPORT_TOPIC_LABEL.other}] ${text}` + (contact ? `\n\n---Контакт для зв'язку---\n${contact}` : '') }) });
    }
    const inCab = !!(d && d.status === 'ok' && d.mode === 'cabinet' && d.n);
    showToast(inCab ? `✅ Надіслано! Звернення №${d.n} — відповідь прийде в «Мій кабінет» → «${KB ? KB_TITLES.support : 'Техпідтримка'}»`
      : contact ? (contact.charAt(0) === '@' ? '✅ Надіслано! Відповімо вам у Telegram' : '✅ Надіслано! Напишемо в Telegram або зателефонуємо')
      : mode === 'none' ? '✅ Надіслано! Дякуємо — ми все прочитаємо' : '✅ Надіслано! Дякуємо', 'success');
    // Скрипт каже, скільки фото прийняв; менше, ніж додали (чи старий скрипт без фото) — сказати
    const got = d && d.status === 'ok' ? Number(d.photos) || 0 : 0;
    if (photos.length && got < photos.length) showToast(got ? `Дійшли не всі фото (${got} з ${photos.length}) — опишіть словами, що на решті` : 'Фото не дійшли — опишіть, будь ласка, словами, що не так', 'info');
    supPhotos = []; supPhotosRender();
    textEl.value = ''; contactEl.value = ''; delete form.dataset.draft;
    form.querySelectorAll('input[name="topic"], input[name="replyTo"]').forEach(i => { i.checked = false; });
    closeModalForm(null, 'feedback-modal'); setupCaptcha('custom-feedback-form');
    if (inCab) { try { localStorage.setItem('sup_threads', '1'); } catch (e) {} cabSupLoad(true); } // плитка й листування — з новим зверненням
  } catch (e) {
    showToast('❌ Не вдалося надіслати — перевірте інтернет і спробуйте ще раз', 'error');
  } finally { btn.textContent = label; btn.disabled = false; }
}

// Ховаємо мигаючу стрілку-підказку «❯», коли вкладки догорнуті до кінця
// або горизонтальна прокрутка взагалі не потрібна (десктоп)
function setupScrollHints() {
  [['schedule-tabs', 'hint-schedule'], ['market-tabs', 'hint-market']].forEach(([navId, hintId]) => {
    const nav = document.getElementById(navId); const hint = document.getElementById(hintId);
    if (!nav || !hint) return;
    const update = () => hint.classList.toggle('hidden', nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 5);
    nav.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  });
}

// === УМНОЕ АВТООБНОВЛЕНИЕ: разнесли по группам, чтобы не грузить всё разом ===
// Группа A (часто, важное): транспорт, алерты, акции, валюта, бегущая строка,
// погода и цены на топливо (раньше они грузились один раз и висели устаревшими)
function refreshGroupA() {
    if (!isPageVisible) return;
    loadTrainsData();
    loadDelaysData();
    loadSvitloData();
    loadAlerts();
    loadPromosData();
    loadTickerData();
}

// Группа B (реже, тяжёлое): барахолка, недвижка, шопинг, вакансии, бюро находок
function refreshGroupB() {
    if (!isPageVisible) return;
    loadShopsData();
    loadFleaMarketData();
    loadEstateData();
    loadLostFoundData();
    loadJobsData();
}

// Группа C (ещё реже): волонтёры, феникс, события, потяги
function refreshGroupC() {
    if (!isPageVisible) return;
    loadVolunteersData();
    loadPhoenixData();
    loadGarbageData();
    loadEventsData();
    loadLongTrainsData();
    loadBlaBlaCarData();
    // Раніше ці два розділи вантажились лише при старті й лишались
    // застарілими до перезавантаження сторінки
    loadBusesData();
    loadGalleryData();
}

// =========================================================================
// =========================================================================
// === PUSH-УВЕДОМЛЕНИЯ (Firebase Cloud Messaging) ===
// === з вибором категорій (по вкладкам сайту)            ===
// =========================================================================
// =========================================================================

let firebaseMessaging = null;
let firebaseInitialized = false;

// === ВСЕ КАТЕГОРИИ САЙТА (16 шт.) ===
// id повинен співпадати з тим що пишеш в G колонку Push_Tokens
const PUSH_CATEGORIES = [
  // ВАЖЛИВЕ
  { id: 'alarm',       icon: '🚨', name: 'Повітряна тривога', desc: 'Початок і відбій у Вільногірську', group: 'Важливе', defaultOn: true },
  { id: 'communal',    icon: '⚡', name: 'Комунальні новини', desc: 'Вода, газ, тепло',   group: 'Важливе', defaultOn: true },
  { id: 'svitlo',      icon: '💡', name: 'Графік світла',     desc: 'Новий графік і зміни', group: 'Важливе', defaultOn: true },
  { id: 'smittya',     icon: '🗑️', name: 'Вивіз сміття',      desc: 'Зміни графіка',      group: 'Важливе', defaultOn: true },
  { id: 'news',        icon: '📰', name: 'Новини міста',      desc: 'Міські новини',     group: 'Важливе', defaultOn: true },
  { id: 'volunteers',  icon: '🇺🇦', name: 'Допомога ЗСУ',     desc: 'Нові збори',         group: 'Важливе', defaultOn: true },
  { id: 'phoenix',     icon: '🚒', name: 'Фенікс (зниклі)',   desc: 'Пошук людей',        group: 'Важливе', defaultOn: true },
  // ПОДІЇ
  { id: 'events',      icon: '🎉', name: 'Афіші',             desc: 'Концерти, заходи',   group: 'Події та акції', defaultOn: false },
  { id: 'gallery',     icon: '📸', name: 'Фото міста',        desc: 'Нові фото',          group: 'Події та акції', defaultOn: false },
  { id: 'promos',      icon: '🔥', name: 'Акції магазинів',   desc: 'Знижки та акції',    group: 'Події та акції', defaultOn: false },
  // ТРАНСПОРТ
  { id: 'trains',      icon: '🚆', name: 'Електрички',        desc: 'Зміни розкладу',     group: 'Транспорт', defaultOn: false },
  { id: 'train_delays', icon: '⏱️', name: 'Затримки електричок', desc: 'Коли електричка запізнюється', group: 'Транспорт', defaultOn: false },
  { id: 'buses',       icon: '🚌', name: 'Автобуси',          desc: 'Зміни розкладу',     group: 'Транспорт', defaultOn: false },
  { id: 'long_trains', icon: '🛤️', name: 'Потяги (далекі)',  desc: 'Зміни розкладу',     group: 'Транспорт', defaultOn: false },
  { id: 'blablacar',   icon: '🚗', name: 'Попутки',           desc: 'Нові поїздки',       group: 'Транспорт', defaultOn: false },
  { id: 'fuel',        icon: '⛽', name: 'Ціни на пальне',    desc: 'Коли змінюються ціни', group: 'Транспорт', defaultOn: false },
  // ОГОЛОШЕННЯ
  { id: 'estate',      icon: '🏠', name: 'Нерухомість',       desc: 'Нові оголошення',    group: 'Оголошення', defaultOn: false },
  { id: 'shopping',    icon: '🛍', name: 'Шопінг',            desc: 'Нові магазини',      group: 'Оголошення', defaultOn: false },
  { id: 'flea',        icon: '📦', name: 'Барахолка',         desc: 'Нові оголошення',    group: 'Оголошення', defaultOn: false },
  { id: 'jobs',        icon: '💼', name: 'Вакансії',          desc: 'Нові вакансії',      group: 'Оголошення', defaultOn: false },
  { id: 'lost',        icon: '🔍', name: 'Знахідки',          desc: 'Бюро знахідок',      group: 'Оголошення', defaultOn: false }
];

// Нові теми для тих, хто підписався раніше. «Графік світла» й «Вивіз сміття» раніше входили в
// «Комунальні новини» — хто їх обрав, отримує й нові теми (вимкнути можна в «Сповіщеннях»).
// Решта нових тем — лише за бажанням. Робиться один раз на пристрої.
const PUSH_TOPICS_VERSION = '2';
async function migratePushTopics() {
  try {
    if (localStorage.getItem('push_topics_v') === PUSH_TOPICS_VERSION) return;
    const token = localStorage.getItem('push_token');
    if (localStorage.getItem('push_subscribed') !== '1' || !token) { localStorage.setItem('push_topics_v', PUSH_TOPICS_VERSION); return; }
    const cats = getCurrentCategories();
    const add = cats.includes('communal') ? ['svitlo', 'smittya'].filter(c => !cats.includes(c)) : [];
    if (add.length) {
      const next = cats.concat(add);
      if (!(await updateCategoriesOnServer(token, next))) return; // немає зв'язку — спробуємо наступного разу
      localStorage.setItem('push_categories', JSON.stringify(next));
      updatePushButtonState();
    }
    localStorage.setItem('push_topics_v', PUSH_TOPICS_VERSION);
  } catch (e) {}
}

// Категории по умолчанию (для нового подписчика)
function getDefaultCategories() {
  return PUSH_CATEGORIES.filter(c => c.defaultOn).map(c => c.id);
}

// Получить текущие выбранные категории юзера (из localStorage)
function getCurrentCategories() {
  const saved = localStorage.getItem('push_categories');
  if (!saved) return getDefaultCategories();
  try {
    const arr = JSON.parse(saved);
    return Array.isArray(arr) && arr.length > 0 ? arr : getDefaultCategories();
  } catch (e) {
    return getDefaultCategories();
  }
}

// Проверка — есть ли вообще поддержка пушей в этом браузере
function isPushSupported() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

// Проверка — iOS устройство (iPhone/iPad)
function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes('Mac') && 'ontouchend' in document);
}

// Проверка — запущен ли сайт в PWA-режиме (с домашнего экрана)
function isPWA() {
  return window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
}

// Определяем платформу для записи в таблицу
function detectPlatform() {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'Android';
  if (/iPad|iPhone|iPod/.test(ua)) return isPWA() ? 'iOS (PWA)' : 'iOS (Safari)';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Mac/i.test(ua)) return 'macOS';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Unknown';
}

// Ленивая инициализация Firebase (только когда юзер реально хочет подписаться)
async function initFirebase() {
  if (firebaseInitialized) return firebaseMessaging;
  
  if (!window.firebase) {
    throw new Error('Firebase SDK не завантажено');
  }

  // Прапорець ставимо ДО messaging(): у браузері без Push API той кидає виняток,
  // і при старому порядку застосунок Firebase уже був створений, а прапорець ні —
  // наступний виклик падав з «Firebase App named '[DEFAULT]' already exists».
  if (!firebase.apps || !firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
  firebaseInitialized = true;
  try { firebaseMessaging = firebase.messaging(); } catch (e) { firebaseMessaging = null; logSectionError('сповіщення', e); }
  return firebaseMessaging;
}

// Регистрация Service Worker (единый /sw.js: PWA + Firebase push).
// Повторная регистрация идемпотентна. Старые регистрации firebase-messaging-sw.js
// живут на том же scope '/', поэтому браузер сам обновит их на /sw.js,
// а push-подписка при этом сохраняется (она привязана к scope, не к файлу).
async function registerFirebaseSW() {
  if (!('serviceWorker' in navigator)) {
    throw new Error('Service Worker не підтримується');
  }
  const registration = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  return registration;
}

// Обрана черга світла — і на сервер (колонка H у Push_Tokens): сповіщення про графік приходять лише про неї.
// Надсилаємо, коли чергу змінили, і про всяк випадок раз на тиждень (запит no-cors — відповіді не видно)
const PUSH_QUEUE_KEY = 'push_queue_sent';
let pushQueueTimer = null, pushTurn = Promise.resolve();
// Теми й чергу надсилаємо строго по одному запиту. Скрипт Google виконує їх одночасно, і давніший — ще зі старими
// темами — міг записатися останнім: на екрані все збережено, а нові теми на сервері губились
function pushInTurn(job) { const run = pushTurn.then(job); pushTurn = run.catch(() => {}); return run; }
// q — черга, яка справді пішла на сервер (поки йшов запит, людина могла обрати іншу — її надішлемо окремо)
function pushQueueMark(q) { try { localStorage.setItem(PUSH_QUEUE_KEY, JSON.stringify({ q: q, t: Date.now() })); } catch (e) {} }
function pushQueueSync() {
  clearTimeout(pushQueueTimer);
  pushQueueTimer = setTimeout(() => pushInTurn(async () => {
    const token = localStorage.getItem('push_token');
    if (localStorage.getItem('push_subscribed') !== '1' || !token) return;
    let last = null; try { last = JSON.parse(localStorage.getItem(PUSH_QUEUE_KEY) || 'null'); } catch (e) {}
    if (last && last.q === getSvitloChoice() && Date.now() - (last.t || 0) < 7 * 864e5) return;
    await updateCategoriesOnServer(token, getCurrentCategories());
  }), 1500); // кілька тапів по чергах поспіль — один запит
}

// Сохраняем токен в Google Sheets через Apps Script (с категориями)
async function savePushTokenToServer(token, categories) {
  const queue = getSvitloChoice();
  try {
    await fetch(APP_SCRIPT_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        formType: 'push_subscribe',
        token: token,
        userAgent: navigator.userAgent,
        platform: detectPlatform(),
        categories: categories,
        svitloQueue: queue // '' — черга не обрана: про світло приходить загальне сповіщення
      })
    });
    pushQueueMark(queue);
    return true;
  } catch (e) {
    console.error('Помилка збереження токена:', e);
    return false;
  }
}

// Обновляем категории на сервере (для уже подписанного юзера)
async function updateCategoriesOnServer(token, categories) {
  const queue = getSvitloChoice();
  try {
    await fetchWithTimeout(APP_SCRIPT_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        formType: 'push_update_categories',
        token: token,
        categories: categories,
        svitloQueue: queue
      })
    }, 30000); // завислий запит не повинен тримати наступні
    pushQueueMark(queue);
    return true;
  } catch (e) {
    console.error('Помилка оновлення категорій:', e);
    return false;
  }
}

// Главная функция подписки — вызывается после выбора категорий
async function subscribeToPush(selectedCategories) {
  // 1. Проверяем поддержку браузера
  if (!isPushSupported()) {
    showToast('❌ Ваш браузер не підтримує сповіщення', 'error');
    return false;
  }
  
  // 2. iOS особый случай — нужен PWA режим
  if (isIOS() && !isPWA()) {
    showIOSInstructions();
    return false;
  }

  if (!selectedCategories || selectedCategories.length === 0) {
    showToast('❌ Оберіть хоча б одну категорію', 'error');
    return false;
  }
  
  try {
    // 3. Запрашиваем разрешение
    const permission = await Notification.requestPermission();
    
    if (permission === 'denied') {
      showToast('🚫 Ви заборонили сповіщення. Дозвольте в налаштуваннях браузера.', 'error');
      return false;
    }
    
    if (permission !== 'granted') {
      return false;
    }
    
    // 4. Регистрируем Service Worker
    const registration = await registerFirebaseSW();
    
    // 5. Инициализируем Firebase
    await initFirebase();
    if (!firebaseMessaging) {
      showToast('❌ Ваш браузер не підтримує сповіщення', 'error');
      return false;
    }
    
    // 6. Получаем токен
    const token = await firebaseMessaging.getToken({
      vapidKey: FIREBASE_VAPID_KEY,
      serviceWorkerRegistration: registration
    });
    
    if (!token) {
      showToast('❌ Не вдалося отримати токен. Спробуйте ще раз.', 'error');
      return false;
    }
    
    // 7. Отправляем токен с категориями на сервер
    const saved = await savePushTokenToServer(token, selectedCategories);
    
    if (!saved) {
      showToast('⚠️ Підписка створена, але не вдалося зберегти. Спробуйте пізніше.', 'error');
      return false;
    }
    
    // 8. Сохраняем в localStorage
    localStorage.setItem('push_subscribed', '1');
    localStorage.setItem('push_token', token);
    localStorage.setItem('push_categories', JSON.stringify(selectedCategories));
    localStorage.setItem('push_topics_v', PUSH_TOPICS_VERSION); // теми вже нові
    
    showToast(`✅ Підписано на ${selectedCategories.length} категорій!`, 'success');
    updatePushButtonState();
    return true;
    
  } catch (err) {
    console.error('Помилка підписки:', err);
    showToast('❌ Помилка: ' + (err.message || 'невідома'), 'error');
    return false;
  }
}

// Сохранить новые категории для уже подписанного юзера
async function savePushPreferences(newCategories) {
  const token = localStorage.getItem('push_token');
  if (!token) {
    showToast('❌ Токен не знайдено. Підпишіться спочатку.', 'error');
    return false;
  }

  // Если юзер снял ВСЕ галочки — это отписка
  if (!newCategories || newCategories.length === 0) {
    showUnsubscribeConfirm();
    return false;
  }

  const saved = await pushInTurn(async () => {
    if (!(await updateCategoriesOnServer(token, newCategories))) return false;
    localStorage.setItem('push_categories', JSON.stringify(newCategories)); // до наступного запиту: він бере теми звідси
    return true;
  });
  if (saved) {
    showToast(`✅ Збережено ${newCategories.length} категорій`, 'success');
    updatePushButtonState();
    return true;
  } else {
    showToast('❌ Не вдалося зберегти. Спробуйте пізніше.', 'error');
    return false;
  }
}

// Отписка от пушей
// Просимо сервер прибрати токен зі списку розсилки (щоб у таблиці не копились мертві)
async function notifyServerUnsubscribe(token) {
  try {
    await fetch(APP_SCRIPT_URL, {
      method: 'POST', mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ formType: 'push_unsubscribe', token: token })
    });
  } catch (e) { logSectionError('сповіщення', e); }
}

async function unsubscribeFromPush() {
  const token = localStorage.getItem('push_token');
  // Firebase піднімається ліниво, лише під час підписки. Після перезавантаження
  // сторінки messaging знову null — і стара відписка нічого не робила: токен
  // лишався живим, людина бачила «відписано», а сповіщення далі приходили.
  if (token) {
    try {
      await initFirebase();
      if (firebaseMessaging) await firebaseMessaging.deleteToken();
    } catch (err) { logSectionError('сповіщення', err); }
    await notifyServerUnsubscribe(token);
  }
  try {
    localStorage.removeItem('push_subscribed');
    localStorage.removeItem('push_token');
    localStorage.removeItem('push_categories');
  } catch (e) {}
  showToast('🔕 Ви відписалися від сповіщень', 'info');
  updatePushButtonState();
}

// Обновляем текст кнопки в зависимости от статуса
function updatePushButtonState() {
  const btn = document.getElementById('push-subscribe-btn');
  if (!btn) return;

  const bellIco = '<div class="connect-btn-ico"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/></svg></div>';

  const isSubscribed = localStorage.getItem('push_subscribed') === '1';
  const permission = ('Notification' in window) ? Notification.permission : 'default';

  if (isSubscribed && permission === 'granted') {
    const cats = getCurrentCategories();
    btn.innerHTML = `${bellIco}<div class="connect-btn-txt"><span class="connect-btn-title">Підписано: ${cats.length} категорій</span><span class="connect-btn-sub">Натисніть щоб налаштувати</span></div>`;
    btn.style.borderColor = 'rgba(0, 255, 156, 0.5)';
    btn.style.background = 'rgba(0, 255, 156, 0.1)';
  } else if (permission === 'denied') {
    btn.innerHTML = `${bellIco}<div class="connect-btn-txt"><span class="connect-btn-title">Сповіщення заблоковано</span><span class="connect-btn-sub">Дозвольте у налаштуваннях браузера</span></div>`;
    btn.style.borderColor = 'rgba(255, 77, 77, 0.4)';
    btn.style.background = 'rgba(255, 77, 77, 0.05)';
  } else {
    btn.innerHTML = `${bellIco}<div class="connect-btn-txt"><span class="connect-btn-title">Важливі сповіщення</span><span class="connect-btn-sub">Світло, ЗСУ, новини міста</span></div>`;
    btn.style.borderColor = 'rgba(255, 204, 0, 0.4)';
    btn.style.background = 'rgba(255, 204, 0, 0.06)';
  }
}

// Обработчик клика по кнопке подписки
function handlePushButtonClick() {
  const isSubscribed = localStorage.getItem('push_subscribed') === '1';
  
  if (isSubscribed) {
    // Уже подписан — показываем модалку настроек
    showSettingsModal();
  } else {
    // Не подписан — показываем модалку выбора категорий
    // (працює на всіх пристроях; обмеження iOS Chrome покажемо вже на спробі підписки)
    showCategoriesModal('subscribe');
  }
}

// =========================================================================
// УНІВЕРСАЛЬНА МОДАЛКА З КАТЕГОРІЯМИ
// mode: 'subscribe' (для новых) або 'edit' (для уже подписанных)
// =========================================================================
function showCategoriesModal(mode) {
  const modalId = 'push-cats-modal';
  const existing = document.getElementById(modalId);
  if (existing) existing.remove();

  const isSubscribeMode = mode === 'subscribe';
  // При первой подписке — дефолтные категории, при редактировании — текущие выбранные
  const initialCats = isSubscribeMode ? getDefaultCategories() : getCurrentCategories();

  // Группируем категории
  const groups = {};
  PUSH_CATEGORIES.forEach(cat => {
    if (!groups[cat.group]) groups[cat.group] = [];
    groups[cat.group].push(cat);
  });

  // Создаём HTML для каждой категории
  let groupsHTML = '';
  Object.keys(groups).forEach(groupName => {
    groupsHTML += `<div style="margin-bottom: 14px;">
      <div style="font-size: 11px; font-weight: 700; color: rgba(255,204,0,0.85); letter-spacing: 1px; margin-bottom: 8px; padding: 0 4px;">${escapeHTML(groupName)}</div>`;
    
    groups[groupName].forEach(cat => {
      const isChecked = initialCats.includes(cat.id);
      groupsHTML += `
        <label class="push-cat-row" data-cat-id="${escapeHTML(cat.id)}" style="display: flex; align-items: center; gap: 10px; padding: 10px 12px; margin-bottom: 5px; background: ${isChecked ? 'rgba(0,255,156,0.08)' : 'rgba(0,0,0,0.2)'}; border: 1px solid ${isChecked ? 'rgba(0,255,156,0.3)' : 'rgba(255,255,255,0.05)'}; border-radius: 10px; cursor: pointer; transition: all 0.2s ease; user-select: none;">
          <input type="checkbox" class="push-cat-cb" data-cat-id="${escapeHTML(cat.id)}" ${isChecked ? 'checked' : ''} style="width: 18px; height: 18px; accent-color: #00ff9c; cursor: pointer; flex-shrink: 0;">
          <span style="font-size: 18px; flex-shrink: 0;">${cat.icon}</span>
          <div style="flex: 1; min-width: 0;">
            <div style="font-size: 13px; font-weight: 700; color: #fff; line-height: 1.2;">${escapeHTML(cat.name)}</div>
            <div style="font-size: 10px; color: rgba(255,255,255,0.5); margin-top: 2px;">${escapeHTML(cat.desc)}</div>
          </div>
        </label>`;
    });
    groupsHTML += `</div>`;
  });

  const title = isSubscribeMode ? '🔔 Обери що тобі цікаво' : '⚙️ Налаштування сповіщень';
  const subtitle = isSubscribeMode 
    ? 'Ти отримуватимеш сповіщення лише по вибраних темах. Можна змінити будь-коли.'
    : 'Ти підписаний на сповіщення. Обери що отримувати:';
  const submitBtnText = isSubscribeMode ? '✅ Підписатись' : '💾 Зберегти зміни';

  const modal = document.createElement('div');
  modal.id = modalId;
  modal.className = 'custom-modal-overlay active';
  modal.onclick = (e) => { if (e.target.id === modalId) { modal.remove(); document.body.style.overflow = ''; } };

  modal.innerHTML = `
    <div class="custom-modal-box" onclick="event.stopPropagation()" style="background: linear-gradient(145deg, rgba(20,30,50,0.97), rgba(10,15,30,0.99)); border: 1px solid rgba(255, 204, 0, 0.3); max-width: 420px; max-height: 90vh; display: flex; flex-direction: column; padding: 0;">
      
      <!-- Header (фиксированный) -->
      <div style="padding: 20px 22px 12px; border-bottom: 1px solid rgba(255,255,255,0.08); flex-shrink: 0; position: relative;">
        <div class="close-modal-btn" onclick="document.getElementById('${modalId}').remove(); document.body.style.overflow = '';">&times;</div>
        <h3 class="form-title" style="color: #ffcc00; margin: 0 0 8px; padding-right: 30px; font-size: 18px;">${title}</h3>
        <div style="font-size: 12px; color: rgba(255,255,255,0.7); line-height: 1.4;">${subtitle}</div>
      </div>
      
      <!-- Scrollable body -->
      <div style="overflow-y: auto; padding: 14px 18px; flex: 1; -webkit-overflow-scrolling: touch;">
        ${groupsHTML}
        
        <div style="display: flex; gap: 8px; margin-top: 10px;">
          <button type="button" id="cat-select-all" style="flex: 1; padding: 9px; background: rgba(56,189,248,0.1); border: 1px solid rgba(56,189,248,0.3); border-radius: 10px; color: #38bdf8; font-size: 12px; font-weight: 700; cursor: pointer;">Обрати все</button>
          <button type="button" id="cat-clear-all" style="flex: 1; padding: 9px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.1); border-radius: 10px; color: rgba(255,255,255,0.7); font-size: 12px; font-weight: 700; cursor: pointer;">Зняти все</button>
        </div>
      </div>
      
      <!-- Footer (фиксированный) -->
      <div style="padding: 14px 18px 18px; border-top: 1px solid rgba(255,255,255,0.08); flex-shrink: 0;">
        <div id="cat-counter" style="text-align: center; font-size: 11px; color: rgba(255,255,255,0.6); margin-bottom: 10px;">Обрано: <span id="cat-count">${initialCats.length}</span> з ${PUSH_CATEGORIES.length}</div>
        
        <button type="button" id="cat-submit-btn"
                style="width: 100%; padding: 14px; border: none; border-radius: 14px; background: linear-gradient(135deg, #ffcc00, #ff8800); color: #0b1d3a; font-weight: 800; font-size: 15px; cursor: pointer; box-shadow: 0 4px 15px rgba(255,204,0,0.3);">
          ${submitBtnText}
        </button>
        
        ${!isSubscribeMode ? `
          <button type="button" onclick="document.getElementById('${modalId}').remove(); document.body.style.overflow = ''; showUnsubscribeConfirm();" 
                  style="width: 100%; padding: 11px; margin-top: 8px; background: transparent; border: 1px solid rgba(255,77,77,0.3); border-radius: 14px; color: rgba(255,77,77,0.85); font-weight: 600; font-size: 12px; cursor: pointer;">
            🔕 Повністю відписатись
          </button>
        ` : `
          <button type="button" onclick="document.getElementById('${modalId}').remove(); document.body.style.overflow = '';" 
                  style="width: 100%; padding: 11px; margin-top: 8px; background: transparent; border: 1px solid rgba(255,255,255,0.15); border-radius: 14px; color: rgba(255,255,255,0.7); font-weight: 600; font-size: 12px; cursor: pointer;">
            Скасувати
          </button>
        `}
      </div>
    </div>
  `;
  
  document.body.appendChild(modal);
  document.body.style.overflow = 'hidden';

  // === Логика чекбоксов ===
  const updateRowStyle = (row, checked) => {
    row.style.background = checked ? 'rgba(0,255,156,0.08)' : 'rgba(0,0,0,0.2)';
    row.style.borderColor = checked ? 'rgba(0,255,156,0.3)' : 'rgba(255,255,255,0.05)';
  };

  const updateCounter = () => {
    const checked = modal.querySelectorAll('.push-cat-cb:checked').length;
    const counter = modal.querySelector('#cat-count');
    if (counter) counter.textContent = checked;
  };

  // Подсветка строк при изменении галочки
  modal.querySelectorAll('.push-cat-cb').forEach(cb => {
    const row = cb.closest('.push-cat-row');
    cb.addEventListener('change', () => {
      updateRowStyle(row, cb.checked);
      updateCounter();
    });
  });

  // "Обрати все"
  modal.querySelector('#cat-select-all').addEventListener('click', () => {
    modal.querySelectorAll('.push-cat-cb').forEach(cb => {
      cb.checked = true;
      updateRowStyle(cb.closest('.push-cat-row'), true);
    });
    updateCounter();
  });

  // "Зняти все"
  modal.querySelector('#cat-clear-all').addEventListener('click', () => {
    modal.querySelectorAll('.push-cat-cb').forEach(cb => {
      cb.checked = false;
      updateRowStyle(cb.closest('.push-cat-row'), false);
    });
    updateCounter();
  });

  // Submit
  modal.querySelector('#cat-submit-btn').addEventListener('click', async () => {
    const selected = Array.from(modal.querySelectorAll('.push-cat-cb:checked'))
      .map(cb => cb.dataset.catId);
    
    if (selected.length === 0) {
      showToast('⚠️ Оберіть хоча б одну категорію', 'error');
      return;
    }

    // Блокуємо кнопку щоб не клікали 2 рази
    const btn = modal.querySelector('#cat-submit-btn');
    btn.disabled = true;
    btn.style.opacity = '0.6';
    btn.innerHTML = '⏳ Обробка...';

    modal.remove();
    document.body.style.overflow = '';

    if (isSubscribeMode) {
      await subscribeToPush(selected);
    } else {
      await savePushPreferences(selected);
    }
  });
}

// Открыть настройки (для уже подписанных) — обёртка
function showSettingsModal() {
  showCategoriesModal('edit');
}

// Модалка подтверждения отписки
function showUnsubscribeConfirm() {
  const modalId = 'push-unsub-modal';
  const existing = document.getElementById(modalId);
  if (existing) existing.remove();
  
  const modal = document.createElement('div');
  modal.id = modalId;
  modal.className = 'custom-modal-overlay active';
  modal.onclick = (e) => { if (e.target.id === modalId) { modal.remove(); document.body.style.overflow = ''; } };
  
  modal.innerHTML = `
    <div class="custom-modal-box" onclick="event.stopPropagation()" style="max-width: 360px;">
      <div class="close-modal-btn" onclick="document.getElementById('${modalId}').remove(); document.body.style.overflow = '';">&times;</div>
      <div style="text-align: center; font-size: 50px; margin-bottom: 10px;">🔕</div>
      <h3 class="form-title" style="color: #ff4d4d;">Відписатись від сповіщень?</h3>
      <div style="font-size: 13px; color: rgba(255,255,255,0.8); line-height: 1.5; margin-bottom: 20px; text-align: center;">
        Ви більше не будете отримувати жодних сповіщень. Можна підписатись знову коли захочете.
      </div>
      <button type="button" onclick="document.getElementById('${modalId}').remove(); document.body.style.overflow = ''; unsubscribeFromPush();" 
              style="width: 100%; padding: 14px; border: none; border-radius: 14px; background: linear-gradient(135deg, #ff4d4d, #ff3366); color: #fff; font-weight: 800; font-size: 14px; cursor: pointer;">
        Так, відписатись
      </button>
      <button type="button" onclick="document.getElementById('${modalId}').remove(); document.body.style.overflow = '';" 
              style="width: 100%; padding: 12px; margin-top: 8px; background: transparent; border: 1px solid rgba(255,255,255,0.15); border-radius: 14px; color: rgba(255,255,255,0.7); font-weight: 600; font-size: 13px; cursor: pointer;">
        Скасувати
      </button>
    </div>
  `;
  
  if (NX) nxWin(modal, '255,107,107', 'belloff');
  document.body.appendChild(modal);
  document.body.style.overflow = 'hidden';
}

// Инструкция для iPhone — как добавить на главный экран
function showIOSInstructions() {
  const modalId = 'push-ios-modal';
  const existing = document.getElementById(modalId);
  if (existing) existing.remove();
  
  const modal = document.createElement('div');
  modal.id = modalId;
  modal.className = 'custom-modal-overlay active';
  modal.onclick = (e) => { if (e.target.id === modalId) { modal.remove(); document.body.style.overflow = ''; } };
  
  modal.innerHTML = `
    <div class="custom-modal-box" onclick="event.stopPropagation()" style="max-width: 400px;">
      <div class="close-modal-btn" onclick="document.getElementById('${modalId}').remove(); document.body.style.overflow = '';">&times;</div>
      
      <div style="text-align: center; font-size: 50px; margin-bottom: 5px;">🍎</div>
      <h3 class="form-title" style="color: #38bdf8; margin-bottom: 15px;">Інструкція для iPhone</h3>
      
      <div style="font-size: 13px; color: rgba(255,255,255,0.85); line-height: 1.5; margin-bottom: 18px; text-align: center;">
        Через обмеження Apple, сповіщення на iPhone працюють <b style="color:#ffcc00;">тільки якщо</b> ви додасте сайт на головний екран:
      </div>
      
      <div style="background: rgba(0,0,0,0.3); border-radius: 14px; padding: 16px; margin-bottom: 15px; border: 1px solid rgba(56,189,248,0.2);">
        <div style="display: flex; flex-direction: column; gap: 14px; font-size: 13px; color: rgba(255,255,255,0.9); text-align: left;">
          
          <div style="display: flex; gap: 12px; align-items: flex-start;">
            <div style="background: linear-gradient(135deg, #38bdf8, #2a5298); color: #fff; width: 26px; height: 26px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 13px; flex-shrink: 0;">1</div>
            <div style="line-height: 1.4;">Відкрийте сайт у браузері <b>Safari</b> (не Chrome!)</div>
          </div>
          
          <div style="display: flex; gap: 12px; align-items: flex-start;">
            <div style="background: linear-gradient(135deg, #38bdf8, #2a5298); color: #fff; width: 26px; height: 26px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 13px; flex-shrink: 0;">2</div>
            <div style="line-height: 1.4;">Натисніть кнопку <b>«Поділитись»</b> внизу екрану <span style="display: inline-block; background: rgba(56,189,248,0.2); padding: 2px 6px; border-radius: 4px; font-family: monospace; font-size: 14px;">⬆</span></div>
          </div>
          
          <div style="display: flex; gap: 12px; align-items: flex-start;">
            <div style="background: linear-gradient(135deg, #38bdf8, #2a5298); color: #fff; width: 26px; height: 26px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 13px; flex-shrink: 0;">3</div>
            <div style="line-height: 1.4;">Прокрутіть і виберіть <b>«На екран Домой»</b> (Add to Home Screen)</div>
          </div>
          
          <div style="display: flex; gap: 12px; align-items: flex-start;">
            <div style="background: linear-gradient(135deg, #38bdf8, #2a5298); color: #fff; width: 26px; height: 26px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 13px; flex-shrink: 0;">4</div>
            <div style="line-height: 1.4;">Підтвердіть <b>«Додати»</b> — з'явиться іконка на екрані</div>
          </div>
          
          <div style="display: flex; gap: 12px; align-items: flex-start;">
            <div style="background: linear-gradient(135deg, #00ff9c, #00b8ff); color: #0b1d3a; width: 26px; height: 26px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 13px; flex-shrink: 0;">5</div>
            <div style="line-height: 1.4;"><b>Запустіть сайт з домашнього екрану</b> (не з Safari!) і знову натисніть «Сповіщення»</div>
          </div>
          
        </div>
      </div>
      
      <div style="font-size: 11px; color: rgba(255,255,255,0.5); line-height: 1.4; text-align: center; padding: 10px;">
        💡 Це обмеження Apple — у Android та десктопі усе працює одразу.
      </div>
      
      <button type="button" onclick="document.getElementById('${modalId}').remove(); document.body.style.overflow = '';" 
              style="width: 100%; padding: 14px; border: none; border-radius: 14px; background: linear-gradient(135deg, #38bdf8, #2a5298); color: #fff; font-weight: 800; font-size: 14px; cursor: pointer;">
        Зрозуміло 👌
      </button>
    </div>
  `;
  
  if (NX) nxWin(modal, NX_RGB['cab-push'], 'mobile');
  document.body.appendChild(modal);
  document.body.style.overflow = 'hidden';
}

// =========================================================================
// === КОНЕЦ PUSH-УВЕДОМЛЕНИЙ ===
// =========================================================================

// =========================================================================
// === ПОВІТРЯНА ТРИВОГА ===
// Дані — ukrainealarm.com через наш сервер (ключ API лише там): GET /api/alarm.
// Тривога в місті — коли її оголошено по області, у Кам'янському районі чи у Вільногірській громаді.
// Головна: у тиші — тонка зелена смужка над плитками, під час тривоги — червоне табло з таймером.
// В інших розділах під час тривоги — червона смужка під панеллю «Назад».
// Оновлюємо раз на 10 с і лише коли вкладка видима. Поки даних немає (ключ на сервері ще не додано) —
// на головній нічого не показуємо.
// =========================================================================
const ALARM_URL = 'https://vilnohirsk-blablacar-api-production-67d3.up.railway.app/api/alarm';
const ALARM_EVERY = 10 * 1000; // сервер дізнається про тривогу за секунди (вебхук ukrainealarm) — сайт показує її щонайпізніше за 10 с
const ALARM_STALE = 3 * 60 * 1000; // свіжих даних довше немає — показуємо «немає свіжих даних», а не «тихо»
const ALARM_TYPES = { AIR: 'Повітряна тривога', ARTILLERY: 'Загроза артобстрілу', URBAN_FIGHTS: 'Загроза вуличних боїв', CHEMICAL: 'Хімічна загроза', NUCLEAR: 'Радіаційна загроза', INFO: 'Інформаційне повідомлення', UNKNOWN: 'Тривога' };
const ALARM_SHORT = { AIR: 'тривога', ARTILLERY: 'загроза артобстрілу', URBAN_FIGHTS: 'вуличні бої', CHEMICAL: 'хімічна загроза', NUCLEAR: 'радіаційна загроза', INFO: 'повідомлення', UNKNOWN: 'тривога' };
const ALARM_SHIELD = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z"/></svg>';
const ALARM_SIREN = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 4a7 7 0 0 0-7 7v6H4v3h16v-3h-1v-6a7 7 0 0 0-7-7zm-1 3h2v6h-2V7zm0 7h2v2h-2v-2zM11 0h2v2.5h-2zM3.5 3.9l1.4-1.4 1.8 1.8-1.4 1.4zM17.3 4.3l1.8-1.8 1.4 1.4-1.8 1.8z"/></svg>';
let alarmData = null;   // остання відповідь сервера
let alarmOkAt = 0;      // коли її отримали (годинник пристрою)
let alarmOffset = 0;    // на скільки годинник сервера випереджає пристрій
let alarmBusy = false, alarmTicker = null;

const alarmNow = () => Date.now() + alarmOffset;
const ALARM_FMT = (() => { try { return new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }); } catch (e) { return null; } })();
// Київський час моменту ms: { ymd: '2026-12-05', hm: '14:05', hms: '14:05:09', day, month }
function alarmKyiv(ms) {
  const p = {};
  if (ALARM_FMT) ALARM_FMT.formatToParts(new Date(ms)).forEach(x => { p[x.type] = x.value; });
  else { const d = new Date(ms); p.year = d.getFullYear(); p.month = String(d.getMonth() + 1).padStart(2, '0'); p.day = String(d.getDate()).padStart(2, '0'); p.hour = String(d.getHours()).padStart(2, '0'); p.minute = String(d.getMinutes()).padStart(2, '0'); p.second = String(d.getSeconds()).padStart(2, '0'); }
  return { ymd: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}`, hms: `${p.hour}:${p.minute}:${p.second}`, day: +p.day, month: +p.month };
}
function alarmDur(ms) {
  const m = Math.max(0, Math.floor(ms / 60000));
  if (m < 1) return 'менше хвилини';
  const h = Math.floor(m / 60), r = m % 60;
  return h ? `${h} год${r ? ` ${r} хв` : ''}` : `${r} хв`;
}
const alarmFmt = (fmt, ms) => (fmt === 'clock' ? alarmClock(ms) : alarmDur(ms));
function alarmClock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), two = (n) => String(n).padStart(2, '0');
  return `${two(Math.floor(s / 3600))}:${two(Math.floor(s % 3600 / 60))}:${two(s % 60)}`;
}
// Живий відлік: <span data-al-since="ms" data-al-fmt="clock|dur"> — оновлює щосекундний таймер
function alarmLive(sinceMs, fmt) {
  return `<span data-al-since="${sinceMs}" data-al-fmt="${fmt}">${alarmFmt(fmt, alarmNow() - sinceMs)}</span>`;
}
function alarmTick() {
  const now = alarmNow();
  document.querySelectorAll('[data-al-since]').forEach(el => {
    const since = +el.dataset.alSince;
    if (!since) return;
    const txt = alarmFmt(el.dataset.alFmt, now - since);
    if (el.textContent !== txt) el.textContent = txt;
  });
}
function alarmTickerSync(on) {
  const want = on && !document.hidden;
  if (want && !alarmTicker) alarmTicker = setInterval(alarmTick, 1000);
  else if (!want && alarmTicker) { clearInterval(alarmTicker); alarmTicker = null; }
}

// Стан для показу: null — даних немає (ключ не додано, сервер ще стартує, ще не завантажилось)
function alarmView() {
  const d = alarmData;
  if (!d || !d.ok || !d.city) return null;
  const stale = !!d.stale || Date.now() - alarmOkAt > ALARM_STALE;
  const since = Date.parse(d.city.since);
  const levels = (d.city.where || []).map(w => w.level);
  return { d, stale, active: !!d.city.active && !stale, since: isFinite(since) ? since : null, types: d.city.types || [], levels };
}
const alarmTitle = (types) => ALARM_TYPES[types.includes('AIR') ? 'AIR' : types[0]] || 'Тривога';
const alarmShort = (types) => ALARM_SHORT[types.includes('AIR') ? 'AIR' : types[0]] || 'тривога';
function alarmWhere(levels, full) {
  if (levels.includes('oblast')) return full ? 'оголошено по всій Дніпропетровській області' : 'по всій області';
  if (levels.includes('raion')) return full ? "оголошено в Кам'янському районі" : "у Кам'янському районі";
  return full ? 'оголошено у Вільногірській громаді' : 'у громаді';
}

function renderAlarmHome(v) {
  const el = document.getElementById('th-alarm');
  if (!el) return;
  if (!v) { el.hidden = true; return; }
  let cls, html, label;
  if (v.stale) {
    const upd = v.d.updatedAt ? ` · оновлено о ${alarmKyiv(Date.parse(v.d.updatedAt)).hm}` : '';
    cls = 'th-alarm al-strip al-stale';
    html = `<span class="al-dot g"></span><span class="al-st-t">Тривога</span><span class="al-st-d">· немає свіжих даних${upd}</span><span class="al-go">›</span>`;
    label = 'Повітряна тривога: немає свіжих даних. Відкрити розділ';
  } else if (v.active) {
    cls = 'th-alarm al-board al-alarm';
    html = `<span class="al-bd-main"><span class="al-bd-cap">${ALARM_SIREN}<span>${escapeHTML(alarmShort(v.types))}${v.since ? ` з ${alarmKyiv(v.since).hm}` : ''}</span></span>`
      + `<span class="al-bd-num">${v.since ? alarmLive(v.since, 'clock') : 'ТРИВОГА'}</span>`
      + `<span class="al-bd-foot"><span>${alarmWhere(v.levels)} · в укриття!</span></span></span>`;
    label = `${alarmTitle(v.types)} ${alarmWhere(v.levels)}${v.since ? `, з ${alarmKyiv(v.since).hm}` : ''}. Відкрити розділ`;
  } else {
    cls = 'th-alarm al-strip al-calm';
    html = `<span class="al-dot"></span><span class="al-st-t">Тривоги немає</span><span class="al-st-d">· Вільногірська громада</span><span class="al-go">›</span>`;
    label = 'Повітряна тривога: у Вільногірській громаді тривоги немає. Відкрити розділ';
  }
  el.hidden = false;
  if (el.className !== cls) el.className = cls;
  if (el.dataset.v !== html) { el.dataset.v = html; el.innerHTML = html; }
  el.setAttribute('aria-label', label);
}

function renderAlarmBar(v) {
  const on = !!(v && v.active);
  document.documentElement.classList.toggle('alarm-on', on);
  const bar = document.getElementById('alarm-bar');
  if (!bar) return;
  if (!on) { bar.innerHTML = ''; return; }
  const html = `<span>${NX ? '<i class="nb-live"></i>' : '🔴'} ${escapeHTML(alarmTitle(v.types))}${v.since ? ` · ${alarmLive(v.since, 'dur')}` : ''} · пройдіть в укриття</span><span class="al-go">›</span>`;
  if (bar.dataset.v !== html) { bar.dataset.v = html; bar.innerHTML = html; }
}

// Поради: під час тривоги — розгорнуті, у спокої — згорнуті
const ALARM_HOWTO = ['Пройдіть до найближчого укриття. Якщо його немає — дотримуйтеся правила двох стін.', 'Тримайтеся подалі від вікон.', 'Візьміть документи, воду, телефон і павербанк.', 'Не знімайте й не публікуйте роботу ППО та місця влучань.', 'Залишайтеся в укритті до відбою.'];
function alarmHowtoHtml(now) {
  const li = ALARM_HOWTO.map(x => `<li>${x}</li>`).join('');
  return now
    ? `<div class="al-h">Що робити зараз</div><div class="al-card"><ul class="al-todo">${li}</ul></div>`
    : `<details class="al-howto"><summary>Що робити під час тривоги</summary><ul class="al-todo">${li}</ul></details>`;
}

// ── Укриття: data/ukryttia.yaml (адреси — із застосунку «Дія», «Мапа укриттів») ──
const ALARM_SHIELD_SM = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/></svg>';
const ALARM_TORCH_ICO = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 2h12v5l-3 4v11H9V11L6 7V2zm2 2v2.3l3 4V20h2v-9.7l3-4V4H8zm3 8h2v3h-2v-3z"/></svg>';
let alarmShelters = null;  // null — ще не завантажили, [] — порожньо
let alarmSheltersBusy = false, alarmSheltersTries = 0;
let alarmMe = null;        // { lat, lng } — місце людини (лише на пристрої, після «Найближче до мене»)
let alarmMeBusy = false;
async function alarmSheltersLoad() {
  if (alarmShelters || alarmSheltersBusy) return;
  if (typeof jsyaml === 'undefined') { if (alarmSheltersTries++ < 40) setTimeout(alarmSheltersLoad, 250); else { alarmShelters = []; renderAirAlarm(); } return; }
  alarmSheltersBusy = true;
  try {
    const res = await fetch('./data/ukryttia.yaml?v=' + Date.now(), { cache: 'no-store' });
    const d = res.ok ? (jsyaml.load(await res.text()) || {}) : {};
    alarmShelters = (Array.isArray(d.shelters) ? d.shelters : [])
      .filter(x => x && x.show !== false && x.name && isFinite(parseFloat(x.lat)) && isFinite(parseFloat(x.lng)))
      .map(x => ({ name: String(x.name).slice(0, 120), type: String(x.type || '').slice(0, 60), address: String(x.address || '').slice(0, 160),
        lat: parseFloat(x.lat), lng: parseFloat(x.lng), capacity: Math.max(0, parseInt(x.capacity, 10) || 0), note: String(x.note || '').slice(0, 160) }));
  } catch (e) {
    alarmShelters = []; logSectionError('укриття', e);
  } finally {
    alarmSheltersBusy = false;
  }
  renderAirAlarm();
}
function alarmDistM(a, b) { // відстань по прямій, м
  const R = 6371000, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const alarmDistTxt = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} м` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',')} км`);
const alarmRoute = (s) => `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}&travelmode=walking`;
function alarmSheltersHtml() {
  const head = '<div class="al-h">Укриття</div>';
  if (alarmShelters === null) return `${head}<div class="al-card"><div class="al-row"><span>Завантаження…</span></div></div>`;
  if (!alarmShelters.length) {
    return `${head}<div class="al-card al-diia">${ALARM_SHIELD_SM}<div><b>Найближче укриття — у застосунку «Дія»</b>`
      + '<span>Розділ «Незламність» → «Мапа укриттів»: адреса, вид укриття, фото й маршрут.</span>'
      + '<span class="al-diia-s">Перелік укриттів Вільногірська з’явиться тут найближчим часом.</span></div></div>';
  }
  const list = alarmShelters.map(x => Object.assign({ dist: alarmMe ? alarmDistM(alarmMe, x) : null }, x));
  if (alarmMe) list.sort((a, b) => a.dist - b.dist);
  const near = navigator.geolocation
    ? `<button type="button" class="al-near" onclick="alarmNearMe(event)"${alarmMeBusy ? ' disabled' : ''}>${alarmMeBusy ? 'Визначаємо ваше місце…' : alarmMe ? 'Оновити моє місце' : 'Найближче до мене'}</button>` : '';
  const rows = list.map((x, i) => `<div class="al-sh${alarmMe && i === 0 ? ' al-sh-near' : ''}"><div class="al-sh-i">${ALARM_SHIELD_SM}</div><div class="al-sh-b">`
    + `<b>${escapeHTML(x.name)}</b>${alarmMe && i === 0 ? '<em>найближче</em>' : ''}`
    + `<span>${[x.type, x.address].filter(Boolean).map(escapeHTML).join(' · ')}</span>`
    + `${x.dist != null || x.capacity || x.note ? `<span class="al-sh-m">${[x.dist != null ? `<b>${alarmDistTxt(x.dist)}</b> від вас` : '', x.capacity ? `до ${x.capacity} осіб` : '', escapeHTML(x.note)].filter(Boolean).join(' · ')}</span>` : ''}`
    + `</div><a class="al-sh-go" href="${alarmRoute(x)}" target="_blank" rel="noopener">Маршрут</a></div>`).join('');
  return `${head}<div class="al-card al-shl">${near}${rows}</div><div class="al-src">Адреси — із застосунку «Дія» («Мапа укриттів»). Ваше місце нікуди не передається.</div>`;
}
function alarmNearMe(ev) {
  if (ev) ev.stopPropagation();
  if (!navigator.geolocation || alarmMeBusy) return;
  alarmMeBusy = true; renderAirAlarm();
  navigator.geolocation.getCurrentPosition((p) => {
    alarmMeBusy = false;
    alarmMe = { lat: p.coords.latitude, lng: p.coords.longitude };
    renderAirAlarm();
  }, (e) => {
    alarmMeBusy = false; renderAirAlarm();
    showToast(e && e.code === 1 ? '📍 Дозвольте сайту бачити ваше місце — тоді покажемо найближче укриття' : '📍 Не вдалося визначити місце. Спробуйте ще раз', 'info');
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
}

// ── Ліхтарик: білий екран (у темному укритті), SOS, спалах телефону, де можна ──
// SOS: · · · — — — · · · (коротко 0,2 с, довго 0,6 с; між літерами 0,6 с, між повторами 1,4 с). Не частіше 3 спалахів на секунду.
const ALARM_SOS = [200, 200, 200, 200, 200, 600, 600, 200, 600, 200, 600, 600, 200, 200, 200, 200, 200, 1400];
let alarmTorch = null; // { el, sos, track, flash, wake }
function alarmTorchIsOpen() { return !!alarmTorch; }
function alarmTorchOpen(ev) {
  if (ev) ev.stopPropagation();
  if (alarmTorch) return;
  const flash = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && /Android/i.test(navigator.userAgent);
  const el = document.createElement('div');
  el.className = 'al-torch';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Ліхтарик');
  el.innerHTML = '<div class="al-tc-top"><span>Ліхтарик</span><button type="button" class="al-tc-x" data-t="off" aria-label="Вимкнути ліхтарик">✕</button></div>'
    + '<div class="al-tc-mid">Екран світить на повну.<br>Додайте яскравість телефону до максимуму.</div>'
    + '<div class="al-tc-btns"><button type="button" data-t="sos" aria-pressed="false">SOS</button>'
    + (flash ? '<button type="button" data-t="flash" aria-pressed="false">Спалах телефону</button>' : '')
    + '<button type="button" data-t="off">Вимкнути</button></div>';
  el.addEventListener('click', (e) => {
    e.stopPropagation(); // інакше загальний обробник кліків закрив би під ліхтариком розділ (клік «поза шторкою»)
    const b = e.target.closest('[data-t]');
    if (!b) return;
    if (b.dataset.t === 'off') alarmTorchClose(); else if (b.dataset.t === 'sos') alarmTorchSos(b); else alarmTorchFlash(b);
  });
  document.body.appendChild(el);
  alarmTorch = { el, sos: 0, track: null, flash: false, wake: null };
  document.documentElement.classList.add('al-torch-open');
  try { history.pushState({ torch: 1 }, ''); } catch (e) {} // «Назад» вимикає ліхтарик
  alarmTorchWake();
  const first = el.querySelector('[data-t="sos"]'); if (first) first.focus();
}
function alarmTorchClose(fromHistory) {
  if (!alarmTorch) return;
  if (!fromHistory && history.state && history.state.torch) { history.back(); return; } // закриє обробник popstate
  const t = alarmTorch; alarmTorch = null;
  clearTimeout(t.sos);
  if (t.track) { try { t.track.stop(); } catch (e) {} }
  if (t.wake) { try { t.wake.release(); } catch (e) {} }
  t.el.remove();
  document.documentElement.classList.remove('al-torch-open');
}
async function alarmTorchWake() { // екран не гасне, поки світить ліхтарик
  try { if (alarmTorch && !alarmTorch.wake && navigator.wakeLock) { const t = alarmTorch; t.wake = await navigator.wakeLock.request('screen'); t.wake.addEventListener('release', () => { t.wake = null; }); } } catch (e) {}
}
function alarmTorchLight(on) {
  const t = alarmTorch;
  if (!t) return;
  t.el.classList.toggle('dark', !on);
  if (t.track && t.flash) { try { t.track.applyConstraints({ advanced: [{ torch: on }] }).catch(() => {}); } catch (e) {} }
}
function alarmTorchSos(btn) {
  const t = alarmTorch;
  if (!t) return;
  const on = !t.sos;
  btn.setAttribute('aria-pressed', String(on)); btn.classList.toggle('on', on);
  if (!on) { clearTimeout(t.sos); t.sos = 0; alarmTorchLight(true); return; }
  let i = 0;
  const step = () => { if (alarmTorch !== t) return; alarmTorchLight(i % 2 === 0); t.sos = setTimeout(step, ALARM_SOS[i]); i = (i + 1) % ALARM_SOS.length; };
  step();
}
async function alarmTorchFlash(btn) {
  const t = alarmTorch;
  if (!t) return;
  if (t.track) { try { t.track.stop(); } catch (e) {} t.track = null; t.flash = false; btn.setAttribute('aria-pressed', 'false'); btn.classList.remove('on'); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } });
    const track = stream.getVideoTracks()[0];
    const caps = track && track.getCapabilities ? track.getCapabilities() : {};
    if (!caps.torch) { stream.getTracks().forEach(x => x.stop()); throw new Error('no torch'); }
    await track.applyConstraints({ advanced: [{ torch: true }] });
    if (alarmTorch !== t) { track.stop(); return; }
    t.track = track; t.flash = true;
    btn.setAttribute('aria-pressed', 'true'); btn.classList.add('on');
  } catch (e) {
    btn.hidden = true;
    showToast('🔦 Спалах цього телефону сайт увімкнути не може — світить екран', 'info');
  }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && alarmTorch) alarmTorchWake(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && alarmTorch) alarmTorchClose(); });

// Розділ: шапка (стан у громаді) · укриття, ліхтарик, поради
function alarmSecBox(box) {
  if (!box.querySelector('.al-top')) box.innerHTML = '<div class="al-top"></div><div class="al-rest"></div>';
  return { top: box.querySelector('.al-top'), rest: box.querySelector('.al-rest') };
}
function alarmPut(el, html) {
  if (el.dataset.v === html) return;
  const open = !!el.querySelector('details.al-howto[open]'); // розгорнуті поради не згортаємо при оновленні
  el.dataset.v = html; el.innerHTML = html;
  if (open) { const det = el.querySelector('details.al-howto'); if (det) det.open = true; }
}
function renderAlarmSection(v) {
  const box = document.getElementById('air-alarm-body');
  if (!box) return;
  const { top, rest } = alarmSecBox(box);
  const d = alarmData;
  const active = !!(v && v.d.city.active);
  let topHtml;
  if (!v) {
    const msg = !d ? 'Завантаження…' : d.configured === false
      ? 'Розділ налаштовується: дані про тривоги з’являться найближчим часом.'
      : 'Не вдалося отримати дані про тривоги. Спробуємо ще раз за кілька секунд.';
    topHtml = `<div class="empty-msg">${msg}</div>`;
  } else {
    const parts = [];
    if (v.stale) parts.push(`<div class="al-warn">${nxI('⚠️', 'alert')} Немає свіжих даних про тривогу${v.d.updatedAt ? ` — останнє оновлення о ${alarmKyiv(Date.parse(v.d.updatedAt)).hm}` : ''}. Орієнтуйтеся на сирену й офіційні застосунки.</div>`);
    if (active) {
      const others = v.types.filter(t => t !== (v.types.includes('AIR') ? 'AIR' : v.types[0])).map(t => `<span>також: ${escapeHTML((ALARM_TYPES[t] || 'тривога').toLowerCase())}</span>`).join('');
      parts.push(`<div class="al-hero al-alarm"><div class="al-hero-ico">${ALARM_SIREN}</div><div class="al-hero-t">${escapeHTML(alarmTitle(v.types))}</div><div class="al-hero-s">Вільногірська громада</div>`
        + (v.since ? `<div class="al-hero-timer">${alarmLive(v.since, 'clock')}</div>` : '')
        + `<div class="al-hero-f">${v.since ? `з ${alarmKyiv(v.since).hm} · ` : ''}${alarmWhere(v.levels, true)}</div>${others ? `<div class="al-hero-x">${others}</div>` : ''}<div class="al-shelter">Пройдіть в укриття</div></div>`);
    } else {
      parts.push(`<div class="al-hero al-calm"><div class="al-hero-ico">${ALARM_SHIELD}</div><div class="al-hero-t">Тривоги немає</div><div class="al-hero-s">Вільногірська громада</div></div>`);
    }
    topHtml = parts.join('');
  }
  alarmPut(top, topHtml);
  const restHtml = alarmSheltersHtml()
    + `<button type="button" class="al-tool" onclick="alarmTorchOpen(event)"><span class="al-tool-i">${ALARM_TORCH_ICO}</span><span class="al-tool-t"><b>Ліхтарик</b><small>Екран світить білим · сигнал SOS</small></span><span class="al-go">›</span></button>`
    + alarmHowtoHtml(active)
    + `<div class="al-src">${v && v.d.updatedAt ? `Дані про тривоги: ukrainealarm.com · оновлено о ${alarmKyiv(Date.parse(v.d.updatedAt)).hms}<br>` : ''}Інформація довідкова — головне сигнал сирени</div>`;
  alarmPut(rest, restHtml);
  if (document.getElementById('air-alarm').classList.contains('active')) alarmSheltersLoad();
}

function renderAirAlarm() {
  const v = alarmView();
  renderAlarmHome(v);
  renderAlarmBar(v);
  const sec = document.getElementById('air-alarm');
  if (sec && sec.classList.contains('active')) renderAlarmSection(v);
  alarmTickerSync(!!(v && v.active));
}

async function loadAirAlarm(force) {
  if (alarmBusy || (document.hidden && !force)) return;
  alarmBusy = true;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(ALARM_URL, { cache: 'no-store', signal: ctrl.signal });
    const d = await r.json();
    if (d && typeof d === 'object') {
      alarmData = d;
      alarmOkAt = Date.now();
      const st = Date.parse(d.serverTime);
      if (isFinite(st)) alarmOffset = st - Date.now();
    }
  } catch (e) {
    // Мережа чи сервер — лишаємо попередні дані; якщо це затягнеться, renderAirAlarm покаже «немає свіжих даних»
  } finally {
    clearTimeout(timer);
    alarmBusy = false;
  }
  renderAirAlarm();
}

function openAlarmSection(ev) {
  openTileSection('air-alarm', 'alert', ev);
  renderAirAlarm();
  loadAirAlarm(true);
  alarmSheltersLoad();
}

function initAirAlarm() {
  // Поки вкладка видима, Firebase push у систему не показує — віддає його сторінці: тоді одразу оновлюємо тривогу
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => {
    const d = (e && e.data) || {};
    if (d.isFirebaseMessaging && d.messageType === 'push-received') loadAirAlarm(true);
  });
  loadAirAlarm(true);
  setInterval(() => loadAirAlarm(), ALARM_EVERY);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { alarmTickerSync(false); return; }
    renderAirAlarm(); // таймер і «немає свіжих даних» — одразу, ще до нового завантаження
    loadAirAlarm(true);
  });
}

// =========================================================================
// === СПОВІЩЕННЯ ВІДКРИВАЄ СВІЙ РОЗДІЛ (23.12.2026) ===
// Посилання у сповіщенні — vilnohirsk.online/#<тема> (ставить Push.gs; теми — PUSH_CATEGORIES), про тривогу — /#air-alarm
// (Alarm.gs), «Відповідь техпідтримки» — /?cab=support (Support.gs). Ті самі адреси працюють і з дописів.
// Тема → [вкладка, група, чим оновити]: сайт міг стояти відкритим ще з ранку, тож дані розділу беремо свіжі.
// =========================================================================
const PUSH_GO = {
  'air-alarm': ['air-alarm', 'alert', openAlarmSection], svitlo: pushSvitlo, fuel: pushFuel,
  communal: ['alert-feed', 'alert', loadAlerts], news: ['alert-feed', 'alert', loadAlerts], smittya: ['garbage-tab', 'market', loadGarbageData],
  volunteers: ['alert-volunteers', 'alert', loadVolunteersData], phoenix: ['alert-phoenix', 'alert', loadPhoenixData],
  events: ['alert-events', 'alert', loadEventsData], gallery: ['alert-gallery', 'alert', loadGalleryData], promos: ['alert-promos', 'alert', loadPromosData],
  trains: ['trains', 'schedule', loadTrainsData], train_delays: ['trains', 'schedule', loadDelaysData], buses: ['buses', 'schedule', loadBusesData],
  long_trains: ['long-trains', 'schedule', loadLongTrainsData], blablacar: ['blablacar', 'schedule', loadBlaBlaCarData],
  estate: ['estate-tab', 'market', loadEstateData], shopping: ['shopping-tab', 'market', loadShopsData], flea: ['flea-market-tab', 'market', loadFleaMarketData],
  jobs: ['jobs-tab', 'market', loadJobsData], lost: ['lost-found-tab', 'market', loadLostFoundData],
  utilities: ['utilities-tab', 'market', () => kuOpen()] // не тема, а нагадування про показання лічильників (Notify.gs)
};
const PAGE_LINK = location.href; // з якою адресою відкрили сторінку: #тему й ?cab= далі з неї прибираємо
let pushCame = false; // сайт відкрили сповіщенням (або посиланням на розділ)
let pushWait = '';    // тема, дані якої ще вантажаться, щоб відкрити її вікно

function pushTopic(link) {
  try {
    const u = new URL(link, location.href), t = u.searchParams.get('cab') === 'support' ? 'support' : u.hash.slice(1);
    return t === 'support' || Object.prototype.hasOwnProperty.call(PUSH_GO, t) ? t : '';
  } catch (e) { return ''; }
}
// fresh — сторінка щойно відкрилась за цим посиланням: дані розділів уже вантажаться
function pushGo(topic, fresh) {
  const root = document.documentElement, go = PUSH_GO[topic];
  if (topic === 'support') {
    if (root.classList.contains('cabinet-open') && cabView === 'support') cabSupAuto(); // листування вже відкрите: недописану відповідь не чіпаємо
    else { openCabinet(); cabShowView('support'); }
    return;
  }
  if (!go) return;
  const photo = document.querySelector('.image-modal.active');
  if (photo) photo.classList.remove('active');
  if (typeof go === 'function') { // вікно поверх усього
    pushWait = topic;
    go(fresh).catch(e => logSectionError('перехід зі сповіщення', e)).then(() => { pushWait = ''; });
    return;
  }
  // Вікна, які лише читають, закриваємо — розділ відкрився б під ними. Форму оголошення лишаємо: набраний текст пропав би
  if (typeof ogHide === 'function') ogHide(true);
  closeSvitloModal(true); closeFuelModal();
  ['daily-zsu-modal', 'donate-modal'].forEach(id => closeModalForm(null, id));
  if (fmPop) { fmNext.push(() => pushGo(topic, fresh)); return; } // спершу знімається крок закритого вікна
  if (root.classList.contains('cabinet-open')) closeTileSection(true);
  secFresh(go[0]); // рубрика, обрана раніше, сховала б нове оголошення
  openTileSection(go[0], go[1]);
  if (fresh && topic !== 'air-alarm') return;
  Object.keys(memoryDataCache).forEach(k => { memoryDataCache[k].time = 0; }); // наступні запити — свіжі, а старе лишається про запас
  go[2]();
}
// Чекаємо, поки дані завантажаться (на повільному інтернеті — до 15 секунд)
async function pushReady(has) { for (let i = 0; i < 60 && !has(); i++) await sleep(250); }
// Графік світла: спершу свіжі дані, потім вікно — інакше відкрився б той, що лежав на сторінці
async function pushSvitlo(fresh) {
  if (!SV_NEW) closeSvitloModal();
  if (!fresh) await loadSvitloData();
  await pushReady(() => currentSvitloData);
  if (!SV_NEW || !document.getElementById('svitlo-modal')) tileAction('svitlo'); // відкрите — вже показує свіжий
  // Сповіщення — про найсвіжіший графік: якщо він на завтра, одразу «Завтра», навіть коли людина його вже бачила.
  // Її черги в ньому ще немає — лишається «Сьогодні», як і в самому вікні
  const next = svitloNextData();
  if (next && document.getElementById('sv-body') && (svitloMyQueue(next) || !svitloMyQueue(svitloTodayData()))) { svitloModalDay = 'next'; renderSvitloModal(); }
}
// Ціни на пальне: на новій головній їх немає, лише в цьому вікні
async function pushFuel() {
  await loadFuelData();
  await pushReady(() => currentFuelData);
  openFuelModal();
}
// Тема в адресі: прибираємо, щоб оновлення сторінки не відкривало розділ знову, і відкриваємо
function pushFromAddress(fresh) {
  const topic = pushTopic(location.href);
  if (!topic || topic === 'support') return; // ?cab=support при відкритті сторінки — cabDeepLink
  try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {}
  setTimeout(() => pushGo(topic, fresh), 0);
}
function initPushGo() {
  let echo = pushTopic(PAGE_LINK) ? Date.now() : 0;
  pushCame = !!echo;
  pushFromAddress(true);
  window.addEventListener('hashchange', () => pushFromAddress(false));
  // Сайт уже відкритий: клік по сповіщенню лише перемикає на його вкладку (так робить Firebase) і надсилає їй посилання
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => {
    const d = (e && e.data) || {};
    if (!d.isFirebaseMessaging || d.messageType !== 'notification-clicked') return;
    // Адреса буває у fcmOptions.link, а буває лише в notification.click_action — Firebase і сам дивиться обидва поля
    const link = String((d.fcmOptions && d.fcmOptions.link) || (d.notification && d.notification.click_action) || ''), was = echo;
    echo = 0;
    // Нову вкладку Firebase відкриває за посиланням сам, а за 3 с надсилає його ще й сюди — розділ уже відкрито
    if (link === PAGE_LINK && Date.now() - was < 15000) return;
    pushGo(pushTopic(link));
  });
}

const initApp = () => {
  applyMaintenance();
  initTileHome();
  initAirAlarm();
  initPushGo();
  initLtDelays();
  // Стара головна (дата й час, погода, курси валют, ціни на пальне) у новому дизайні схована — їх не вантажимо
  loadAlerts(); loadDelaysData(); loadSvitloData();
  setTimeout(() => { loadTrainsData(); loadLongTrainsData(); loadBusesData(); loadEventsData(); loadTickerData(); }, 100);
  setTimeout(() => { 
      loadPromosData(); loadShopsData(); loadFleaMarketData(); loadEstateData(); loadLostFoundData(); loadBlaBlaCarData(); loadJobsData(); loadPhonebookData(); loadGarbageData(); loadGalleryData(); loadVolunteersData(); loadPhoenixData();
      setTimeout(showDailyVolunteerAlert, 1500); 
  }, 600);
  
  // Разнесённые интервалы автообновления вместо одного большого
  setInterval(refreshGroupA, 2 * 60 * 1000);  // каждые 2 минуты — важное
  setInterval(refreshGroupB, 5 * 60 * 1000);  // каждые 5 минут — основное
  setInterval(refreshGroupC, 8 * 60 * 1000);  // каждые 8 минут — редкое
  setInterval(svitloTick, 30 * 1000);          // світло своєї черги: «через …» без нового завантаження
  setInterval(() => { if (!document.hidden) (TR_NEW ? trRender : renderTrainsTile)(); }, 30 * 1000); // плитка «Електрички»: «через … хв»
  
  // Слежение за видимостью страницы — не обновляем фоновую вкладку
  document.addEventListener('visibilitychange', () => {
      isPageVisible = !document.hidden;
      // Если пользователь вернулся на вкладку после долгого отсутствия — обновляем сразу
      if (isPageVisible) {
          svitloTick(); // відлік на смузі світла — одразу, ще до нового завантаження графіка
          if (TR_NEW) trRender(); // те саме для електричок: «через … хв», «вже пішла»
          refreshGroupA();
      }
  });
  
  document.querySelectorAll('.form-input').forEach(input => { input.addEventListener('focus', function() { setTimeout(() => { this.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 300); }); });

  setupScrollHints();

  // === PUSH-УВЕДОМЛЕНИЯ: инициализация состояния кнопки ===
  setTimeout(() => {
    updatePushButtonState();
    pushInTurn(migratePushTopics);
    pushQueueSync(); // черга світла — на сервер (уже підписаним; далі — раз на тиждень і при зміні черги)
    // Регистрируем единый Service Worker для всех: даёт PWA активный SW
    // и мигрирует старые регистрации firebase-messaging-sw.js на /sw.js
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, 1000);
};

if (typeof rbJoin === 'function') rbJoin(); // розділ «Робота» (js/robota.js) — до запуску: сайт може одразу відкрити його зі сповіщення
if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', initApp); } else { initApp(); }

// === Service Worker: единый /sw.js (PWA-заглушка + Firebase push). ===
// Регистрируется для всех при старте; firebase-messaging-sw.js оставлен
// тонкой обёрткой (importScripts('/sw.js')) для старых регистраций.


// =========================================================================
// === ДОСТУПНІСТЬ ===
// Більшість клікабельних елементів сайту — це <div> і <span> з onclick.
// Мишею й пальцем вони працюють, але скрінрідер не знає, що це кнопка,
// а з клавіатури до них узагалі не дістатись. Проставляємо роль і фокус
// автоматично: і для розмітки з index.html, і для карток, які будує JS.
// Вигляд не змінюється — обведення фокуса браузер малює лише тим,
// хто ходить сайтом з клавіатури.
// =========================================================================
const A11Y_NATIVE = { BUTTON: 1, A: 1, INPUT: 1, SELECT: 1, TEXTAREA: 1, LABEL: 1 };
function markClickableElements(root) {
  let nodes;
  try { nodes = (root || document).querySelectorAll('[onclick]:not([data-a11y])'); } catch (e) { return; }
  for (let i = 0; i < nodes.length; i++) {
    const el = nodes[i];
    el.setAttribute('data-a11y', '1'); // щоб не проходити той самий елемент двічі
    if (A11Y_NATIVE[el.tagName]) continue; // у кнопок і посилань усе це вже є
    if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
  }
}

// Enter і Пробіл на такому елементі = звичайний клік
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
  const el = document.activeElement;
  if (!el || el.getAttribute('role') !== 'button' || A11Y_NATIVE[el.tagName]) return;
  e.preventDefault();
  el.click();
});

// Картки розділів з'являються вже після завантаження, тому стежимо за DOM.
// Обхід відкладаємо на 400 мс, щоб не бігати по дереву на кожну дрібну зміну.
let a11yTimer = null;
function scheduleA11ySweep() {
  if (a11yTimer) return;
  a11yTimer = setTimeout(function () { a11yTimer = null; markClickableElements(); }, 400);
}
if (typeof MutationObserver !== 'undefined') {
  // Годинник щосекунди замінює текстовий вузол — це теж зміна списку дітей.
  // Реагуємо лише коли додано справжній елемент, інакше обхід крутився щосекунди даремно.
  new MutationObserver(function (muts) {
    for (let i = 0; i < muts.length; i++) {
      const added = muts[i].addedNodes;
      for (let j = 0; j < added.length; j++) {
        if (added[j].nodeType === 1) { scheduleA11ySweep(); return; }
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
}
markClickableElements();
