// Розділи неоном (23.12.2026 — «переделай все раздели внутри разделов… также с неоновыми подсветами»; для всіх того ж дня):
// темно-сині картки з рамкою й сяйвом кольору розділу, тонкі світні значки замість емодзі, більший текст.
// Файл стоїть після ogoloshennya.js (звідти значки, телефони й вікно для читання) і перед app.js: той бачить (NX),
// що шаблони на місці, і малює розділи ними. Вигляд — css/rozdily.css. Не завантажився файл чи старий браузер його
// не зрозумів — app.js знімає клас html.neon і показує розділи по-старому.

function nxOn() { return typeof OG_ICONS !== 'undefined' && document.documentElement.classList.contains('neon'); }

if (typeof OG_ICONS !== 'undefined') Object.assign(OG_ICONS, {
  train: 'M7.4 3.8h9.2a2.4 2.4 0 0 1 2.4 2.4v8.4a2.600 2.600 0 0 1-2.600 2.600H7.600A2.600 2.600 0 0 1 5 14.600V6.200a2.400 2.400 0 0 1 2.400-2.400zM5 10.800h14M12 3.800v7M8.500 14v.01M15.500 14v.01M8.400 17.200l-2 3.200M15.600 17.200l2 3.200',
  bus: 'M7 3.800h10a2 2 0 0 1 2 2v11.400H5V5.800a2 2 0 0 1 2-2zM5 12h14M8.200 14.700v.01M15.800 14.700v.01M7.400 17.200v2.600M16.600 17.200v2.600M2.800 7.800v3M21.200 7.800v3',
  car: 'M4.600 11.800 6.200 7a2 2 0 0 1 1.900-1.400h7.800A2 2 0 0 1 17.800 7l1.600 4.800M5 11.800h14a1.600 1.600 0 0 1 1.600 1.600v4H3.400v-4A1.600 1.600 0 0 1 5 11.800zM6 17.400v2M18 17.400v2M7 14.600v.01M17 14.600v.01',
  user: 'M12 4a3.900 3.900 0 1 0 0 7.800A3.900 3.900 0 0 0 12 4zM4.600 20.200c.4-3.900 3.400-6 7.400-6s7 2.100 7.400 6',
  search: 'M10.700 4.200a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500 20 20',
  alert: 'M12 4.200 21 19.600H3zM12 10v4.200M12 16.900v.01',
  wrench: 'M14.700 6.300a1 1 0 0 0 0 1.400l1.600 1.600a1 1 0 0 0 1.400 0l3.770-3.770a6 6 0 0 1-7.940 7.940l-6.910 6.910a2.120 2.120 0 0 1-3-3l6.910-6.910a6 6 0 0 1 7.940-7.940l-3.760 3.760z',
  news: 'M7.200 4.200h12.600v13.400a2.200 2.200 0 0 1-2.200 2.200H5.400a2.200 2.200 0 0 1-2.200-2.200V9.400h4M7.200 4.200v13.400a2 2 0 0 1-2 2M10.600 7.800h5.800v3.400h-5.800zM10.600 14.400h5.800',
  lock: 'M6.200 10.800h11.600v9.200H6.200zM8.600 10.800V8a3.400 3.400 0 0 1 6.800 0v2.800',
  plus: 'M12 5v14M5 12h14',
  down: 'm5.500 9 6.500 6.500L18.500 9',
  heart: 'M12 20 4.800 12.900a4.600 4.600 0 0 1 6.500-6.500l.7.700.7-.7a4.600 4.600 0 0 1 6.500 6.500z',
  copy: 'M9 9h10.600v11H9zM6 15H4.400V4H15v2',
  ticket: 'M3 9.200V6.400h18v2.800a2.800 2.800 0 0 0 0 5.600v2.800H3v-2.800a2.800 2.800 0 0 0 0-5.600zM14 6.600v2M14 11v2M14 15.400v2',
  refresh: 'M20 11.300A8 8 0 0 0 5.400 7.600L3.600 9.800M3.600 5v4.800h4.800M4 12.700a8 8 0 0 0 14.600 3.700l1.800-2.200M20.400 19v-4.800h-4.800',
  signal: 'M2.800 9.200a14 14 0 0 1 18.400 0M6 12.600a9 9 0 0 1 12 0M9 15.900a4.600 4.600 0 0 1 6 0M12 19.200v.01',
  chat: 'M4 5h16v11h-8.400L7.400 19.800V16H4z',
  flag: 'M6 20.600V3.800M6 4.600h12.200l-2.600 4 2.600 4H6',
  info: 'M12 3.400a8.600 8.600 0 1 0 0 17.200 8.600 8.600 0 0 0 0-17.200zM12 11v5.200M12 7.700v.01',
  check: 'm4.800 12.600 4.700 4.700L19.200 7.200',
  bulb: 'M9.200 17.400h5.600M10 20.600h4M8.900 14.600a6 6 0 1 1 6.200 0c-.5.400-.7 1-.7 1.600v1.200H9.600v-1.200c0-.6-.2-1.200-.7-1.600z',
  help: 'M12 3.4a8.6 8.6 0 1 0 0 17.2 8.6 8.6 0 0 0 0-17.2zM9.5 9.7a2.5 2.5 0 1 1 3.7 2.2c-.8.4-1.2.9-1.2 1.8M12 16.6v.01',
  store: 'M4.6 11v9h14.8v-9M3.4 8.6 5.2 4h13.6l1.8 4.6a2.9 2.9 0 0 1-5.7.3 2.9 2.9 0 0 1-5.8 0 2.9 2.9 0 0 1-5.7-.3zM10 20v-5h4v5',
  horn: 'M4 10v4h3.4l8.6 4.4V5.600L7.400 10zM8 14.200l1.400 5.200h2.400l-1.300-4M18.800 9.400a3.600 3.600 0 0 1 0 5.200',
  send: 'M20.4 4 3.600 10.600l5.600 2.300zM20.400 4 17 19.200l-7.800-6.300v5.600l2.900-3.300',
  mute: 'M4 5h16v11h-8.4L7.4 19.800V16H4zM8.400 7.900l7.200 5.200',
  belloff: 'M4.600 4.600l14.800 14.800M9.300 5.300A5.400 5.400 0 0 1 17.400 10c0 2 .3 3.400.8 4.500M6.900 8.200A5.400 5.400 0 0 0 6.600 10c0 4.600-2 6-2 6h11M10.200 19.200a2 2 0 0 0 3.600 0',
  mobile: 'M7.600 3.400h8.800A1.600 1.600 0 0 1 18 5v14a1.600 1.600 0 0 1-1.600 1.600H7.600A1.600 1.600 0 0 1 6 19V5a1.600 1.600 0 0 1 1.600-1.600zM10.600 17.600h2.800',
  share: 'M12 3.600v10.800M8.400 7 12 3.400 15.600 7M8 10.400H5.600v10h12.800v-10H16',
  siren: 'M7 17.400v-5a5 5 0 0 1 10 0v5M4.800 20.400h14.400v-3H4.800zM12 3.200v1.600M4.900 6l1.200 1.200M19.100 6l-1.200 1.200M2.800 11.600h1.600M19.600 11.600h1.600',
  fuel: 'M5 20.400V5.600a1.800 1.800 0 0 1 1.800-1.800h5.400A1.800 1.800 0 0 1 14 5.600v14.800M3.600 20.400h11.800M7.400 7.200h4.200v3.600H7.400zM14 11.600h1.800a1.800 1.800 0 0 1 1.800 1.800v3a1.500 1.500 0 0 0 3 0V9.200l-3-3',
  bin: 'M4.600 6.800h14.800M9.400 6.800V4.400h5.200v2.400M6.600 6.800l.9 13.200h9l.9-13.200M10.200 10.600v5.600M13.800 10.600v5.600'
});

