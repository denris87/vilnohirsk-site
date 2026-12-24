// «Підсумки року» (24.12.2026): світло, пальне, найчитаніші новини, канал. Числа — data/pidsumky.yaml, рахує їх скрипт.
// Поки бета (?tiles=1). Екран — js/vikno.js, вигляд — css/pidsumky.css.

let psData = null, psMonth = -1; // місяць, обраний на стовпчиках; -1 — увесь рік
const PS_MON = ['Січ', 'Лют', 'Бер', 'Кві', 'Тра', 'Чер', 'Лип', 'Сер', 'Вер', 'Жов', 'Лис', 'Гру'];

function psOpen(ev) {
  if (ev) ev.stopPropagation();
  psMonth = -1;
  const box = vkOpen('pidsumky', 'Підсумки року', '192,132,252', '<p class="vk-wait">Завантаження…</p>');
  box.addEventListener('click', psClick);
  psLoad().then(psDraw).catch(e => { logSectionError('підсумки року', e); const b = vkIn('pidsumky'); if (b) b.innerHTML = '<p class="vk-wait">Не завантажилось. Перевірте інтернет і спробуйте ще раз</p>'; });
}
function psLoad() {
  if (psData) return Promise.resolve();
  return fetch('./data/pidsumky.yaml?v=' + Date.now()).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }).then(t => { const d = jsyaml.load(t); if (!d || !d.svitlo) throw new Error('порожньо'); psData = d; });
}
const psPrice = v => String(v).replace('.', ',');

