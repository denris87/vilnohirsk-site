// «За 30 хвилин до відключення» (24.12.2026, поки бета): сповіщення перед кожним відключенням своєї черги. Надсилає його
// Notify.gs (notifySoon) тим, хто обрав тему svitlo_soon. Тут — ця тема в «Сповіщеннях» кабінету й екран зі зразком: текст
// той самий, що надішле Notify.gs (міняємо — разом). Екран — js/vikno.js, вигляд — css/zavchasno.css.
const ZV_ID = 'svitlo_soon', ZV_RGB = '255,181,71';
PUSH_CATEGORIES.splice(PUSH_CATEGORIES.findIndex(c => c.id === 'svitlo') + 1, 0,
  { id: 'svitlo_soon', icon: '💡', name: 'За 30 хв до відключення', desc: 'Перед кожним відключенням вашої черги', group: 'Важливе', defaultOn: false });
NX_PUSH[ZV_ID] = 'time';

// Найближче відключення, про яке ще скажемо (попереджаємо з 06:00 до 23:00): своєї черги, а не обрано — будь-якої.
// Відключення до півночі, що триває й завтра, — до завтрашнього кінця. → { start, hits: [{ queue, end }] } або null
function zvNext() {
  const my = getSvitloChoice(), now = svitloNowMin(), list = [], cuts = d => {
    const out = {};
    (d ? d.providers : []).forEach(p => (Array.isArray(p.queues) ? p.queues : []).forEach(q => { if (q && q.queue != null) out[svitloQueueId(p, q)] = svitloQueueState((q.slots || []).filter(Boolean), 1).merged; }));
    return out;
  };
  const days = [cuts(svitloTodayData()), cuts(svitloNextData())];
  days.forEach((d, i) => Object.keys(d).forEach(id => { if (!my || id === my) d[id].forEach(r => {
    const say = r[0] - 30, on = !i && r[1] >= 1440 && days[1][id] && days[1][id][0];
    if ((i || say > now) && say >= 360 && say < 1380) list.push({ at: i * 1440 + r[0], start: r[0], queue: id.split('|').pop(), end: on && !on[0] ? on[1] : r[1] });
  }); }));
  if (!list.length) return null;
  const at = Math.min.apply(null, list.map(x => x.at)), hits = list.filter(x => x.at === at);
  return { start: hits[0].start, hits: hits };
}
function zvSample() {
  const n = zvNext() || { start: 1080, hits: [{ queue: getSvitloChoice().split('|').pop() || '2.2', end: 1260 }] };
  return { at: svitloClock(n.start - 30), title: `💡 ${Math.floor(n.start / 60) === 11 ? 'Об' : 'О'} ${svitloClock(n.start)} вимкнуть світло`, body: n.hits.map(h => `Черга ${h.queue}: без світла до ${svitloClock(h.end)}`) };
}
function zvOn() { return cabPushSubscribed() && getCurrentCategories().includes(ZV_ID); }

function zvOpen(ev) {
  if (ev) ev.stopPropagation();
  const box = vkOpen('zavchasno', 'За 30 хвилин до відключення', ZV_RGB, '');
  vk.again = zvDraw; // повернулись із кабінету — стан міг змінитись
  box.addEventListener('click', e => {
    const q = e.target.closest('[data-act="kb-q-set"]'), go = e.target.closest('[data-zv]');
    if (q) { kbQueueSet(q.dataset.id); zvDraw(); } else if (go) zvTurn(go.dataset.zv === '1', go);
  });
  zvDraw();
}
function zvDraw() {
  const box = vkIn('zavchasno');
  if (!box) return;
  const s = zvSample(), on = zvOn(), q = getSvitloChoice().split('|').pop(), btns = kbQueueBtns(!getSvitloChoice());
  box.innerHTML = `<div class="zv-scr"><time>${s.at}</time><div class="zv-n"><img src="./apple-touch-icon.png" alt="" width="42" height="42"><span><b>${escapeHTML(s.title)}</b>${s.body.map(t => `<em>${escapeHTML(t)}</em>`).join('')}</span></div></div>
    ${btns ? `<section class="nb zv-q" style="--rgb:${ZV_RGB}"><h3>${ogIcon('bulb')}<span>${q ? `Про чергу ${escapeHTML(q)}` : 'Про всі черги'}</span></h3>${btns}${typeof chBtnHtml === 'function' ? chBtnHtml() : ''}</section>` : ''}
    ${on ? `<div class="zv-on">${ogIcon('check')}Попередження увімкнено</div><button type="button" class="nb-add" data-zv="0">Вимкнути</button>` : `<button type="button" class="nb-add zv-go" data-zv="1">${ogIcon('bell')}Попереджати мене</button>`}
    <p class="zv-p">Уночі, з 23:00 до 06:00, не турбуємо</p>`;
}
async function zvTurn(on, btn) {
  const rest = l => l.filter(x => x !== ZV_ID);
  if (!cabPushSubscribed()) { // сповіщень на цьому пристрої ще немає — у «Сповіщення» кабінету, де ця тема вже обрана
    const step = document.documentElement.classList.contains('section-open') ? 'pushState' : 'replaceState';
    vkAway(true); openCabinet(null, 'push');
    try { history[step]({ tileSection: 'cabinet', sub: 'push', back: 'vk' }, ''); } catch (e) {}
    cabPushDraft = rest(cabPushSaved()).concat(ZV_ID); renderCabPush();
    return;
  }
  btn.disabled = true;
  await savePushPreferences(rest(getCurrentCategories()).concat(on ? ZV_ID : []));
  zvDraw();
}
