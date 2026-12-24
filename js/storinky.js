// Окремі сторінки розділів для пошуку Google: /svitlo/, /elektrychky/, /potyahy/, /avtobusy/, /komunalni/, /robota/ (24.12.2026).
// Дані — ті самі, що й на сайті, тож сторінки оновлюються самі. Поки бета: у кожній сторінці стоїть noindex, у sitemap їх немає.
// Відкриваємо для всіх — прибрати noindex, дописати адреси в sitemap.xml і посилання на них унизу головної. Вигляд — css/storinky.css.
(function () {
  const MON = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const get = async url => { const r = await fetch(url + (url[0] === '/' ? '?v=' + Date.now() : '')); if (!r.ok) throw new Error('HTTP ' + r.status); return r; };
  const json = async url => (await get(url)).json(), yaml = async url => jsyaml.load(await (await get(url)).text()) || {};
  // Дати: «24.12.2026» чи «2026-12-24» → «2026-12-24»; сьогодні — за Києвом
  const iso = v => { const m = String(v || '').match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : String(v || '').slice(0, 10); };
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(new Date());
  const day = v => { const p = iso(v).split('-'); return `${+p[2]} ${MON[+p[1] - 1]}`; };
  const off = v => Math.round((Date.parse(iso(v)) - Date.parse(today)) / 864e5);
  const mins = t => { const m = String(t).match(/(\d{1,2}):(\d{2})/); return m ? m[1] * 60 + +m[2] : 1e6; };
  const word = (n, one, few, many) => { const a = n % 100, b = n % 10; return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many; };
  const card = (html, cls) => `<section class="c${cls ? ' ' + cls : ''}">${html}</section>`;

  // Дійсні сьогодні — окремо, а з наступної дати — під своїм «З 26 грудня»
  function byDate(list) {
    const now = list.filter(x => (!x.from || iso(x.from) <= today) && (!x.until || iso(x.until) >= today)), dates = [...new Set(list.filter(x => x.from && iso(x.from) > today).map(x => iso(x.from)))].sort();
    return [{ title: '', list: now }].concat(dates.map(d => ({ title: `З ${day(d)}`, list: list.filter(x => x.from && iso(x.from) === d) }))).filter(g => g.list.length);
  }
  const stops = (rows, home) => rows && rows.length ? `<details><summary>Усі зупинки</summary><ol>${rows.map(r => `<li${home.test(r[0]) ? ' class="here"' : ''}><span>${esc(r[0])}</span><b>${esc(r[1])}</b></li>`).join('')}</ol></details>` : '';
  const trip = (time, name, route, more, rows) => `<article class="t"><b class="tm">${esc(time)}</b><div><strong>${esc(route)}</strong><small>${esc(name)}${more ? ' · ' + more : ''}</small>${stops(rows, /^Вільногірськ/)}</div></article>`;

  // «№37: з 26/12/2026 щоденно» → «щоденно»; ходить не щодня — так, як пише Укрзалізниця
  const often = t => { const l = String(t || '').split('\n').filter(Boolean); return l.length && l.every(x => /щоденно$/.test(x.trim())) ? 'щоденно' : l.join('; '); };
  // Ім'я приватної людини на сторінці для пошуку не показуємо, лише телефон
  const firm = s => /^(ФОП\s+)?[А-ЯІЇЄҐ'’-]+\s+[А-ЯІЇЄҐ'’-]+\s+[А-ЯІЇЄҐ'’-]+(ВИЧ|ВНА)$/i.test(String(s || '').trim()) ? 'Приватний підприємець' : String(s || '').length === 100 ? String(s).trimEnd() + '…' : String(s || ''); // довгу назву джерело обрізає на сотому знаку

  const PAGES = {
    async svitlo() {
      const [cur, prev, adr] = await Promise.all([yaml('/data/svitlo.yaml'), yaml('/data/svitlo-prev.yaml').catch(() => null), yaml('/data/cherhy.yaml').catch(() => null)]);
      const days = [prev, cur].filter(d => d && d.show !== false && d.providers && (off(d.updated) === 0 || off(d.updated) === 1)).filter((d, i, a) => a.findIndex(x => iso(x.updated) === iso(d.updated)) === i || d === cur);
      const row = (p, q) => {
        const s = (q.slots || []).filter(Boolean), m = s.reduce((n, x) => { const t = x.split(/[-–]/); return n + mins(t[1]) - mins(t[0]); }, 0), h = m / 60;
        return `<div class="q"><b>${esc(q.queue)}</b><small>${esc(p.name)}</small><p>${s.length ? s.map(x => `<i>${esc(x.replace('-', '–'))}</i>`).join('') : '<i class="ok">Без відключень</i>'}</p>${s.length ? `<em>${String(Math.round(h * 10) / 10).replace('.', ',')} ${h % 1 ? 'години' : word(h, 'година', 'години', 'годин')} без світла</em>` : ''}</div>`;
      };
      const plan = days.length ? days.map(d => card(`<h2>${off(d.updated) ? 'Завтра' : 'Сьогодні'}, ${day(d.updated)}</h2>${d.providers.map(p => (p.queues || []).map(q => row(p, q)).join('')).join('')}`)).join('') : card('<h2>Графіка на сьогодні немає</h2><p>Щойно ЦЕК чи ДТЕК його оприлюднить, він з\'явиться тут.</p>');
      // Одна черга — кілька списків (місто й села): разом, під своєю назвою
      const lists = adr && adr.lists ? adr.lists : [], ids = [...new Set(lists.map(l => `${l.name}|${l.queue}`))];
      const where = ids.length ? card(`<h2>Яка черга у вашого будинку</h2>${ids.map(id => { const own = lists.filter(l => `${l.name}|${l.queue}` === id); return `<details><summary>Черга ${esc(own[0].queue)} · ${esc(own[0].name)}</summary>${own.map(l => `${l.place ? `<h3>${esc(l.place)}</h3>` : ''}<ul>${(l.streets || []).map(s => { const c = String(s).indexOf(':'); return `<li><b>${esc(c < 0 ? s : s.slice(0, c))}</b>${c < 0 ? ' — уся вулиця' : esc(s.slice(c))}</li>`; }).join('')}</ul>`).join('')}</details>`; }).join('')}`, 'adr') : '';
      return plan + where;
    },
    async elektrychky() {
      const d = await json('https://vilnohirsk-trains-production.up.railway.app/api/trains'), to = x => /→\s*(Дніпро|Горяїнове)/.test(x.route || '') ? 'На Дніпро' : 'На П\'ятихатки';
      return byDate((d.trains || []).filter(Boolean)).map(g => (g.title ? `<h2 class="g">${g.title}</h2>` : '') + `<div class="two">${['На Дніпро', 'На П\'ятихатки'].map(w => {
        const list = g.list.filter(x => to(x) === w).sort((a, b) => mins(a.time) - mins(b.time));
        return list.length ? card(`<h2>${w}</h2>${list.map(x => { const s = x.fullSchedule || [], end = s[s.length - 1]; return trip(x.time, '№ ' + String(x.number).replace(/\s*new/i, ''), x.route, end ? `прибуття ${esc(end[1])}` : '', s); }).join('')}`) : '';
      }).join('')}</div>`).join('');
    },
    async potyahy() {
      const d = await json('https://grateful-enthusiasm-production-c1cc.up.railway.app/schedule');
      return byDate((d.trains || []).filter(Boolean)).map(g => card(`<h2>${g.title || 'Зараз'}</h2>${g.list.sort((a, b) => mins(a.time) - mins(b.time)).map(x => trip(x.time, '№ ' + x.number, x.route, x.until ? `до ${day(x.until)}` : esc(often(x.periodicityText)), (x.stops || []).map(s => [s.station, s.time]))).join('')}`)).join('');
    },
    async avtobusy() {
      const d = await json('https://vilnohirskbuses-production.up.railway.app/api/buses');
      const line = r => { const a = Array.isArray(r) ? r : [r.label, r.time]; return `<li><span>${esc(a[0])}</span><b>${esc(a[1])}</b></li>`; };
      return (d.buses || []).filter(Boolean).map(b => card(`<h2>${esc(b.route)}</h2><div class="dirs">${(b.directions || []).map(x => `<div><h3>${esc(x.title)}</h3><ol>${(x.rows || []).map(line).join('')}</ol></div>`).join('')}</div>${b.note ? `<p class="n">${esc(b.note).replace(/\n/g, '<br>')}</p>` : ''}`)).join('');
    },
    async komunalni() {
      const d = await yaml('/data/komunalni.yaml');
      const price = (x, t, unit) => { const soon = x.new && t.new_from && iso(t.new_from) > today, p = x.new && t.new_from && !soon ? x.new : x.price; return `<li><span>${esc(x.name || '')}${x.hours ? `, ${esc(x.hours)}` : ''}</span><b>${esc(p)} <small>${esc(x.unit || unit || '')}</small>${soon ? `<em>з ${day(t.new_from)} — ${esc(x.new)}</em>` : ''}</b></li>`; };
      const tariffs = (d.tariffs || []).map(t => card(`<h2>${esc(t.name)}</h2><ol>${t.price ? price({ name: 'Ціна', price: t.price }, t, t.unit) : ''}${(t.zones || []).map(z => price(z, t, t.unit)).join('')}${(t.rows || []).map(r => price(r, t)).join('')}${t.extra ? (t.extra.rows || []).map(r => price({ ...r, name: `${t.extra.name.split(' ')[0]} ${r.name}` }, t, t.extra.unit)).join('') : ''}</ol>${t.note ? `<p class="n">${esc(t.note)}</p>` : ''}`)).join('');
      const when = m => m.last_days ? `останні ${m.last_days} дні місяця та з 1 по ${m.to} число` : `з ${m.from} по ${m.to} число`;
      const meters = (d.services || []).filter(s => s.meter).map(s => { const m = s.meter; return `<li><span><strong>${esc(s.name)}</strong>${esc(m.company || s.company)}</span><b>${when(m)}${m.phones ? m.phones.map(p => `<a href="tel:+38${esc(p.replace(/\D/g, ''))}">${esc(p)}</a>`).join('') : m.link ? `<a href="${esc(m.link)}" rel="noopener">Передати ${esc(m.how || '')}</a>` : ''}</b></li>`; }).join('');
      return `<div class="two">${tariffs}</div>${card(`<h2>Коли передавати показання</h2><ol class="m">${meters}</ol>${d.note ? `<p class="n">${esc(d.note)}</p>` : ''}`)}`;
    },
    async robota() {
      const d = await json('https://vilnohirsk-jobs-api-production.up.railway.app/api/jobs'), list = (Array.isArray(d) ? d : []).filter(Boolean), key = x => String(x.date || '').split('.').reverse().join('');
      const up = s => { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }, hours = x => (String(x.description || '').match(/Графік:\s*([^\n]+)/) || [])[1] || '';
      return `<p class="count">${list.length} ${word(list.length, 'вакансія', 'вакансії', 'вакансій')} центру зайнятості</p><div class="two">${list.sort((a, b) => key(b).localeCompare(key(a))).map(x => card(`<h2>${esc(up(x.title))}</h2><p class="sal">${esc(x.salary || 'Зарплата за домовленістю')}</p><p>${esc(firm(x.company))}</p>${hours(x) ? `<p class="n">${esc(up(hours(x)))}</p>` : ''}${x.phone ? `<a class="tel" href="tel:${esc(x.phone)}">${esc(String(x.phone).replace(/^\+38(\d{3})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4'))}</a>` : ''}`, 'job')).join('')}</div>`;
    }
  };
  const box = document.getElementById('data'), page = PAGES[document.body.dataset.p];
  const draw = () => page().then(html => { box.innerHTML = html; }).catch(e => { console.error('сторінка', e); box.innerHTML = card('<h2>Не завантажилось</h2><p>Перевірте інтернет і оновіть сторінку.</p>'); });
  if (box && page) { draw(); document.addEventListener('visibilitychange', () => { if (!document.hidden && !document.querySelector('details[open]')) draw(); }); }
})();