// Колір розділу: шапка, перемикач частин, картки. «Тривога» міняє його сама (червоний чи зелений)
const NX_RGB = {
  trains: '56,189,248', 'long-trains': '180,140,255', buses: '255,204,0', blablacar: '0,255,156', 'problems-tab': '255,138,61', 'map-tab': '120,220,120',
  'alert-feed': '255,213,74', 'garbage-tab': '255,204,0', 'utilities-tab': '64,190,255', 'alert-volunteers': '56,189,248', 'alert-phoenix': '255,77,77', 'air-alarm': '46,229,157',
  'estate-tab': '255,77,121', 'flea-market-tab': '56,189,248', 'lost-found-tab': '0,255,234', 'jobs-tab': '224,86,253', 'shopping-tab': '0,255,156', 'alert-promos': '255,159,67',
  'alert-events': '255,77,121', 'alert-gallery': '180,140,255', 'city-guide-tab': '255,159,67', cabinet: '110,190,255', 'cab-push': '255,204,0', 'cab-ads': '0,255,156', 'cab-fav': '255,213,74', 'cab-me': '180,140,255', 'cab-support': '0,229,255', 'cab-mytrains': '56,189,248', support: '46,229,157', donate: '255,77,121'
};
// Бета (27.12.2026: «для каждого раздела свой уникальный неоподсветку чтобы не повторялась»): кожен розділ і кожна його частина
// світяться своїм кольором, жоден не повторюється. Плитки головної — ті самі кольори в css/neon.css (html.beta-mode).
// Кольори стану (тривога, «світла немає», затримки, помилки) — не розділи, вони лишаються
const NX_OWN = document.documentElement.classList.contains('beta-mode');
if (NX_OWN) Object.assign(NX_RGB, {
  blablacar: '43,255,126', 'alert-feed': '255,243,80', 'utilities-tab': '255,191,160', 'alert-volunteers': '91,141,255', 'shopping-tab': '166,242,48', 'alert-events': '255,79,168', 'city-guide-tab': '233,221,176',
  buses: '205,245,150', 'garbage-tab': '122,223,92', 'estate-tab': '0,255,234', 'flea-market-tab': '255,217,143', 'lost-found-tab': '240,165,255', 'seek-tab': '140,255,210', 'alert-promos': '255,138,122', 'alert-gallery': '168,228,255', 'map-tab': '63,205,180',
  support: '201,190,255', donate: '255,176,208', cabinet: '232,240,255', 'cab-push': '255,212,0', 'cab-fav': '255,107,130', 'cab-me': '203,116,255'
});
// Картка всередині розділу: у беті — кольору розділу (тип видно з підпису: «Продаж», «VIP», «Ти пасажир»), у звичайній версії — кольору типу.
// Зелені й червоні повідомлення («Затримок немає», «Що заборонено публікувати?», помилки) — не картки, вони лишаються
const nxTone = (tab, was) => (NX_OWN ? NX_RGB[tab] : was);
// Значок частини розділу в перемикачі вгорі («Потяги | Автобуси»)
const NX_ICO = {
  'long-trains': 'train', buses: 'bus', 'alert-feed': 'news', 'garbage-tab': 'bin', 'estate-tab': 'home', 'flea-market-tab': 'box', 'lost-found-tab': 'search',
  'shopping-tab': 'bag', 'alert-promos': 'tag', 'alert-events': 'ticket', 'alert-gallery': 'photo', 'city-guide-tab': 'phone', 'map-tab': 'pin'
};
// Теми сповіщень у кабінеті
const NX_PUSH = {
  alarm: 'siren', communal: 'wrench', svitlo: 'bulb', smittya: 'bin', news: 'news', volunteers: 'heart', phoenix: 'search', events: 'ticket', gallery: 'photo', promos: 'tag',
  trains: 'train', train_delays: 'time', buses: 'bus', long_trains: 'train', blablacar: 'car', fuel: 'fuel', estate: 'home', shopping: 'bag', flea: 'box', jobs: 'firm', lost: 'search'
};
function nxFrame(tabId) { document.documentElement.style.setProperty('--sec', NX_RGB[tabId] || NX_RGB.cabinet); }

