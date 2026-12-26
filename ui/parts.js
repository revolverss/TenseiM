'use strict';
// Собственные значки, логотип, виджет времени, меню, история, закладки, загрузки, выезжающие панели.

// Двухцветные значки: до черты рисуется цветом текста, после неё цветом темы.
const ICONS = {
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z|M5 20c.6-4 3.300-6 7-6s6.400 2 7 6', cloud: 'M7.500 18.500a4 4 0 0 1-.6-7.950A5.500 5.500 0 0 1 17.500 10a4.300 4.300 0 0 1-.7 8.500|M12 19v-6M9.500 15l2.500-2.500 2.500 2.500',
  send: 'M20.500 4L3.500 10.800l5.500 2.200 2 6.500 3-3.500 4.500 3.200z|M9 13l7-5.500',
  key: 'M8 8.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9z|M11.200 9.800L18.500 5M15.500 7l2 3', eye: 'M3 12c4.500-7 13.500-7 18 0-4.500 7-13.500 7-18 0z|M12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z', globe: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z|M4 12h16M12 4c-4.500 5-4.500 11 0 16M12 4c4.500 5 4.500 11 0 16', words: 'M4 6h9M8.500 4v2M6 6c.8 3.500 3.500 6 6.500 7M11.500 6c-.8 3.500-3.500 6-6.500 7|M12.500 20l3.700-9 3.800 9M13.800 17h4.900',
  puzzle: 'M5 9h4a2.200 2.200 0 1 1 4 0h4v4a2.200 2.200 0 1 1 0 4v3H5z|M8.500 13v3.500',
  power: 'M12 4v8|M7.500 7a7 7 0 1 0 9 0', tick: 'M5 12.500l4.500 4.500L19 7.500',
  side: 'M7 5h10a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z|M8.500 9v6', back: 'M11 6l-6 6 6 6|M10 12h9', fwd: 'M13 6l6 6-6 6|M14 12H5',
  reload: 'M18.300 8.500A7.300 7.300 0 1 0 19.200 13.500|M19 4v4.500h-4.500', stop: 'M7 7l10 10|M17 7L7 17',
  star: 'M8 4h8a2 2 0 0 1 2 2v14l-6-4.500L6 20V6a2 2 0 0 1 2-2z|M12 7.500v5M9.500 10h5', down: 'M5 15v2a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-2|M12 4v10M8 10.500l4 4 4-4',
  gauge: 'M5 17.500a8.500 8.500 0 1 1 14 0|M12 14l3.500-4.500', menu: 'M4 8L20 8|M10 16L20 16', plus: 'M12 5v14|M5 12h14', x: 'M7 7l10 10|M17 7L7 17',
  min: 'M6 15h12', max: 'M5 11V5h6|M19 13v6h-6', unmax: 'M11 5v6H5|M13 19v-6h6', wx: 'M6 6l12 12|M18 6L6 18',
  search: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13z|M15.500 15.500L20 20', lock: 'M8 11h8a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2z|M8.500 11V8a3.500 3.500 0 0 1 7 0v3', open: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z|M4 12h16M12 4c5 5 5 11 0 16M12 4c-5 5-5 11 0 16',
  mask: 'M3 9c6-2 12-2 18 0-1 7-6 8-9 4-3 4-8 3-9-4z|M7 11h2.500M14.500 11H17', reborn: 'M5 12a7 7 0 1 0 2.200-5.100M5 4v4h4|M12 8.500V12l2.500 2', hist: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z|M12 8v4l3 2',
  print: 'M7 9V4h10v5M7 17H5V9h14v8h-2|M8 14h8v6H8z', full: 'M4 9V4h5M20 15v5h-5|M20 9V4h-5M4 15v5h5', code: 'M8 7l-5 5 5 5M16 7l5 5-5 5|M13.500 5l-3 14', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9|M15 4.800v4.400M9 14.800v4.400',
  sound: 'M5 10v4h3l4 4V6L8 10z|M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11', swap: 'M4 9h13M13 5l4 4-4 4|M20 16H8M11 13l-3 3 3 3', first: 'M5 5h14|M12 20V9M8 13l4-4 4 4', last: 'M5 19h14|M12 4v11M8 11l4 4 4-4', up: 'M12 19V6|M7 11l5-5 5 5', dn: 'M12 5v13|M7 13l5 5 5-5',
  dock: 'M4 5h16v14H4z|M14 5v14M16.500 9h1M16.500 12h1', sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z|M12 3v1.500M12 19.500V21M3 12h1.500M19.500 12H21M5.600 5.600l1.100 1.100M17.300 17.300l1.100 1.100M5.600 18.400l1.100-1.100M17.300 6.700l1.100-1.100', night: 'M19 14A8 8 0 0 1 10 5a7.500 7.500 0 1 0 9 9z|M17 4v4M15 6h4', clouds: 'M7 19a4 4 0 0 1-.500-7.950A5.500 5.500 0 0 1 17 10.500a4.300 4.300 0 0 1-.500 8.500z|M8 6.500a5 5 0 0 1 7-1M19.500 8.500a4 4 0 0 1 2 3.500',
  cloudsun: 'M8 20a3.500 3.500 0 0 1-.400-6.950A4.800 4.800 0 0 1 16.800 12.500a3.800 3.800 0 0 1-.500 7.500z|M6.200 9.800A4 4 0 0 1 13 6.500M9.500 2v1.500M3.500 4.500l1 1M2 10.500h1.500M15.500 4.500l-1 1', cloudmoon: 'M8 20a3.500 3.500 0 0 1-.400-6.950A4.800 4.800 0 0 1 16.800 12.500a3.800 3.800 0 0 1-.500 7.500z|M12.500 3a5 5 0 0 0 7 6 5 5 0 0 1-2 2.500M12.500 3a5 5 0 0 0-2.500 3.500',
  rain: 'M7 15a4 4 0 0 1-.500-7.950A5.500 5.500 0 0 1 17 6.500a4.300 4.300 0 0 1-.500 8.500z|M8.500 18l-1 2.500M12.500 18l-1 2.500M16.500 18l-1 2.500', snowy: 'M7 15a4 4 0 0 1-.500-7.950A5.500 5.500 0 0 1 17 6.500a4.300 4.300 0 0 1-.500 8.500z|M8 18.500h.01M12 18.500h.01M16 18.500h.01M10 21h.01M14 21h.01', storm: 'M7 15a4 4 0 0 1-.500-7.950A5.500 5.500 0 0 1 17 6.500a4.300 4.300 0 0 1-.500 8.500|M12.500 12l-2.500 4.500h4L11.500 21', fog: 'M7 13a4 4 0 0 1-.500-7.950A5.500 5.500 0 0 1 17 4.500a4.300 4.300 0 0 1-.500 8.500z|M4 16.500h12M8 20h12', mute: 'M5 10v4h3l4 4V6L8 10z|M16 10l4 4M20 10l-4 4', pin: 'M9 4h6l-1 6 3 3H7l3-3z|M12 13v7', copy: 'M8 8h11v11H8z|M5 15V5h10', moon: 'M19 14A8 8 0 0 1 10 5a7.500 7.500 0 1 0 9 9z|M16 5h3l-3 4h3',
  brush: 'M19 5l-8 8|M11 13c-3-1-5 1-5 4 0 1-1 2-2 2 5 2 9 0 9-4z', spark: 'M12 4c1 5 3 7 8 8-5 1-7 3-8 8-1-5-3-7-8-8 5-1 7-3 8-8z', home: 'M5 11l7-6 7 6v8H5z|M12 19v-4', shield: 'M12 4l7 2.500V12c0 4-3 6.500-7 8-4-1.500-7-4-7-8V6.500z|M9 12l2.200 2.200L15 10', keys: 'M3 7h18v10H3z|M7 11h.01M12 11h.01M17 11h.01M8 14h8', info: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z|M12 11v5M12 8h.01',
  folder: 'M4 6h6l2 2h8v11H4z|M8 14h8', pause: 'M9 6v12|M15 6v12', play: 'M8 5l11 7-11 7z', layout: 'M4 5h16v14H4z|M4 10h16', image: 'M4 5h16v14H4z|M4 16l5-5 4 4 3-3 4 4M15 9h.01', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z|M12 8v4h3.500', trash: 'M6 8l1 12h10l1-12|M4 6h16M10 4h4',
  bartop: 'M4 5h16v14H4z|M4 9.500h16M7 7.200h.01M10 7.200h7', shape: 'M8 4h12v12l-4 4H4V8z|M9 12h6', frame: 'M4 9V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3|M20 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4',
  split: 'M5 5h5v14H5z|M14 5h5v14h-5z', pip: 'M4 5h16v14H4z|M12 12h6v5h-6z', shot: 'M4 8h4l1.500-2.500h5L16 8h4v11H4z|M12 10.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', note: 'M5 4h14v11l-5 5H5z|M8.500 9h7M8.500 13h4', chat: 'M4 5h16v11H11l-4 4v-4H4z|M8 9.500h8M8 12.500h5', pen: 'M5 19l1-4L16 5l3 3L9 18z|M14 7l3 3', arrow: 'M5 19L19 5|M10 5h9v9', type: 'M5 6h14|M12 6v13', undo: 'M8 6L4 10l4 4|M4 10h10a5 5 0 0 1 0 10h-3',
  game: 'M7 8h10a4 4 0 0 1 4 4.500l-.6 3.500a2.200 2.200 0 0 1-4 .8L15 15H9l-1.400 1.800a2.200 2.200 0 0 1-4-.8L3 12.500A4 4 0 0 1 7 8z|M8 10v3M6.500 11.500h3M15.500 10.500h.01M17.500 12.500h.01'
};
function icon(n) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.style.fill = 'none';
  ICONS[n].split('|').forEach((d, i) => {
    const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', d); p.setAttribute('pathLength', 1); if (i) p.setAttribute('class', 'a');
    for (const [k, v] of Object.entries({ fill: i ? 'none' : 'inherit', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) p.setAttribute(k, v); s.append(p);
  });
  return s;
}
const setIcon = (b, n) => { if (b.ic !== n) { b.ic = b.dataset.is = n; b.replaceChildren(icon(n)); } };

// ---------- логотип: буквы нарисованы линиями, а не взяты из шрифта ----------
const GLYPHS = [['M0 3H30M15 14V41', '', 30], ['M0 3H27M0 41H27', 'M0 22H20', 27], ['M0 41V3L28 41V3', '', 28], ['M28 3H9.500a9.500 9.500 0 0 0 0 19h9a9.500 9.500 0 0 1 0 19H0', '', 28], ['M0 3H27M0 41H27', 'M0 22H20', 27], ['M0 3V41', '', 0], ['M0 41V3L18 24 36 3V41', '', 36]];
function logo() {
  let x = 5, out = ''; GLYPHS.forEach(([d, a, w], i) => { out += `<g transform="translate(${x} 0)" style="--i:${i}"><path pathLength="1" d="${d}"/>${a ? `<path pathLength="1" class="a" d="${a}"/>` : ''}</g>`; x += w + 17; });
  const e = h('div', { class: 'logo ' + S.logo, role: 'img', 'aria-label': 'TenseiM' });
  e.innerHTML = `<svg viewBox="0 0 ${x - 12} 44"><defs><linearGradient id="lg" gradientUnits="userSpaceOnUse" x1="0" x2="${x - 12}" y1="0" y2="0"><stop class="s1"/><stop offset="1" class="s2"/></linearGradient></defs>${out}</svg>`; return e;
}

// ---------- меню ----------
function menu() {
  const go = fn => () => { closePop(); fn(); }, page = p => go(() => send('open', { page: p }));
  const big = (ic, name, key, fn) => h('button', { type: 'button', class: 'mt g', title: key || name, onclick: go(fn) }, icon(ic), h('span', {}, name));
  const act = (ic, name, fn) => h('button', { type: 'button', class: 'ib g', title: name, 'aria-label': name, onclick: go(fn) }, icon(ic));
  let zv; const z = (d, l, t) => h('button', { type: 'button', title: t, onclick: () => send('zoom', { d }) }, l), web = !internal(cur());
  const head = h('div', { class: 'mhead' }, logo(), modeSeg()); head.style.backgroundImage = `linear-gradient(90deg,rgba(0,0,0,.62),rgba(0,0,0,.25)),url("${picUrl(picId(), S.pic === 'own' ? '' : '-s')}")`;
  const p = openPop('menu', under(bMenu, 348), 348, [head,
    h('div', { class: 'mgrid' }, big('plus', 'Вкладка', 'Новая вкладка (Ctrl+T)', () => send('newTab')), big('mask', 'Приватная', 'Приватная вкладка (Ctrl+Shift+N)', () => send('newTab', { private: true })), big('reborn', 'Вернуть', 'Вернуть закрытую вкладку (Ctrl+Shift+T)', () => send('reborn')), big('split', T.pair?.on ? 'Один сайт' : 'Рядом', 'Два сайта рядом (Ctrl+Shift+E)', () => splitPick()), big('pip', 'Видео', 'Видео поверх окон', () => send('pip')), big('shot', 'Снимок', 'Выделить и подписать часть страницы (Ctrl+Shift+S)', () => send('shot'))),
    h('div', { class: 'mlist' }, h('button', { type: 'button', class: 'mi g', onclick: go(() => palette_()) }, icon('search'), h('span', {}, 'Поиск по всему'), h('small', {}, 'Ctrl+K')), [['note', 'Заметки', 'notes', ''], ['star', 'Закладки', 'bookmarks', marks.length || ''], ['hist', 'История', 'history', 'Ctrl+H'], ['ring', 'Круг перерождений', 'ring', 'Ctrl+Shift+H'], ['down', 'Загрузки', 'downloads', 'Ctrl+J'], ['gear', 'Настройки', 'settings', 'Ctrl+,']].map(([ic, n, k, s]) => h('button', { type: 'button', class: 'mi g', onclick: page(k) }, icon(ic), h('span', {}, n), h('small', {}, String(s)))),
      web || guideOn ? h('button', { type: 'button', class: 'mi g', onclick: go(() => guideGo()) }, icon('book'), h('span', {}, 'Гайд поверх игры'), h('small', {}, GKEYS[S.guideKey])) : null,
      // кнопки, которые не поместились в узком окне
      tbTucked().map(x => tbMenuRow(x, go))),
    h('div', { class: 'mfoot' + (web ? '' : ' off') }, h('div', { class: 'zoom' }, z(-.1, '−', 'Уменьшить страницу'), zv = z(0, '100%', 'Сбросить масштаб'), z(.1, '+', 'Увеличить страницу')), act('search', 'Найти на странице (Ctrl+F)', () => send('find')), act('words', 'Перевести страницу', () => trGo()), act('print', 'Печать (Ctrl+P)', () => send('print')), act('code', 'Инструменты разработчика (F12)', () => send('devtools')), act('full', 'На весь экран (F11)', () => send('win', { act: 'full' })))], 'menu');
  if (!p) return; bMenu.classList.add('on'); p.zv = zv; if (web) send('zoom', { d: 'get' }); else p.querySelectorAll('.mfoot button').forEach(b => { b.disabled = !b.title.startsWith('На весь'); });
}

// ---------- общие части страниц ----------
const head = (name, sub, ...right) => h('header', { class: 'phead' }, h('div', {}, h('h1', {}, name), h('p', { class: 'sub', id: 'psub' }, sub)), h('div', { class: 'btns' }, right));
const finder = (text, fn, right) => { let t; const i = h('input', { type: 'text', placeholder: text, 'aria-label': text, oninput: () => { clearTimeout(t); t = setTimeout(() => fn(i.value.trim()), 150); } }); return h('label', { class: 'finder' }, icon('search'), i, right); };
const chips = (list, on, fn) => h('div', { class: 'chips' }, list.map(([k, n, f]) => h('button', { type: 'button', class: 'chip' + (k === on ? ' on' : ''), 'aria-pressed': String(k === on), onclick: () => fn(k) }, f || null, n)));
const plural = (n, a, b, c) => n + ' ' + (LANG === 'en' ? n === 1 ? a : c : n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c);
const withYear = (d, o) => d.getFullYear() === new Date().getFullYear() ? o : { ...o, year: 'numeric' }; // записям прошлых лет дописываем год
const dayKey = d => { const a = new Date(); a.setHours(0, 0, 0, 0); const y = new Date(a), z = new Date(a); y.setDate(y.getDate() - 1); z.setDate(z.getDate() + 1); return d >= a && d < z ? 'Сегодня' : d >= y && d < a ? 'Вчера' : dayName(d, withYear(d, { weekday: 'long', day: 'numeric', month: 'long' })); }; // через календарь: при переводе часов сутки не равны 24 часам

// ---------- история ----------
let hq = '', hper = 'all', hsite = '', hlist = [], hmax = 150, hn = 600;
function historyPage() {
  hq = ''; hper = 'all'; hsite = ''; hmax = 150; hn = 600;
  return h('div', { class: 'page sheet' }, h('div', { class: 'list' }, head('История', '', wipeEcho() ? h('p', { class: 'sub echo' }, wipeEcho()) : null, twice('Очистить', () => { send('clear', { history: true }); wipeFavs(); top8 = []; hlist = []; fillHistory(); })),
    finder('Название или адрес сайта', q => { hq = q; hmax = 150; send('history', { q, n: hn }); }), h('div', { id: 'hchips' }), h('div', { id: 'hist' })));
}
function fillHistory(list) {
  if (list) hlist = list; const b = $('hist'); if (!b) return;
  const t0 = new Date(); t0.setHours(0, 0, 0, 0); const from = { all: 0, today: +t0, week: t0 - 6 * 864e5 }[hper], redraw = () => { hmax = 150; fillHistory(); };
  let rows = hlist.filter(m => m.d >= from); const cnt = {}; rows.forEach(m => { const k = host(m.u); if (k) cnt[k] = (cnt[k] || 0) + 1; }); const sites = Object.entries(cnt).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([k]) => k); if (hsite && !sites.includes(hsite)) sites.push(hsite); const cut = hn < 5000 && hlist.length >= hn; // на странице пока не вся история
  if (hsite) rows = rows.filter(m => host(m.u) === hsite);
  $('hchips').replaceChildren(chips([['all', 'Всё время'], ['today', 'Сегодня'], ['week', '7 дней']], hper, k => { hper = k; redraw(); }), chips(sites.map(s => [s, s, fav('https://' + s)]), hsite, k => { hsite = hsite === k ? '' : k; redraw(); }));
  put($('psub'), rows.length ? plural(rows.length, 'посещение', 'посещения', 'посещений') + (cut ? ', показаны последние' : '') : '');
  const out = []; let day = '', sec = null, prev = null;
  rows.slice(0, hmax).forEach(m => {
    const d = new Date(m.d), k = dayKey(d); if (k !== day) { day = k; prev = null; sec = h('section', { class: 'hday' }, h('h2', {}, k)); out.push(sec); }
    if (prev && prev.u === m.u) { prev.n++; prev.all.push(m); put(prev.badge, '×' + prev.n); prev.badge.hidden = false; return; }
    const me = { u: m.u, n: 1, all: [m], badge: h('em', { hidden: true }) }; prev = me;
    const row = h('div', { class: 'hrow', tabIndex: 0, onclick: () => send('newTab', { url: m.u }), onkeydown: e => { if (e.key === 'Enter' && e.target === row) send('newTab', { url: m.u }); } }, h('time', {}, two(d.getHours()) + ':' + two(d.getMinutes())), fav(m.u), h('div', { class: 'main' }, h('div', {}, m.t || m.u, me.badge), h('div', { class: 'sub' }, host(m.u) || m.u)),
      ib('x', 'Удалить из истории', e => { e.stopPropagation(); leave(row, () => { me.all.forEach(q => send('historyDel', { d: q.d, url: q.u })); hlist = hlist.filter(q => !me.all.includes(q)); const s = row.parentNode; row.remove(); if (!s.querySelector('.hrow')) s.remove(); }); }));
    sec.append(row);
  });
  if (!rows.length) out.push(blank('hist', hq || hsite || hper !== 'all' ? 'Ничего не нашлось' : 'История пуста', hq || hsite || hper !== 'all' ? 'Попробуй написать по-другому или выбери другой период.' : 'Здесь появятся сайты, на которые ты заходишь.'));
  if (rows.length > hmax) out.push(btn('Показать ещё', () => { hmax += 200; fillHistory(); }));
  else if (cut) out.push(btn(rows.length ? 'Показать всю историю' : 'Искать во всей истории', () => { hn = 5000; hmax += 200; send('history', { q: hq, n: hn }); }));
  swap(b, out, { sel: ".hday > *", key: e => e.textContent.slice(0, 90) });
}
const blank = (ic, t, s) => h('div', { class: 'blank' }, icon(ic), h('h3', {}, t), h('p', { class: 'sub' }, s));

