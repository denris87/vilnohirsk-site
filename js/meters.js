// Показання лічильників — коли та куди передавати (22.12.2026, за пам'яткою з каналу).
// Поки бета (vilnohirsk.online/?tiles=1): третя частина плитки «Новини та комунальний інформер» (TILE_MERGES в app.js),
// решта відвідувачів її не бачить. Строки, тексти й посилання — data/lichylnyky.yaml, вантажимо, лише коли розділ відкрили.
// Вигляд ще обираємо: mtCards, mtCalendar чи mtMeter. Панель зверху (mtBetaHtml) перемикає вигляд і день — подивитись,
// як буде 31-го чи 5-го. Коли оберемо, зайві вигляди й панель прибрати звідси та з css/meters.css.

const MT_ICONS = {
  gas: ['255,159,67', 'M13.5.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14c0 4.42 3.58 8 8 8s8-3.58 8-8C20 8.61 17.41 3.8 13.5.67zM11.71 19c-1.78 0-3.22-1.4-3.22-3.14 0-1.62 1.05-2.76 2.81-3.12 1.77-.36 3.6-1.21 4.62-2.58.39 1.29.59 2.65.59 4.04 0 2.65-2.15 4.8-4.8 4.8z'],
  light: ['255,213,74', 'M11 21h-1l1-7H7.5c-.58 0-.57-.32-.38-.66.19-.34.05-.08.07-.12C8.48 10.94 10.42 7.54 13 3h1l-1 7h3.5c.49 0 .56.33.47.51l-.07.15C12.96 17.55 11 21 11 21z'],
  water: ['56,189,248', 'M12 2c-5.33 4.55-8 8.48-8 11.8 0 4.98 3.8 8.2 8 8.2s8-3.22 8-8.2c0-3.32-2.67-7.25-8-11.8z'],
  other: ['46,229,157', 'M20.38 8.57l-1.23 1.85a8 8 0 0 1-.22 7.58H5.07A8 8 0 0 1 15.58 6.85l1.85-1.23A10 10 0 0 0 3.35 19a2 2 0 0 0 1.72 1h13.85a2 2 0 0 0 1.74-1 10 10 0 0 0-.27-10.44zm-9.79 6.84a2 2 0 0 0 2.83 0l5.66-8.49-8.49 5.66a2 2 0 0 0 0 2.83z']
};
const MT_MONTHS = ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень', 'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'];
const MT_VIEWS = [['Картки', mtCards], ['Календар', mtCalendar], ['Лічильник', mtMeter]];
let mtData = null;   // { services, note } з файлу
let mtDrawn = 0;     // за який день намальовано розділ
let mtBetaDay = 0;   // день, обраний на панелі бети (0 — сьогодні)

// ---- Дні. День — номером (скільки діб від 1970-го): різниця рахується без годин і переведення стрілок ----
function mtNo(y, m, d) { return Date.UTC(y, m, d) / 864e5; }
function mtParts(no) { const d = new Date(no * 864e5); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate() }; }
function mtToday() { const n = getKyivNow(); return mtNo(n.getFullYear(), n.getMonth(), n.getDate()); }
// Число місяця; 31-го там, де лише 28 чи 30 днів, — останній день
function mtInMonth(y, m, d) { return Math.min(mtNo(y, m, d), mtNo(y, m + 1, 1) - 1); }
// Строк передачі, що закінчується в місяці (y, m): перший і останній день
function mtTerm(s, y, m) {
  return { from: s.lastDays ? mtNo(y, m, 1) - s.lastDays : mtInMonth(y, s.from > s.to ? m - 1 : m, s.from), to: mtInMonth(y, m, s.to) };
}
// Строк, що триває в день today, а як ні — найближчий наступний
function mtNext(s, today) {
  const { y, m } = mtParts(today);
  let t = mtTerm(s, y, m);
  if (t.to < today) t = mtTerm(s, y, m + 1);
  const p = mtParts(t.to);
  return { from: t.from, to: t.to, open: t.from <= today, left: t.to - today + 1, wait: t.from - today,
    readToday: s.readLastDay && today === mtNo(p.y, p.m, 1) - 1 };
}

// ---- Слова. Число й слово після нього не рвуться між рядками (\u00a0) ----
function mtDays(n) { return `${n}\u00a0${pluralUk(n, 'день', 'дні', 'днів')}`; }
function mtDate(no) { const p = mtParts(no); return `${p.d}\u00a0${UA_MONTHS_GENITIVE[p.m]}`; }
function mtWhen(t) { return `з ${mtParts(t.from).m === mtParts(t.to).m ? mtParts(t.from).d : mtDate(t.from)} до ${mtDate(t.to)}`; }
function mtWait(t) { return t.wait === 1 ? 'завтра' : `через ${mtDays(t.wait)}`; }
function mtLeft(t) { return t.left === 1 ? 'останній день' : `ще ${mtDays(t.left)}`; }

