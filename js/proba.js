// «Нове на пробу» — панель угорі головної, лише в беті (?tiles=1): кожен рядок відкриває одну нову функцію.
// Залишаємо функцію — її файл переїжджає в index.html до решти, а рядок звідси зникає. Вигляд — css/proba.css.
const PROBA = [
  { icon: 'bulb', rgb: '255,181,71', title: 'Черга за адресою', sub: 'Вулиця, будинок — і ваша черга світла', go: ev => chOpen(ev) },
  { icon: 'tree', rgb: '61,255,154', title: 'Конкурс ялинок', sub: 'Фото мешканців і голоси до 1 січня', go: ev => ylOpen(ev) },
  { icon: 'chart', rgb: '192,132,252', title: 'Підсумки року', sub: 'Світло, ціни, найчитаніші новини 2026-го', go: ev => psOpen(ev) },
  { icon: 'search', rgb: '56,189,248', title: 'Сторінки для Google', sub: 'Як розділи сайту знаходитимуть у пошуку', go: ev => ggOpen(ev) },
  { icon: 'time', rgb: '255,143,107', title: 'За 30 хвилин до відключення', sub: 'Сповіщення перед кожним відключенням', go: ev => zvOpen(ev) },
  { icon: 'bin', rgb: '110,190,255', title: 'Чистіше у Facebook', sub: 'Бот запитає, чи прибрати вчорашній допис', go: ev => pbBot(ev) }
];
// «Чистіше у Facebook» живе не на сайті, а в боті (server/src/stale.js): тут — як він запитає. Кнопки лише показують, що буде далі
function pbBot(ev, choice) {
  if (ev) ev.stopPropagation();
  const box = vkIn('bot') || vkOpen('bot', 'Чистіше у Facebook', '110,190,255', ''), day = getKyivNow(), next = new Date(day); next.setDate(day.getDate() + 1);
  const d = x => `${x.getDate()} ${OG_MONTHS[x.getMonth()]}`, end = choice === 'off' ? `Зникне з Facebook о 00:00, ${d(next)}. У Telegram лишиться.` : choice === 'keep' ? 'Лишається у Facebook.' : `Прибрати цей допис із Facebook, щойно мине ${d(day)}? У Telegram він лишиться.`;
  const btns = choice === 'off' ? [['keep', 'Не прибирати']] : choice === 'keep' ? [['off', 'Усе ж прибрати']] : [['off', 'Прибрати'], ['keep', 'Залишити']];
  box.innerHTML = `<p class="pb-lead">Щойно у Facebook вийде допис про воду чи екстрене відключення світла, бот напише вам:</p><div class="pb-msg"><b>Адмінка ВО</b><p>Чистіше у Facebook</p><p>«Аварійне відключення водопостачання на місто»</p><p>${end}</p></div><div class="pb-keys">${btns.map(b => `<button type="button" data-c="${b[0]}">${b[1]}</button>`).join('')}</div>`;
  box.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', () => pbBot(null, b.dataset.c)));
}
function probaDraw() {
  const grid = document.querySelector('.tile-home .th-grid');
  if (!grid || document.getElementById('proba')) return;
  const box = document.createElement('section');
  box.id = 'proba'; box.setAttribute('aria-label', 'Нове на пробу');
  box.innerHTML = `<h2>Нове на пробу<small>лише в беті</small></h2>${PROBA.map((p, i) => `<button type="button" class="pb-row" style="--rgb:${p.rgb}" data-proba="${i}"><i>${i + 1}</i>${ogIcon(p.icon)}<span><b>${escapeHTML(p.title)}</b><small>${escapeHTML(p.sub)}</small></span>${ogIcon('next')}</button>`).join('')}`;
  box.addEventListener('click', e => { const b = e.target.closest('[data-proba]'); if (b) PROBA[+b.dataset.proba].go(e); });
  grid.parentNode.insertBefore(box, grid);
}
probaDraw();
