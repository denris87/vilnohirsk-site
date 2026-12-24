// «Сторінки для Google» — показ у беті: як шість окремих сторінок (/svitlo/, /elektrychky/ …) виглядатимуть у пошуку. Назви й описи —
// з самих сторінок. Коли сторінки відкриємо для всіх, цей файл і рядок у js/proba.js не потрібні. Екран — js/vikno.js, вигляд — css/google.css.
const GG_PAGES = ['svitlo', 'elektrychky', 'potyahy', 'avtobusy', 'komunalni', 'robota'];
function ggOpen(ev) {
  if (ev) ev.stopPropagation();
  vkOpen('google', 'Сторінки для Google', '56,189,248', '<p class="vk-wait">Завантаження…</p>');
  Promise.all(GG_PAGES.map(async p => {
    const r = await fetch(`/${p}/`); if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = new DOMParser().parseFromString(await r.text(), 'text/html');
    return { p: p, title: d.title, text: d.querySelector('meta[name=description]').content };
  })).then(list => {
    const box = vkIn('google'); if (!box) return;
    box.innerHTML = `<p class="gg-lead">Так розділи сайту виглядатимуть у пошуку. Натисніть, щоб відкрити сторінку</p><div class="gg">${list.map(x => `<a href="/${x.p}/" target="_blank" rel="noopener"><span class="gg-s"><img src="/favicon.ico" alt="" width="26" height="26"><span><b>Smart Вільногірськ</b><small>vilnohirsk.online › ${x.p}</small></span></span><strong>${escapeHTML(x.title)}</strong><em>${escapeHTML(x.text)}</em></a>`).join('')}</div>`;
  }).catch(e => { logSectionError('сторінки для Google', e); const box = vkIn('google'); if (box) box.innerHTML = '<p class="vk-wait">Не завантажилось. Перевірте інтернет і спробуйте ще раз</p>'; });
}