// ---- Спільне ----
// «Що заборонено публікувати?» у «Барахолці»: той самий текст правил, що й у звичайній версії, — у картці, що розгортається
function nxRules(html) {
  const list = (html.match(/<ul[^>]*>([\s\S]*?)<\/ul>/) || [])[1] || '', end = (html.match(/<\/ul><div[^>]*>([^<]*)<\/div>/) || [])[1] || '';
  return `<details class="nb nb-rules" style="--rgb:255,107,107"><summary>${ogIcon('alert')}<span>Що заборонено публікувати?</span>${ogIcon('down')}</summary><ul>${list}</ul><p>${end.replace(/^[^А-ЯІЇЄҐ]+/, '')}</p></details>`;
}
function nxEmpty(icon, text) { return `<div class="nb nb-empty">${ogIcon(icon)}<span>${escapeHTML(text)}</span></div>`; }
const NX_TG = '<a href="https://t.me/vilnohirsk" target="_blank" rel="noopener">@vilnohirsk</a>';
// «П'ятихатки-Пас. → Дніпро-Гол.» — звідки й куди окремими рядками: назви великі й не розриваються посередині
// Рейси й автобуси парами: на телефоні пара стоїть в один ряд, розклад відкритого рейсу — під нею на всю ширину.
// Старий («КУРСУЄ до …») і новий розклад одного поїзда — завжди поруч. rows: [{ n: номер, route, h: розмітка }]
function nxPairs(rows) {
  const twins = (a, b) => !!a && !!b && (a.n ? a.n === b.n || (a.route === b.route && /train-ending/.test(a.h) && /train-new/.test(b.h)) : false);
  let h = '';
  for (let i = 0; i < rows.length; i += 1) {
    const two = rows[i + 1] && (twins(rows[i], rows[i + 1]) || !twins(rows[i + 1], rows[i + 2]));
    h += `<div class="nx-two">${rows[i].h}${two ? rows[++i].h : ''}</div>`;
  }
  return h;
}
// Лише для ширших екранів (.nx-full) — на телефоні карток дві в ряд, і довге там коротшає.
// Поточний рік на плашці: «до 25 грудня включно»
function nxYear(text) { return escapeHTML(text).replace(new RegExp(' ' + getKyivNow().getFullYear() + '(?= |$)'), m => `<span class="nx-full">${m}</span>`); }
// М'які переноси в дуже довгих словах: у вузькій картці слово ділиться по складах («Верхньо-дніпровськ»), а не будь-де.
// Після дефіса («Слюсар-інструментальник») — лише в ще довших: там слово й так переходить на новий рядок цілим
function nxSoft(html) {
  return String(html).replace(/(^|[^а-яєіїґi'’ʼ])([а-яєіїґi'’ʼ]{15,})/gi, (m, pre, w) => {
    if (pre === '-' && w.length < 17) return m;
    const two = w.replace(/^(верхньо|нижньо|електро|дніпро|тепло|радіо|мікро|авто)(?=.{6,14}$)/i, '$1\u00AD');
    return pre + (two !== w ? two : w.replace(/([аеєиіїоуюяi][^аеєиіїоуюяi]*?)(?=(?:[бвгґдзкпстфхцчшщ][рлнв]|[бвгґджзйклмнпрстфхцчшщ])[ь'’ʼ]?[аеєиіїоуюяi])/gi, '$1\u00AD'));
  });
}
// Роботодавець: «ТОВАРИСТВО З ОБМЕЖЕНОЮ ВІДПОВІДАЛЬНІСТЮ "ФК ПЛЮС"» на телефоні — «ТОВ "ФК ПЛЮС"»
const NX_FORMS = [['товариство з обмеженою відповідальністю', 'ТОВ'], ['комунальне некомерційне підприємство', 'КНП'], ['комунальне підприємство', 'КП'], ['державне підприємство', 'ДП'], ['приватне підприємство', 'ПП'],
  ['приватне акціонерне товариство', 'ПрАТ'], ['публічне акціонерне товариство', 'ПАТ'], ['акціонерне товариство', 'АТ'], ['комунальний заклад', 'КЗ'], ['відокремлений структурний підрозділ', 'ВСП'], ['фізична особа[ -–]+підприємець', 'ФОП']]
  .map(f => [new RegExp('^' + f[0].replace(/і/g, '[іi]') + '(?![а-яєіїґi])', 'i'), f[1]]); // «i» — і латинська: у даних трапляється
function nxFirm(text) {
  const f = NX_FORMS.find(x => x[0].test(text)), head = f ? text.match(f[0])[0] : '';
  return (f ? `<span class="nx-full">${escapeHTML(head)}</span><span class="nx-short">${f[1]}</span>` : '') + nxSoft(escapeHTML(text.slice(head.length)));
}
function nxRouteHtml(html) {
  const m = String(html).match(/^(.+?)\s*([→⇄])\s*(.+)$/), via = !m && String(html).match(/^(.+?)\s+(\([^)]+\))$/);
  return m ? `<span>${m[1]}</span><span><i>${m[2]}</i> ${m[3]}</span>` : via ? `<span>${via[1]}</span><span>${via[2]}</span>` : `<span>${html}</span>`;
}

// ---- Попутники ----
function nxRide(x, driver) {
  const time = ogClean(x.time).replace(/\s*[-–—]\s*/g, ' – '), n = ogClean(x.seats);
  return `<article class="nb nb-ride" style="--rgb:${driver ? NX_RGB.blablacar : nxTone('blablacar', '255,184,28')}">
    <div class="nb-top"><h3><span>${nxSoft(escapeHTML(ogClean(x.from)))}</span> <span><i>→</i> ${nxSoft(escapeHTML(ogClean(x.to)))}${x.isNewItem ? NEW_BADGE_HTML : ''}</span></h3>${driver ? `<span class="og-price">${x.price > 0 ? ogMoney(x.price + ' грн') : 'Договірна'}</span>` : ''}</div>
    <div class="nb-when"><span>${ogIcon('week')}${escapeHTML(rideDateText(x.date))}</span><span>${ogIcon('time')}${escapeHTML(time)}</span></div>
    <div class="nb-who"><span>${ogIcon('user')}${escapeHTML(ogClean(x.name))}</span>${n ? `<span>${driver ? 'Місць' : 'Потрібно місць'}: <b>${escapeHTML(n)}</b></span>` : ''}</div>
    ${ogClean(x.comment) ? `<p class="nb-say">${escapeHTML(ogClean(x.comment))}</p>` : ''}
    <div class="nb-calls">${ogCallsHtml(x.phone)}</div>
  </article>`;
}
function nxRidesHtml(list, driver) {
  return list.length ? `<div class="nb-list nb-two">${list.map(x => nxRide(x, driver)).join('')}</div>` : nxEmpty(driver ? 'car' : 'user', driver ? 'Пропозицій немає' : 'Запитів немає');
}

// ---- Новини, афіші, фото міста ----
function nxFeedHtml(items) {
  if (!items.length) return nxEmpty('news', 'Актуальних повідомлень немає');
  return `<div class="nb-list">${items.map(i => {
    const com = i._kind === 'communal';
    return `<article class="nb nb-news" style="--rgb:${nxTone('alert-feed', com ? '255,204,0' : '0,255,156')}"><span class="og-src">${ogIcon(com ? 'wrench' : 'news')}${com ? 'Комунальне' : 'Новина'}</span>${i.title ? `<h3>${escapeHTML(i.title)}${i.isNewItem ? NEW_BADGE_HTML : ''}</h3>` : ''}${i.text ? `<div class="og-text">${nl2brWithBold(String(i.text).trim())}</div>` : ''}</article>`;
  }).join('')}</div>`;
}
function nxEventsHtml(items) {
  if (!items.length) return nxEmpty('ticket', 'Афіш поки немає');
  return `<div class="nb-list nb-two nb-posters">${items.map((x, i) => `<button type="button" class="nb-poster" onclick="openImageModal(windowEventImages, ${i}, event)" aria-label="Збільшити афішу ${i + 1} з ${items.length}">${ogIcon('ticket')}<img class="og-bg" alt="" src="${escapeHTML(getDriveImageUrl(x.photo || x.image || x.url))}" loading="lazy" decoding="async"><img alt="Афіша" src="${escapeHTML(getDriveImageUrl(x.photo || x.image || x.url))}"${i ? ' loading="lazy"' : ''} decoding="async">${x.isNewItem ? '<b class="nb-dot" title="Нове"></b>' : ''}</button>`).join('')}</div>`;
}
function nxGalleryHtml(photos) {
  const note = `<div class="nb-note">Маєте круті фото нашого міста? Надсилайте: ${NX_TG}</div>`;
  return note + `<div class="nb-shots">${photos.map((x, i) => {
    const url = typeof x === 'string' ? x : x.url, author = typeof x === 'object' && x.author ? x.author : '';
    return `<button type="button" class="nb-shot" onclick="openImageModal(currentVilnohirskPhotos, ${i}, event)" aria-label="Збільшити фото ${i + 1} з ${photos.length}">${ogIcon('photo')}<img alt="Фото міста" src="${escapeHTML(url)}" loading="lazy" decoding="async">${x.isNewItem ? '<b class="nb-dot" title="Нове"></b>' : ''}${author ? `<span>${ogIcon('photo')}${escapeHTML(author)}</span>` : ''}</button>`;
  }).join('')}</div>`;
}

// ---- «Знахідки»: картка й вікно для читання — як у барахолки ----
if (typeof OG_VIEWS !== 'undefined') { OG_COLORS.found = '0,255,156'; OG_COLORS.lost = '255,107,107'; OG_VIEWS.lost = nxLostView; OG_COLORS.shop = NX_RGB['shopping-tab']; OG_COLORS.promo = NX_RGB['alert-promos']; }
if (NX_OWN && typeof OG_COLORS !== 'undefined') [['jobs-tab', 'dcz', 'workua', 'local'], ['flea-market-tab', 'device', 'wear', 'box'], ['estate-tab', 'rent', 'sale'], ['lost-found-tab', 'found', 'lost']]
  .forEach(x => x.slice(1).forEach(k => { OG_COLORS[k] = NX_RGB[x[0]]; }));
const nxLostKind = item => (/втрач|загуб/i.test(item.type) ? 'lost' : 'found');
function nxLostCard(item, id) {
  const kind = nxLostKind(item), more = ogOwnText(item.description).replace(/\s+/g, ' ');
  ogItems.set(id, { kind: 'lost', item });
  return ogPicCard(id, { kind, icon: kind === 'lost' ? 'search' : 'box', photos: item.photos || [], src: ogClean(item.type), by: ogEmpty(item.category) ? '' : ogClean(item.category), name: ogCap(item.title), more, fresh: item.isNewItem, go: 'Деталі' });
}
function nxLostView(item) {
  const kind = nxLostKind(item);
  return {
    color: kind, photos: (item.photos || []).map(getDriveImageUrl).filter(Boolean), cls: 'og-wf',
    top: `<span class="og-src">${ogIcon(kind === 'lost' ? 'search' : 'box')}${escapeHTML(ogClean(item.type))}</span>`,
    title: ogCap(item.title), under: '', price: '', text: ogPlainHtml(ogOwnText(item.description)),
    facts: ogFactsHtml([['Категорія', ogClean(item.category), 'tag'], ['Локація', ogClean(item.location), 'pin']]), foot: '',
    calls: ogCallsHtml(item.phone)
  };
}

// ---- Допомога ЗСУ ----
const NX_FLAG = '<i class="nb-flag" role="img" aria-label="Прапор України"></i>';
function nxZsuHtml(items) {
  const num = v => parseInt(String(v == null ? '' : v).replace(/\D/g, ''), 10) || 0, sum = v => v.toLocaleString('uk-UA') + ' ₴';
  return `<div class="nb-list">${items.map((x, i) => {
    const jar = /^https?:\/\//i.test(ogClean(x.jar_url)) ? ogClean(x.jar_url) : '', card = ogClean(x.card_number), got = num(x.collected), goal = num(x.goal);
    const pct = goal > 0 ? Math.min(Math.round(got / goal * 100), 100) : 0;
    return `<article class="nb nb-zsu"><h3>${ogIcon('heart')}<span>${escapeHTML(x.title || 'ЗБІР НА ЗСУ')}${x.isNewItem ? NEW_BADGE_HTML : ''}</span></h3>
      <div class="og-text">${x.description ? nl2br(ogClean(x.description)) : 'Підтримайте наших захисників!'}</div>
      ${goal > 0 ? `<div class="nb-bar" role="img" aria-label="Зібрано ${pct}%"><i style="width:${pct}%"></i></div><div class="nb-sum"><span>Зібрано: <b>${sum(got)}</b></span><span>Ціль: ${sum(goal)}</span></div>` : ''}
      <div class="nb-cap">Реквізити для допомоги:</div>
      ${jar ? `<a class="nb-req" href="${escapeHTML(jar)}" target="_blank" rel="noopener">${ogIcon('gift')}<span><small>Посилання на Банку</small><b>${escapeHTML(jar.replace(/^https?:\/\//i, ''))}</b></span>${ogIcon('out')}</a>` : ''}
      ${card ? `<div class="nb-req">${ogIcon('card')}<span><small>Номер картки</small><b id="nx-card-${i}">${escapeHTML(card)}</b></span></div><button type="button" class="nb-btn" onclick="copyToClipboardBtn('${card.replace(/[^A-Za-z0-9]/g, '')}', this)">${ogIcon('copy')}Копіювати номер</button>` : ''}
    </article>`;
  }).join('')}</div>`;
}
const NX_ZSU_ASK = `<div class="nb-ask">Ви волонтер? Маєте офіційний збір?<br>Напишіть нам у Telegram: ${NX_TG}</div><div class="nb-glory">Слава Україні! ${NX_FLAG}</div>`;
const nxZsuEmpty = () => `<div class="nb nb-zsu0"><div class="nb-hearts">${ogIcon('heart')}${ogIcon('heart')}</div><h3>Активних зборів зараз немає</h3>${NX_ZSU_ASK}</div>`;
const nxZsuFail = () => `<div class="nb nb-zsu0" style="--rgb:255,77,77">${ogIcon('alert')}<h3>Не вдалося завантажити збори</h3><p>Перевірте інтернет і спробуйте ще раз:</p><button type="button" class="nb-btn" onclick="loadVolunteersData({forceRefresh:true})">${ogIcon('refresh')}Спробувати ще раз</button>${NX_ZSU_ASK}</div>`;

// ---- ФЕНІКС: спокійно — тонка рамка, без мерехтіння; фото цілком, не обрізане ----
// Підпис і дата — як у звичайній версії: у полоні без дати — «Статус: У полоні»
function phoenixDate(x, view) {
  const v = String(x.date_missing == null ? '' : x.date_missing).trim();
  return view === PHOENIX_VIEWS.captive && !/\d/.test(v) ? ['Статус:', 'У полоні'] : [view.dateLabel, v || '-'];
}
function nxPhoenixGroup(items, view, withHead) {
  if (!items || !items.length) return '';
  const rgb = nxTone('alert-phoenix', view === PHOENIX_VIEWS.captive ? '96,165,250' : '255,77,77');
  const head = withHead ? `<div class="nb-head" style="--rgb:${rgb}"><b>${escapeHTML(view.groupTitle)} · ${items.length}</b>${view.groupSub ? `<span>${escapeHTML(view.groupSub)}</span>` : ''}</div>` : '';
  return head + `<div class="nb-people">${items.filter(Boolean).map(x => {
    const photos = Array.isArray(x.photos) ? x.photos.filter(Boolean).map(getDriveImageUrl) : [], n = photos.length, date = phoenixDate(x, view);
    const pic = n ? `<button type="button" class="nb-face" onclick="openImageModal(JSON.parse(decodeURIComponent('${packForAttr(photos)}')), 0, event)" aria-label="Збільшити фото: ${escapeHTML(x.name)}">${ogIcon('user')}<img class="og-bg" alt="" src="${escapeHTML(photos[0])}" loading="lazy" decoding="async"><img alt="" src="${escapeHTML(photos[0])}" loading="lazy" decoding="async">${n > 1 ? `<span class="og-count">${ogIcon('photo')}${n}</span>` : ''}</button>`
      : `<div class="nb-face">${ogIcon('user')}<small>Фото відсутнє</small></div>`;
    return `<article class="nb nb-man" style="--rgb:${rgb}">${pic}<div class="nb-man-b"><span class="og-src">${escapeHTML(view.ribbon)}</span><h3>${escapeHTML(ogClean(x.name).replace(/\s+/g, ' '))}${x.isNewItem ? NEW_BADGE_HTML : ''}</h3>${x.callsign ? `<span class="nb-sign">Позивний: «${escapeHTML(x.callsign)}»</span>` : ''}<dl><dt>Народився:</dt><dd>${escapeHTML(x.dob || '-')}</dd><dt>${escapeHTML(date[0])}</dt><dd>${escapeHTML(date[1])}</dd></dl></div></article>`;
  }).join('')}</div>`;
}

// ---- Незмінні частини розділів: кнопки «Додати…», пояснення, пошук — ті самі слова без емодзі ----
// Вікна поверх сторінки (техпідтримка, банка, інструкція для iPhone, відписка): ті самі слова, рамка й сяйво
// кольору плитки; емодзі на початку чи в кінці рядка — геть, великий смайлик зверху — у значок біля заголовка
const nxWords = t => String(t).replace(/^[^\p{L}]+/u, '');
function nxWin(el, rgb, icon) {
  const box = el && el.querySelector('.custom-modal-box'), h = box && box.querySelector('.form-title');
  if (!box) return;
  if (icon === 'mobile') rgb = nxTone('cab-push', rgb); // «Інструкція для iPhone» — про сповіщення
  el.classList.add('nb-form', 'nb-win'); el.style.setProperty('--rgb', rgb); box.removeAttribute('style');
  Array.from(box.children).forEach(c => { if (/^\p{Extended_Pictographic}\uFE0F?$/u.test(c.textContent.trim())) c.remove(); });
  if (h && icon) { const name = nxWords(h.textContent); h.removeAttribute('style'); h.innerHTML = ogIcon(icon) + '<span></span>'; h.lastChild.textContent = name; }
  const texts = [], w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) texts.push(w.currentNode);
  texts.forEach(t => {
    if (t.data.trim() === '⬆') { const i = document.createElement('i'); i.innerHTML = ogIcon('share'); t.replaceWith(i.firstChild); return; }
    t.data = t.data.replace(/^(\s*)\p{Extended_Pictographic}\uFE0F?\s*/u, '$1').replace(/\s*\p{Extended_Pictographic}\uFE0F?(\s*)$/u, '$1');
  });
}
// Щоденне вікно «Активний збір»: коротко — назва, скільки зібрано, банка
function nxZsuDaily(word, items) {
  const num = v => parseInt(String(v == null ? '' : v).replace(/\D/g, ''), 10) || 0, sum = v => v.toLocaleString('uk-UA') + ' ₴';
  return `<h3 class="form-title">${ogIcon('heart')}<span>${escapeHTML(word.charAt(0) + word.slice(1).toLowerCase())}</span></h3><div class="nb-scroll">${items.map(x => {
    const jar = /^https?:\/\//i.test(ogClean(x.jar_url)) ? ogClean(x.jar_url) : '', got = num(x.collected), goal = num(x.goal), pct = goal > 0 ? Math.min(Math.round(got / goal * 100), 100) : 0;
    return `<article class="nb"><h3>${escapeHTML(x.title || 'ЗБІР НА ЗСУ')}</h3>${x.description ? `<div class="og-text">${nl2br(ogClean(x.description))}</div>` : ''}${goal > 0 ? `<div class="nb-bar" role="img" aria-label="Зібрано ${pct}%"><i style="width:${pct}%"></i></div><div class="nb-sum"><span>Зібрано: <b>${sum(got)}</b></span><span>Ціль: ${sum(goal)}</span></div>` : ''}${jar ? `<a class="nb-pay" href="${escapeHTML(jar)}" target="_blank" rel="noopener">${ogIcon('gift')}Підтримати банку</a>` : ''}</article>`;
  }).join('')}</div><button type="button" class="nb-btn" onclick="closeModalForm(null, 'daily-zsu-modal')">Повернутися до сайту</button>`;
}

function nxStatic() {
  const $ = s => document.querySelector(s);
  const put = (s, html) => { const el = $(s); if (el) { el.removeAttribute('style'); el.innerHTML = html; } return el; };
  const add = (text, call) => `<button type="button" class="nb-add" onclick="${call}">${ogIcon('plus')}${text}</button>`;
  const login = `<div class="nb-note">${ogIcon('lock')}Подати оголошення можна після входу в «Мій кабінет»</div>`;
  put('#estate-tab>div:first-child', add('Додати оголошення', "cabAdNew('estate', event)") + login);
  put('#lost-found-tab>div:first-child', add('Повідомити про знахідку/втрату', "cabAdNew('lost', event)") + login);
  put('#flea-market-tab>div:first-child', add('Додати оголошення', "cabAdNew('flea', event)") + login);
  put('#flea-market-tab>div:nth-child(2)', `<div class="nb nb-tip"><b>Продали товар?</b> Видаліть оголошення самі: «Мій кабінет» → «Мої оголошення».<br>Старі оголошення, подані без входу, — напишіть нам у Telegram ${NX_TG} і вкажіть назву товару.</div>`);
  put('#jobs-tab>div:first-child', add('Додати вакансію', "openModalForm('custom-job-form', 'job-modal')"));
  put('#jobs-tab>div:nth-child(2)', '<div class="nb-note">Актуальні вакансії у Вільногірську</div>');
  const ride = (kind, icon, rgb, title, sub) => `<button type="button" class="nb-big" style="--rgb:${rgb}" onclick="openModalForm('custom-blabla-form', 'blabla-modal'); document.getElementById('input-type').value='${kind}';">${ogIcon(icon)}<span>${title}<small>${sub}</small></span></button>`;
  put('#blablacar .blabla-actions', ride('driver', 'car', NX_RGB.blablacar, 'Ти водій', 'Запропонувати') + ride('passenger', 'user', nxTone('blablacar', '255,184,28'), 'Ти пасажир', 'Знайти місце'));
  put('#blablacar>div:last-child', `<div class="nb-note">Для видалення оголошення пишіть: ${NX_TG}</div>`);
  put('#alert-volunteers>div:first-child', `<div class="nb-note">Тут публікуються перевірені збори від місцевих волонтерів. Підтримуйте ЗСУ! ${NX_FLAG}</div>`);
  put('#alert-promos>div:first-child', `<div class="nb nb-tip">Бажаєте додати гарячу акцію вашого закладу?<br>Пишіть нам у Telegram: ${NX_TG}</div>`);
  put('#alert-promos>div:nth-child(2)', '<div class="nb-note">Гарячі знижки та пропозиції нашого міста</div>');
  put('#alert-phoenix>div:first-child', '<div class="nb nb-tip">Інформація про зниклих безвісти героїв нашого міста (зі згоди рідних).<br>Для розміщення анкети пишіть: <a href="https://t.me/Anastasia_Krasulia" target="_blank" rel="noopener">@Anastasia_Krasulia</a></div>');
  put('#phoenix-search-box .phoenix-search-ico', ogIcon('search'));
  put('#city-guide-tab .pb-report-note', `Номер не відповідає або людина більше не надає цю послугу? Напишіть нам у ${NX_TG} і <b>обовʼязково вкажіть сам номер</b> — так ми знайдемо його в базі й виправимо швидше.`);
  // Електрички: «Зміни у розкладі» й два спокійні повідомлення (числа й дати підставляє app.js)
  const chg = $('#trains-changes-banner');
  if (chg) {
    chg.style.cssText = 'display:none;--rgb:255,159,67'; chg.className = 'nb nb-chg';
    chg.innerHTML = `<h3>${ogIcon('alert')}Зміни у розкладі</h3><p>Оновлено інформацію для рейсів:</p><div id="trains-changes-list"></div><small>Натисніть на рейс нижче для деталей</small>`;
  }
  [['#trains-sched-new .ok-ico', 'week'], ['#trains-changes-empty .ok-ico', 'week']].forEach(x => { const el = $(x[0]); if (el) el.innerHTML = ogIcon(x[1]); });
  put('#btn-show-drivers', ogIcon('car') + ' Пропозиції водіїв'); put('#btn-show-passengers', ogIcon('user') + ' Запити пасажирів');
  // Форми подачі: колір свого розділу, ті самі слова без емодзі
  const forms = { 'blabla-modal': ['blablacar', 'car'], 'flea-modal': ['flea-market-tab', 'box'], 'lost-modal': ['lost-found-tab', 'search'], 'job-modal': ['jobs-tab', 'firm'], 'estate-modal': ['estate-tab', 'home'], 'promo-modal': ['alert-promos', 'tag'] };
  Object.keys(forms).forEach(id => {
    const el = document.getElementById(id), h = el && el.querySelector('.form-title'), words = nxWords;
    if (!h) return;
    el.classList.add('nb-form'); el.style.setProperty('--rgb', NX_RGB[forms[id][0]]);
    const name = words(h.textContent); // escapeHTML ще немає: app.js завантажується наступним
    h.removeAttribute('style'); h.innerHTML = ogIcon(forms[id][1]) + '<span></span>'; h.lastChild.textContent = name;
    el.querySelectorAll('.form-submit-btn').forEach(b => b.removeAttribute('style'));
    el.querySelectorAll('option').forEach(o => { if (/^\p{Extended_Pictographic}/u.test(o.textContent)) o.textContent = words(o.textContent); });
    [['.captcha-label', 'shield'], ['.form-note', 'chat']].forEach(x => {
      const box = el.querySelector(x[0]), t = box && box.firstChild;
      if (t && t.nodeType === 3) { t.textContent = words(t.textContent); box.insertAdjacentHTML('afterbegin', ogIcon(x[1])); }
    });
  });
  nxWin($('#feedback-modal'), NX_RGB.support); nxWin($('#donate-modal'), NX_RGB.donate); nxWin($('#daily-zsu-modal'), NX_RGB['alert-volunteers']);
  const chips = { bug: 'alert', question: 'help', idea: 'bulb', place: 'store', ads: 'horn', cabinet: 'user', telegram: 'send', none: 'mute' };
  document.querySelectorAll('#feedback-modal .sup-chip').forEach(c => {
    const i = c.querySelector('input'), t = c.querySelector('span');
    if (i && t && chips[i.value]) t.insertAdjacentHTML('afterbegin', ogIcon(chips[i.value]));
  });
  const cap = $('#feedback-modal .captcha-label');
  if (cap) cap.insertAdjacentHTML('afterbegin', ogIcon('shield'));
  ['pb-search', 'sm-search'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.removeAttribute('style'); el.placeholder = el.placeholder.replace(/^\P{L}+/u, '');
    el.insertAdjacentHTML('beforebegin', ogIcon('search'));
  });
}
if (nxOn()) nxStatic();

// Фото не завантажилось — лишається значок розділу замість «битої картинки»
document.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && t.closest('.nb-poster,.nb-shot,.nb-face')) t.remove(); }, true);