function psDraw() {
  const box = vkIn('pidsumky'), d = psData;
  if (!box || !d) return;
  const s = d.svitlo, k = d.kanal || {}, warm = d.teplo;
  const max = Math.max(...s.months.map(m => m.days), 1);
  const bars = s.months.map((m, i) => `<button type="button" class="ps-m" data-ps-m="${i}" aria-label="${escapeHTML(m.name)}: ${m.days} ${vkWord(m.days, 'день', 'дні', 'днів')}"><span class="ps-col"><b>${m.days || ''}</b><i style="height:${m.days ? Math.max(m.days / max * 100, 4) : 0}%"></i></span><span class="ps-mn">${PS_MON[i]}</span></button>`).join('');
  const fuel = d.palne && d.palne.items ? `<section class="nb ps-c" style="--rgb:255,140,66"><h3>${ogIcon('fuel')}Пальне «Укрнафти»</h3><p class="ps-sub">Ціна за літр ${escapeHTML(psDate(d.palne.from))} і тепер</p><div class="ps-fuel">${d.palne.items.map(x => {
    const diff = Number(x.now) - Number(x.was);
    return `<div><b>${escapeHTML(psFuel(x.name))}</b><span>${psPrice(x.was)}</span>${ogIcon('next')}<strong>${psPrice(x.now)}</strong><em>${diff > 0 ? '+' : diff < 0 ? '−' : ''}${psPrice(Math.abs(diff).toFixed(2)).replace(',00', '')} грн</em></div>`;
  }).join('')}</div></section>` : '';
  const news = (d.novyny || []).length ? `<section class="nb ps-c" style="--rgb:56,189,248"><h3>${ogIcon('news')}Найчитаніші новини</h3><ol class="ps-news">${d.novyny.map((n, i) => `<li><a href="${escapeHTML(n.url)}" target="_blank" rel="noopener"><b class="ps-n">${i + 1}</b><span><strong>${escapeHTML(n.title)}</strong><small>${escapeHTML(n.date)} · ${vkShort(n.views)} переглядів</small></span></a></li>`).join('')}</ol></section>` : '';
  box.innerHTML = `<header class="ps-top"><small>Вільногірськ</small><b>${escapeHTML(d.year)}</b><span>Підсумки року</span></header>
    <section class="nb ps-c" style="--rgb:255,181,71"><h3>${ogIcon('bulb')}Світло</h3>
      <div class="ps-hero"><b>${s.days}</b><span>${vkWord(s.days, 'день', 'дні', 'днів')} діяли графіки відключень</span></div>
      <div class="ps-bars" role="group" aria-label="Скільки днів діяли графіки за місяцями">${bars}</div>
      <div id="ps-hours"></div></section>
    <div class="ps-two"><section class="nb ps-t" style="--rgb:255,92,108">${ogIcon('moon')}<b>${escapeHTML(s.dark.hours)}</b><strong>${psHours(s.dark.hours)} без світла</strong><small>Найтемніший день: ${escapeHTML(s.dark.day)}, черга ${escapeHTML(s.dark.queue)}</small></section>
      <section class="nb ps-t" style="--rgb:61,255,154">${ogIcon('sun')}<b>${s.calm.days}</b><strong>${vkWord(s.calm.days, 'день', 'дні', 'днів')} майже без графіків</strong><small>З ${escapeHTML(s.calm.from)} до ${escapeHTML(s.calm.to)}</small></section></div>
    ${fuel}${news}
    ${warm ? `<a class="nb ps-warm" style="--rgb:255,104,190" href="${escapeHTML(warm.url)}" target="_blank" rel="noopener">${ogIcon('heart')}<span><small>Найбільше ваших реакцій — ${vkNum(warm.reactions)}</small><strong>${escapeHTML(warm.title)}</strong><small>${escapeHTML(warm.date)}</small></span></a>` : ''}
    <section class="nb ps-c" style="--rgb:192,132,252"><h3>${ogIcon('send')}«Вільногірськ Online»</h3><div class="ps-kan">
      <div><b>${vkNum(k.posts)}</b><span>${vkWord(k.posts, 'допис', 'дописи', 'дописів')}</span></div><div><b>${vkShort(k.views)}</b><span>переглядів</span></div>
      <div><b>${vkShort(k.reactions)}</b><span>реакцій</span></div>${k.new > 0 ? `<div><b>+${vkNum(k.new)}</b><span>${vkWord(k.new, 'новий підписник', 'нові підписники', 'нових підписників')}</span></div>` : `<div><b>${vkNum(k.subs)}</b><span>підписників</span></div>`}</div></section>
    <p class="ps-thanks">Дякуємо кожному, хто був з нами у ${escapeHTML(d.year)} році</p>
    <button type="button" class="nb-add" style="--rgb:192,132,252" data-ps-share>${ogIcon('share')}Поділитися</button>
    <p class="ps-date">Станом на ${escapeHTML(d.updated)}</p>`;
  psHoursDraw();
}
const psFuel = n => /^\d/.test(n) ? 'А-' + n : n;
const psHours = v => /[,.]/.test(String(v)) ? 'години' : vkWord(Number(v), 'година', 'години', 'годин');
function psDate(v) { const m = String(v).match(/^(\d+)\.(\d+)\./); return m ? `${+m[1]} ${OG_MONTHS[+m[2] - 1]}` : String(v); }
// Години черг: за рік або за місяць, на який натиснули
function psHoursDraw() {
  const box = document.getElementById('ps-hours'), s = psData.svitlo, m = s.months[psMonth], src = m || s.total;
  if (!box) return;
  const mine = String(getSvitloChoice()).split('|')[1] || '';
  document.querySelectorAll('.ps-m').forEach((b, i) => { b.classList.toggle('on', i === psMonth); b.classList.toggle('off', psMonth >= 0 && i !== psMonth); b.setAttribute('aria-pressed', String(i === psMonth)); });
  box.innerHTML = `<p class="ps-sub">Годин без світла ${m ? `за ${escapeHTML(m.name.toLowerCase())}` : 'за рік'}</p><div class="ps-qs">${Object.keys(s.total).map(q => {
    const h = src[q] || 0, d = Math.round(h / 24);
    return `<div class="${q === mine ? 'on' : ''}"><small>${q === mine ? 'Ваша' : 'Черга'} ${escapeHTML(q)}</small><b>${vkNum(h)}</b><span>${d > 1 ? `це ${d} ${vkWord(d, 'доба', 'доби', 'діб')}` : '&nbsp;'}</span></div>`;
  }).join('')}</div><p class="ps-fine">За графіками ЦЕК, без аварійних відключень</p>`;
}
function psClick(e) {
  const m = e.target.closest('[data-ps-m]');
  if (m) { const i = +m.dataset.psM; psMonth = psMonth === i ? -1 : i; psHoursDraw(); return; }
  if (e.target.closest('[data-ps-share]')) psShare();
}
async function psShare() {
  const url = location.origin + '/#pidsumky', title = `Вільногірськ: підсумки ${psData.year} року`;
  if (navigator.share) { try { await navigator.share({ title: title, url: url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); showToast('Посилання скопійовано', 'success'); } catch (e) { showToast(url, 'info'); }
}
if (location.hash === '#pidsumky') { try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {} psOpen(); }