// ---- Спільне для всіх виглядів ----
function mtSvg(d) { return `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>`; }
function mtIcon(s) { return `<span class="mt-ico">${mtSvg(MT_ICONS[s.icon][1])}</span>`; }
function mtName(s) { return `<span class="mt-name"><b>${escapeHTML(s.name)}</b><small>${escapeHTML(s.company)}</small></span>`; }
function mtCard(s, t, inner) {
  const go = s.link ? `<a class="mt-go" href="${escapeHTML(s.link)}" target="_blank" rel="noopener">Передати ${escapeHTML(s.how)}</a>` : '';
  return `<article class="mt-c${t.open ? ' on' : ''}" style="--rgb:${MT_ICONS[s.icon][0]}">${inner}${go}</article>`;
}

// 1. «Картки»: строк чи «можна передавати» окремим рядком і пояснення словами
function mtCards(list, today) {
  return '<div class="mt-list">' + list.map(s => {
    const t = mtNext(s, today);
    const [a, b] = t.open ? [`Можна передавати до ${mtDate(t.to)}`, mtLeft(t)]
      : t.readToday ? ['Зніміть показання сьогодні', `передати — ${mtWait(t)}`]
      : [mtWhen(t).replace('з', 'З'), mtWait(t)];
    return mtCard(s, t, `<div class="mt-top">${mtIcon(s)}${mtName(s)}</div><div class="mt-st"><b>${a}</b><span>${b}</span></div><p class="mt-txt">${escapeHTML(s.text)}</p>`);
  }).join('') + '</div>';
}

// 2. «Календар»: дні найближчої передачі й кольорова смуга кожної послуги, нижче — кнопки
function mtCalendar(list, today) {
  const { y, m } = mtParts(today);
  const period = (k) => {
    const terms = list.map(s => mtTerm(s, y, m + k)), read = list.some(s => s.readLastDay) ? [mtNo(y, m + k, 1) - 1] : [];
    return { terms, read: read[0], from: Math.min(...terms.map(t => t.from), ...read), to: Math.max(...terms.map(t => t.to)) };
  };
  let p = period(0);
  if (p.to < today) p = period(1);
  const col = (no) => no - p.from + 1, days = Array.from({ length: p.to - p.from + 1 }, (_, i) => p.from + i);
  const months = days.filter((no, i) => i === 0 || mtParts(no).d === 1);
  const cal = months.map((no, i) => `<span class="mt-m" style="grid-column:${col(no)}/${i + 1 < months.length ? col(months[i + 1]) : -1}">${MT_MONTHS[mtParts(no).m]}</span>`).join('')
    + (today >= p.from ? `<span class="mt-now" style="grid-column:${col(today)};grid-row:2/${list.length + 3}"></span>` : '')
    + days.map(no => `<b class="mt-d${no === today ? ' mt-d-now' : ''}" style="grid-column:${col(no)}">${mtParts(no).d}</b>`).join('')
    + list.map((s, i) => `<span class="mt-bar${p.terms[i].to < today ? ' mt-past' : ''}" style="--rgb:${MT_ICONS[s.icon][0]};grid-row:${i + 3};grid-column:${col(p.terms[i].from)}/${col(p.terms[i].to) + 1}">${mtSvg(MT_ICONS[s.icon][1])}<span>${escapeHTML(s.name)}</span></span>`
      + (s.readLastDay ? `<span class="mt-read${p.read < today ? ' mt-past' : ''}" style="--rgb:${MT_ICONS[s.icon][0]};grid-row:${i + 3};grid-column:${col(p.read)}">зняти</span>` : '')).join('');
  return `<div class="mt-cal" style="--n:${days.length}" aria-hidden="true">${cal}</div><div class="mt-list">` + list.map(s => {
    const t = mtNext(s, today);
    return mtCard(s, t, `<div class="mt-top">${mtIcon(s)}${mtName(s)}<span class="mt-chip"><b>${t.open ? mtLeft(t) : mtWait(t)}</b><small>${t.open ? 'до ' + mtDate(t.to) : 'з ' + mtDate(t.from)}</small></span></div>`);
  }).join('') + '</div>';
}

