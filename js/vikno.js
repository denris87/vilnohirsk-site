// Розділ на весь екран для нового на сайті (конкурс, підсумки року): шапка «Назад», під нею вміст.
// Своєї вкладки в index.html не потребує. Системна кнопка «Назад» телефона закриває саме його. Вигляд — css/vikno.css.

const VK_ICONS = {
  tree: 'M12 2.8 7.4 9h2.4l-4 5.4h3L4.6 19.6h14.8l-4.2-5.2h3l-4-5.4h2.4zM12 19.6v2',
  trophy: 'M8 4h8v5.4a4 4 0 0 1-8 0zM8 5.6H4.6c0 3 1.3 4.7 3.6 5M16 5.6h3.4c0 3-1.3 4.7-3.6 5M12 13.4v3.6M8.4 20.2h7.2M9.8 17h4.4',
  chart: 'M4 20h16M7 16.6v-5M12 16.6V5M17 16.6V9',
  moon: 'M19.6 14.4A8.2 8.2 0 0 1 9.6 4.4a8.2 8.2 0 1 0 10 10z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.6v2M12 19.4v2M2.6 12h2M19.4 12h2M5.4 5.4l1.4 1.4M17.2 17.2l1.4 1.4M18.6 5.4l-1.4 1.4M6.8 17.2l-1.4 1.4',
  eye: 'M2.6 12C4.8 8 8 6 12 6s7.2 2 9.4 6c-2.2 4-5.4 6-9.4 6s-7.2-2-9.4-6zM12 9.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2z'
};
Object.keys(VK_ICONS).forEach(k => { if (!OG_ICONS[k]) OG_ICONS[k] = VK_ICONS[k]; }); // що вже є на сайті, лишається як було

let vk = null; // відкритий розділ: { el, id, from }

function vkOpen(id, title, rgb, html) {
  if (vk) vkShut();
  const el = document.createElement('div');
  el.className = 'vk'; el.id = 'vk-' + id; el.tabIndex = -1;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', title);
  el.style.setProperty('--rgb', rgb); el.style.setProperty('--sec', rgb);
  el.innerHTML = `<div class="vk-bar"><button type="button" class="sb-back" aria-label="Назад">${ogIcon('prev')}Назад</button><b class="sb-title">${escapeHTML(title)}</b></div><div class="vk-body"><div class="vk-in">${html}</div></div>`;
  el.querySelector('.sb-back').addEventListener('click', vkBack);
  el.addEventListener('click', e => e.stopPropagation()); // розділи під цим екраном кліків не бачать
  el.addEventListener('keydown', e => { if (e.key === 'Escape' && !document.querySelector('.custom-modal-overlay.active, .image-modal.active')) { e.preventDefault(); vkBack(); } });
  vk = { el: el, id: id, from: document.activeElement };
  document.body.appendChild(el); document.documentElement.classList.add('vk-on');
  try { history.pushState(Object.assign({}, history.state, { vk: id }), ''); } catch (e) {}
  el.focus({ preventScroll: true });
  return el.querySelector('.vk-in');
}
// Поверх відкрили кабінет (щоб увійти) — екран лишається й чекає під ним; «Назад» у popstate повертає його
// vk.again — перемалювати, коли повернулись
function vkAway(away) { const was = vk && vk.el.hidden; if (vk) vk.el.hidden = away; document.documentElement.classList.toggle('vk-on', !!vk && !away); if (was && !away && vk.again) vk.again(); }
function vkBack() { if (history.state && history.state.vk) history.back(); else vkShut(); }
function vkShut() {
  if (!vk) return;
  const from = vk.from; vk.el.remove(); vk = null;
  document.documentElement.classList.remove('vk-on');
  if (from && from.isConnected && from.focus) from.focus({ preventScroll: true });
}
// Вміст відкритого розділу; закрили чи відкрили інший — null (дані могли прийти запізно)
function vkIn(id) { return vk && vk.id === id ? vk.el.querySelector('.vk-in') : null; }
window.addEventListener('popstate', e => { if (!vk || vk.el.hidden && e.state && e.state.tileSection === 'cabinet') return; if (e.state && e.state.vk === vk.id) vkAway(false); else vkShut(); });

// «1 592», «20,7 млн»
function vkNum(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0'); }
function vkShort(n) { return n >= 1e6 ? String(Math.round(n / 1e5) / 10).replace('.', ',') + '\u00a0млн' : n >= 1e4 ? String(Math.round(n / 100) / 10).replace('.', ',') + '\u00a0тис.' : vkNum(n); }
// 1 день, 2 дні, 5 днів
function vkWord(n, one, few, many) { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many; }