// ---------- закладки ----------
// Булавка: поставить сайт на стартовую или убрать. Список не перерисовывается, поиск и прокрутка остаются на месте
function pinBtn(u) {
  const is = () => !!marks.find(x => x.u === u)?.s, b = ib('pin', '', e => { e.stopPropagation(); const s = is() ? 0 : 1; marks = marks.map(x => x.u === u ? { ...x, s } : x); send('marks', { list: marks }); if (s && !favs.has(host(u))) send('favLoad', { urls: [u] }); show(); });
  const show = () => { b.classList.toggle('on', is()); b.title = is() ? 'Убрать со стартовой' : 'Поставить на стартовую'; b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', String(is())); }; show(); return b;
}
let bookFill = null;
function drawBookmarks() {
  if ($('books')) { bookFill(); return; } // страница уже открыта: поиск и место в списке сохраняются
  let q = '', upTo = 120, l = []; const box = h('div', { class: 'bgrid', id: 'books' }), card = m => { // тысячи закладок рисуем частями, по мере прокрутки: сразу все открывались бы полторы секунды
    const e = h('div', { class: 'bcard', tabIndex: 0, title: m.u, onclick: () => send('newTab', { url: m.u }), onkeydown: e => { if (e.key === 'Enter' && e.target === e.currentTarget) send('newTab', { url: m.u }); } }, markIcon(m), h('div', { class: 'main' }, h('div', {}, m.n || m.t || m.u), h('div', { class: 'sub' }, host(m.u))), pinBtn(m.u), ib('brush', 'Изменить', e => { e.stopPropagation(); tileForm(e.currentTarget, m); }), ib('x', 'Удалить закладку', ev => { ev.stopPropagation(); leave(e, () => unmark(m.u)); }));
    const b = e.querySelector('.fav b:not(.own)'), k = b && host(m.u); if (k) twoLetters(b, k); return e;
  }, more = () => { const p = box.closest('.page'); if (p && upTo < l.length && p.scrollTop + p.clientHeight > p.scrollHeight - 900) { box.append(...l.slice(upTo, upTo + 120).map(card)); upTo += 120; } }, draw = () => {
    l = marks.filter(m => (m.u + ' ' + m.t + ' ' + (m.n || '')).toLowerCase().includes(q.toLowerCase())); swap(box, l.slice(0, upTo).map(card), { key: e => e.title });
    if (!l.length) box.replaceChildren(blank('star', marks.length ? 'Ничего не нашлось' : 'Закладок пока нет', marks.length ? 'Попробуй написать по-другому.' : 'Открой сайт и нажми на закладку в адресной строке. Или просто Ctrl+D.'));
  }, count = () => marks.length ? plural(marks.length, 'сайт', 'сайта', 'сайтов') : '';
  bookFill = () => { const p = box.closest('.page'), y = p.scrollTop; keepFocus(box, draw); p.scrollTop = y; put($('psub'), count()); }; draw();
  $('stage').replaceChildren(h('div', { class: 'page sheet', onscroll: more }, h('div', { class: 'list' }, head('Закладки', count()), finder('Найти закладку', v => { q = v; upTo = 120; draw(); }), box))); const ro = new ResizeObserver(more); ro.observe(box); ro.observe(box.closest('.page')); // высокое окно тоже заполняется целиком
}

// ---------- загрузки ----------
const KINDS = { img: ['Картинки', 'jpg jpeg png gif webp svg bmp ico avif'], vid: ['Видео', 'mp4 mkv webm avi mov'], aud: ['Музыка', 'mp3 wav flac ogg m4a'], zip: ['Архивы', 'zip rar 7z gz tar iso'], app: ['Программы', 'exe msi bat apk'], doc: ['Документы', 'pdf doc docx txt xls xlsx ppt pptx csv epub'] };
const extOf = n => (/\.([a-z0-9]{1,5})$/i.exec(n || '') || ['', ''])[1].toLowerCase(), kindOf = n => Object.keys(KINDS).find(k => KINDS[k][1].split(' ').includes(extOf(n))) || 'etc';
const sizeOf = b => b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' КБ' : gb(b / 1048576);
let dkind = '', dsig = '', dlive = new Map(); const rate = new Map();
function drawDownloads(force) {
  const now = performance.now();
  for (const d of dls) if (d.state === 'InProgress') { const r = rate.get(d.id) || { t: now, got: d.got, v: 0 }; if (now - r.t > 700) { const v = (d.got - r.got) / (now - r.t) * 1000; r.v = r.v ? r.v * .6 + v * .4 : v; r.t = now; r.got = d.got; } rate.set(d.id, r); } else rate.delete(d.id);
  const info = d => { const r = rate.get(d.id), v = r?.v || 0; return d.state === 'Completed' ? sizeOf(d.got) : d.state === 'InProgress' ? sizeOf(d.got) + (d.total ? ' из ' + sizeOf(d.total) : '') + (v > 1 ? ' · ' + sizeOf(v) + '/с' + (d.total ? ' · осталось ' + left((d.total - d.got) / v) : '') : '') : d.can ? 'Пауза · ' + sizeOf(d.got) : 'Не загружено'; };
  const sig = dkind + dls.map(d => d.id + d.state + d.can).join();
  if (!force && sig === dsig && $('dls')) { for (const d of dls) { const l = dlive.get(d.id); if (l) { put(l.t, info(d)); if (d.total) { l.a.setAttribute('stroke-dasharray', d.got / d.total * 100 + ' 200'); put(l.p, Math.floor(d.got / d.total * 100) + '%'); } } } return; }
  dsig = sig; dlive = new Map();
  const card = d => {
    const run = d.state === 'InProgress', done = d.state === 'Completed', act = a => e => { e.stopPropagation(); send('dl', { dl: d.id, act: a }); }, t = h('div', { class: 'sub' }, info(d)), badge = h('div', { class: 'ext k-' + kindOf(d.name) });
    if (run) { badge.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21"/><circle class="a" cx="24" cy="24" r="21" pathLength="100"/></svg><span></span>'; const a = badge.querySelector('.a'), p = badge.lastChild; a.setAttribute('stroke-dasharray', (d.total ? d.got / d.total * 100 : 25) + ' 200'); p.textContent = d.total ? Math.floor(d.got / d.total * 100) + '%' : '…'; dlive.set(d.id, { t, a, p }); badge.classList.add('run'); } else badge.append(extOf(d.name) || 'файл');
    return Object.assign(h('div', { class: 'dcard' + (done ? ' done' : ''), tabIndex: done ? 0 : -1, title: done ? 'Открыть файл' : '', onclick: done ? act('file') : null, onkeydown: e => { if (done && e.key === 'Enter' && e.target === e.currentTarget) act('file')(e); } }, badge, h('div', { class: 'main' }, h('div', {}, d.name), t, d.host ? h('div', { class: 'sub' }, d.host) : null),
      h('div', { class: 'group' }, run ? ib('pause', 'Пауза', act('pause')) : null, !run && !done && d.can ? ib('play', 'Продолжить', act('resume')) : null, done ? ib('folder', 'Показать в папке', act('show')) : null, run ? ib('x', 'Отменить', act('cancel')) : ib('x', 'Убрать из списка (файл останется)', e => { e.stopPropagation(); leave(e.currentTarget.closest('.dcard'), () => send('dl', { dl: d.id, act: 'remove' })); }))), { k: d.id });
  };
  const live = dls.filter(d => d.state !== 'Completed'), fin = dls.filter(d => d.state === 'Completed'), have = Object.keys(KINDS).filter(k => fin.some(d => kindOf(d.name) === k)), out = []; if (dkind && !have.includes(dkind)) dkind = '';
  if (live.length) out.push(h('section', { class: 'hday' }, h('h2', {}, 'Сейчас'), live.map(card)));
  let day = '', sec; fin.filter(d => !dkind || kindOf(d.name) === dkind).forEach(d => { const k = dayKey(new Date(d.date)); if (k !== day) { day = k; sec = h('section', { class: 'hday' }, h('h2', {}, k)); out.push(sec); } sec.append(card(d)); });
  if (!out.length) out.push(blank('down', 'Загрузок пока нет', 'Всё, что скачаешь, появится здесь и не пропадёт после перезапуска.'));
  const body = h('div', { id: 'dls' }, have.length > 1 ? chips([['', 'Все'], ...have.map(k => [k, KINDS[k][0]])], dkind, k => { dkind = k; drawDownloads(true); }) : null, out), sub = dls.length ? plural(fin.length, 'файл', 'файла', 'файлов') + ' · ' + sizeOf(fin.reduce((s, d) => s + d.got, 0)) : '';
  if ($('dls')) { $('dls').replaceWith(body); put($('psub'), sub); }
  else $('stage').replaceChildren(h('div', { class: 'page sheet' }, h('div', { class: 'list' }, head('Загрузки', sub, btn('Папка загрузок', () => send('dl', { act: 'folder' })), btn('Очистить список', () => send('dl', { act: 'clear' }))), body)));
}
const left = s => s < 60 ? Math.ceil(s) + ' с' : s < 3600 ? Math.ceil(s / 60) + ' мин' : (s / 3600).toFixed(1).replace('.', ',') + ' ч';
function dlRing() { const l = dls.filter(d => d.state === 'InProgress'), t = l.reduce((s, d) => s + d.total, 0); bDl.classList.toggle('busy', l.length > 0); bDl.style.setProperty('--p', t ? l.reduce((s, d) => s + d.got, 0) / t : .25); }

// ---------- выезжающие панели ----------
let slideRun = 0;
const slideMs = () => Math.max(260, 380 / Math.sqrt(S.speed / 100));
function toggleSide() { closePop(); if (S.tabsPos === 'top') slideRail(); else slideSide(); }
// Полоса при вкладках сверху: страница и полоса сдвигаются видеокартой, раскладка меняется один раз.
function slideRail() {
  const open = S.rail = !S.rail, b = document.body, run = ++slideRun, w = 3.5 * parseFloat(getComputedStyle(document.documentElement).fontSize), web = !internal(cur()), over = [$('stage'), $('frame')], inner = $('rail').firstChild;
  const done = () => { if (run !== slideRun) return; b.classList.remove('sliding'); if (open) set('rail', true, true); apply(); sendLayout(); };
  for (const e of [...over, inner, $('rail')]) e.getAnimations().forEach(a => a.id === 'slide' && a.cancel());
  if (S.anim === 'off') { set('rail', open); return; }
  layoutHold = true; b.classList.add('sliding'); if (!open) set('rail', false); else b.classList.add('railon'); // закрываем: сразу широкая страница; открываем: широкая до конца движения
  const o = { duration: slideMs(), easing: 'cubic-bezier(.45,0,.15,1)', id: 'slide', fill: 'both' }, a = { transform: 'none' }, z = { transform: `translateX(${w}px)` }, l = { transform: `translateX(${-w}px)` };
  over.forEach(e => e.animate(open ? [a, z] : [z, a], o)); const last = inner.animate(open ? [l, a] : [a, l], o), shut = { clipPath: 'inset(0 100% 0 0)' }, full = { clipPath: 'inset(0)' }; $('rail').animate(open ? [shut, full] : [full, shut], o); layoutHold = false;
  if (web) { const step = () => { if (run !== slideRun) return; sendLayout(); if (last.playState === 'running') requestAnimationFrame(step); }; step(); } // сайт едет целиком, ширина у него постоянная
  last.finished.then(() => { if (run !== slideRun) return; done(); for (const e of [...over, inner, $('rail')]) e.getAnimations().forEach(x => x.id === 'slide' && x.cancel()); sendLayout(); }).catch(() => { });
}
// Вкладки сбоку: ширина меняется через сетку страницы, поэтому остальные стили не пересчитываются.
function slideSide() {
  const b = document.body, rem = parseFloat(getComputedStyle(document.documentElement).fontSize), from = $('side').offsetWidth, small = !S.compact, to = (small ? 3.4 : S.sideW / 16) * rem, run = ++slideRun, low = Math.min(from, to), right = S.tabsPos === 'right', ms = slideMs(); S.compact = small;
  if (S.anim === 'off') { b.style.gridTemplateColumns = ''; return set('compact', small); }
  const cols = w => { b.style.gridTemplateColumns = right ? `minmax(0,1fr) ${w}px` : `${w}px minmax(0,1fr)`; }; cols(from); b.classList.add('sliding'); b.classList.toggle('fold', small); if (!small) b.classList.remove('compact'); let t0 = 0;
  const step = now => {
    if (run !== slideRun) return; t0 = t0 || now; const k = Math.min(1, (now - t0) / ms), w = from + (to - from) * k * k * (3 - 2 * k); cols(w); mark();
    if (k < 1) { sendLayout(w - low); requestAnimationFrame(step); } else { b.classList.remove('sliding', 'fold'); set('compact', small); b.style.gridTemplateColumns = ''; mark(); sendLayout(); }
  };
  requestAnimationFrame(step);
}