// 3. «Лічильник»: барабани з цифрами, як на справжньому, — скільки днів лишилось
function mtMeter(list, today) {
  return '<div class="mt-list">' + list.map(s => {
    const t = mtNext(s, today), n = t.open ? t.left : t.wait, word = pluralUk(n, 'день', 'дні', 'днів');
    const wheels = String(n).padStart(3, '0').split('').map(d => `<i style="--d:${d}"></i>`).join('');
    const [a, b] = t.open ? [`${word}, щоб передати`, t.left === 1 ? 'сьогодні останній день' : `до ${mtDate(t.to)} включно`] : [`${word} до передачі`, mtWhen(t)];
    const read = !s.readLastDay || t.open ? '' : `<p class="mt-rd${t.readToday ? ' mt-rd-now' : ''}">${t.readToday ? 'Зніміть показання сьогодні' : 'Знімайте показання в останній день місяця'}</p>`;
    return mtCard(s, t, `<div class="mt-mh">${mtSvg(MT_ICONS[s.icon][1])}${mtName(s)}<span class="mt-led"></span></div><div class="mt-mm"><span class="mt-w" role="img" aria-label="${n}">${wheels}</span><span class="mt-mt"><b>${a}</b><small>${b}</small></span></div>${read}`);
  }).join('') + '</div>';
}

// ---- Панель бети: вигляд і день ----
function mtBetaView() { let v = 0; try { v = +localStorage.getItem('mt_view') || 0; } catch (e) {} return MT_VIEWS[v] ? v : 0; }
function mtBetaSet(kind, value, ev) {
  if (ev) ev.stopPropagation(); // натиснута кнопка перемальовується — загальний обробник кліків закрив би розділ
  if (kind === 'day') mtBetaDay = value; else try { localStorage.setItem('mt_view', value); } catch (e) { return; }
  mtRender();
}
function mtBetaHtml(view, day) {
  const { y, m } = mtParts(mtToday()), next = mtNo(y, m + 1, 1);
  const ddmm = (no) => { const p = mtParts(no); return `${String(p.d).padStart(2, '0')}.${String(p.m + 1).padStart(2, '0')}`; };
  const row = (label, kind, on, items) => `<div class="mt-beta-r"><span>${label}</span><div class="mt-seg">` + items.map(([v, t]) =>
    `<button type="button" class="${v === on ? 'on' : ''}" aria-pressed="${v === on}" onclick="mtBetaSet('${kind}',${v},event)">${t}</button>`).join('') + '</div></div>';
  return '<div class="mt-beta">' + row('Вигляд', 'view', view, MT_VIEWS.map((v, i) => [i, `${i + 1}. ${v[0]}`]))
    + row('День', 'day', day, [[0, 'Сьогодні'], ...[next - 1, next + 1, next + 4].map(no => [no, ddmm(no)])]) + '</div>';
}

// ---- Розділ ----
function mtRender() {
  const box = document.getElementById('meters-content');
  if (!box || !mtData) return;
  const view = mtBetaView();
  mtDrawn = mtToday();
  box.innerHTML = mtBetaHtml(view, mtBetaDay)
    + '<div class="mt-h"><b>Показання лічильників</b><span>коли та куди передавати</span></div>'
    + MT_VIEWS[view][1](mtData.services, mtBetaDay || mtDrawn)
    + (mtData.note ? `<p class="mt-note">${escapeHTML(mtData.note)}</p>` : '');
}
function mtParse(raw) {
  const str = (v) => v == null ? '' : String(v).trim(), day = (v) => Number.isInteger(v) && v >= 1 && v <= 31 ? v : 0;
  const services = (raw && Array.isArray(raw.services) ? raw.services : []).filter(Boolean).map(s => ({
    name: str(s.name), icon: Object.keys(MT_ICONS).includes(s.icon) ? s.icon : 'other', company: str(s.company),
    from: day(s.from), to: day(s.to), lastDays: day(s.last_days), readLastDay: s.read_last_day === true,
    text: str(s.text), how: str(s.how), link: /^https:\/\//.test(str(s.link)) ? str(s.link) : ''
  })).filter(s => s.name && s.to && (s.from || s.lastDays));
  return { services, note: str(raw && raw.note) };
}
async function loadMetersData() {
  const failed = () => { if (!mtData) showSectionFailure('meters-content', 'loadMetersData', 'lichylnyky'); };
  if (!yamlReady('lichylnyky', loadMetersData, failed)) return;
  try {
    const res = await fetch('./data/lichylnyky.yaml?v=' + Date.now());
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = mtParse(jsyaml.load(await res.text()));
    if (!data.services.length) throw new Error('у файлі немає жодної послуги зі строками');
    const changed = dataChanged('render_meters', data);
    if (mtData && !changed) return;
    mtData = data;
    mtRender();
  } catch (e) { logSectionError('лічильники', e); invalidateRender('render_meters'); failed(); }
}
// Розділ відкрили (switchAppTab в app.js): уже завантажене — одразу, а файл перечитуємо — раптом строки змінили
function mtOpen() { mtRender(); loadMetersData(); }
// Телефон пролежав з відкритим розділом до наступного дня — перемальовуємо за новою датою
document.addEventListener('visibilitychange', () => { if (!document.hidden && mtData && mtDrawn !== mtToday()) mtRender(); });
