'use strict';
// Собственные значки, логотип, виджет времени, меню, история, закладки, загрузки, выезжающие панели.

// Двухцветные значки: до черты рисуется цветом текста, после неё цветом темы.
const ICONS = {
  side: 'M7 5h10a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z|M8.500 9v6', back: 'M11 6l-6 6 6 6|M10 12h9', fwd: 'M13 6l6 6-6 6|M14 12H5',
  reload: 'M18.300 8.500A7.300 7.300 0 1 0 19.200 13.500|M19 4v4.500h-4.500', stop: 'M7 7l10 10|M17 7L7 17',
  star: 'M8 4h8a2 2 0 0 1 2 2v14l-6-4.500L6 20V6a2 2 0 0 1 2-2z|M12 7.500v5M9.500 10h5', down: 'M5 15v2a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-2|M12 4v10M8 10.500l4 4 4-4',
  gauge: 'M5 17.500a8.500 8.500 0 1 1 14 0|M12 14l3.500-4.500', menu: 'M4 8L20 8|M10 16L20 16', plus: 'M12 5v14|M5 12h14', x: 'M7 7l10 10|M17 7L7 17',
  min: 'M6 15h12', max: 'M5 11V5h6|M19 13v6h-6', unmax: 'M11 5v6H5|M13 19v-6h6', wx: 'M6 6l12 12|M18 6L6 18',
  search: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13z|M15.500 15.500L20 20', lock: 'M8 11h8a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2z|M8.500 11V8a3.500 3.500 0 0 1 7 0v3', open: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z|M4 12h16M12 4c5 5 5 11 0 16M12 4c-5 5-5 11 0 16',
  mask: 'M3 9c6-2 12-2 18 0-1 7-6 8-9 4-3 4-8 3-9-4z|M7 11h2.500M14.500 11H17', reborn: 'M5 12a7 7 0 1 0 2.200-5.100M5 4v4h4|M12 8.500V12l2.500 2', hist: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z|M12 8v4l3 2',
  print: 'M7 9V4h10v5M7 17H5V9h14v8h-2|M8 14h8v6H8z', full: 'M4 9V4h5M20 15v5h-5|M20 9V4h-5M4 15v5h5', code: 'M8 7l-5 5 5 5M16 7l5 5-5 5|M13.500 5l-3 14', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9|M15 4.800v4.400M9 14.800v4.400',
  sound: 'M5 10v4h3l4 4V6L8 10z|M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11', mute: 'M5 10v4h3l4 4V6L8 10z|M16 10l4 4M20 10l-4 4', pin: 'M9 4h6l-1 6 3 3H7l3-3z|M12 13v7', copy: 'M8 8h11v11H8z|M5 15V5h10', moon: 'M19 14A8 8 0 0 1 10 5a7.500 7.500 0 1 0 9 9z|M16 5h3l-3 4h3',
  brush: 'M19 5l-8 8|M11 13c-3-1-5 1-5 4 0 1-1 2-2 2 5 2 9 0 9-4z', spark: 'M12 4c1 5 3 7 8 8-5 1-7 3-8 8-1-5-3-7-8-8 5-1 7-3 8-8z', home: 'M5 11l7-6 7 6v8H5z|M12 19v-4', shield: 'M12 4l7 2.500V12c0 4-3 6.500-7 8-4-1.500-7-4-7-8V6.500z|M9 12l2.200 2.200L15 10', keys: 'M3 7h18v10H3z|M7 11h.01M12 11h.01M17 11h.01M8 14h8', info: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z|M12 11v5M12 8h.01',
  folder: 'M4 6h6l2 2h8v11H4z|M8 14h8', pause: 'M9 6v12|M15 6v12', play: 'M8 5l11 7-11 7z', layout: 'M4 5h16v14H4z|M4 10h16', image: 'M4 5h16v14H4z|M4 16l5-5 4 4 3-3 4 4M15 9h.01', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z|M12 8v4h3.500', trash: 'M6 8l1 12h10l1-12|M4 6h16M10 4h4',
  shape: 'M8 4h12v12l-4 4H4V8z|M9 12h6', frame: 'M4 9V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3|M20 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4',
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
const setIcon = (b, n) => { if (b.ic !== n) { b.ic = n; b.replaceChildren(icon(n)); } };

// ---------- логотип: буквы нарисованы линиями, а не взяты из шрифта ----------
const GLYPHS = [['M0 3H30M15 14V41', '', 30], ['M0 3H27M0 41H27', 'M0 22H20', 27], ['M0 41V3L28 41V3', '', 28], ['M28 3H9.500a9.500 9.500 0 0 0 0 19h9a9.500 9.500 0 0 1 0 19H0', '', 28], ['M0 3H27M0 41H27', 'M0 22H20', 27], ['M0 3V41', '', 0], ['M0 41V3L18 24 36 3V41', '', 36]];
function logo() {
  let x = 5, out = ''; GLYPHS.forEach(([d, a, w], i) => { out += `<g transform="translate(${x} 0)" style="--i:${i}"><path pathLength="1" d="${d}"/>${a ? `<path pathLength="1" class="a" d="${a}"/>` : ''}</g>`; x += w + 17; });
  const e = h('div', { class: 'logo ' + S.logo, role: 'img', 'aria-label': 'TenseiM' });
  e.innerHTML = `<svg viewBox="0 0 ${x - 12} 44"><defs><linearGradient id="lg" gradientUnits="userSpaceOnUse" x1="0" x2="${x - 12}" y1="0" y2="0"><stop class="s1"/><stop offset="1" class="s2"/></linearGradient></defs>${out}</svg>`; return e;
}

// ---------- виджет времени ----------
const two = n => String(n).padStart(2, '0');
const NUM = 'ноль один два три четыре пять шесть семь восемь девять десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать'.split(' '), TENS = ['', '', 'двадцать', 'тридцать', 'сорок', 'пятьдесят'];
const say = n => n < 20 ? NUM[n] : TENS[n / 10 | 0] + (n % 10 ? ' ' + NUM[n % 10] : '');
const DOTS = [[14, 17, 19, 21, 25, 17, 14], [4, 12, 4, 4, 4, 4, 14], [14, 17, 1, 2, 4, 8, 31], [31, 2, 4, 2, 1, 17, 14], [2, 6, 10, 18, 31, 2, 2], [31, 16, 30, 1, 1, 17, 14], [6, 8, 16, 30, 17, 17, 14], [31, 1, 2, 4, 8, 8, 8], [14, 17, 17, 14, 17, 17, 14], [14, 17, 17, 15, 1, 2, 12]];
const dayName = (d, o) => d.toLocaleDateString('ru', o);
const dateLine = d => S.widDate ? dayName(d, { weekday: 'short', day: 'numeric', month: 'long' }) : '';
const put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const WID = {
  slab: ['Столбец', e => {
    e.innerHTML = '<time><b></b><b class="a"></b></time><aside><i></i><strong></strong><i></i></aside><u></u>'; const [H, M] = e.querySelectorAll('b'), [w, m] = e.querySelectorAll('i'), n = e.querySelector('strong');
    return d => { put(H, two(d.getHours())); put(M, two(d.getMinutes())); e.children[1].hidden = !S.widDate; put(w, dayName(d, { weekday: 'long' })); put(n, String(d.getDate())); put(m, dayName(d, { day: 'numeric', month: 'long' }).replace(/^\d+\s*/, '')); e.children[2].style.transform = `scaleY(${(d.getSeconds() + 1) / 60})`; e.children[2].hidden = !S.widSec; };
  }],
  orbit: ['Орбиты', e => {
    const c = (r, k) => `<circle class="t" cx="100" cy="100" r="${r}"/><circle class="${k}" cx="100" cy="100" r="${r}" pathLength="100" stroke-dasharray="0 100"/>`;
    e.innerHTML = `<svg viewBox="0 0 200 200">${c(93, 's')}${c(80, 'm')}${c(67, 'h')}</svg><div><time></time><small></small></div>`; const q = k => e.querySelector(k);
    return d => { const s = d.getSeconds(), m = d.getMinutes(), H = d.getHours(), a = (k, v) => q(k).setAttribute('stroke-dasharray', `${Math.max(.5, v * 100)} 200`); a('.s', S.widSec ? (s + 1) / 60 : 1); a('.m', (m + s / 60) / 60); a('.h', (H + m / 60) / 24); put(q('time'), two(H) + ':' + two(m)); put(q('small'), S.widDate ? dayName(d, { day: 'numeric', month: 'short' }) : ''); };
  }],
  flip: ['Табло', e => {
    e.innerHTML = '<div><b></b><b></b><s></s><b></b><b></b></div><small></small>'; const b = [...e.querySelectorAll('b')];
    return d => { const t = two(d.getHours()) + two(d.getMinutes()); b.forEach((x, i) => { if (x.textContent !== t[i]) { const first = !x.textContent; x.textContent = t[i]; if (!first && S.anim === 'full') x.animate([{ transform: 'perspective(9rem) rotateX(-88deg)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.25,1.2)' }); } }); e.querySelector('s').classList.toggle('dim', S.widSec && d.getSeconds() % 2 === 1); put(e.lastChild, dateLine(d)); };
  }],
  words: ['Словами', e => {
    e.innerHTML = '<p></p><p class="a"></p><small></small>'; const [H, M] = e.querySelectorAll('p');
    return d => { const m = d.getMinutes(); put(H, say(d.getHours())); put(M, m ? (m < 10 ? 'ноль ' : '') + say(m) : 'ровно'); put(e.lastChild, dateLine(d)); };
  }],
  hands: ['Стрелки', e => {
    let t = ''; for (let i = 0; i < 60; i += i % 15 ? 5 : 5) t += `<path class="${i % 15 ? 'tk' : 'tk big'}" d="M100 ${i % 15 ? 12 : 10}V${i % 15 ? 18 : 26}" transform="rotate(${i * 6} 100 100)"/>`;
    e.innerHTML = `<svg viewBox="0 0 200 200">${t}<path class="hh" d="M100 108V58"/><path class="mm" d="M100 112V32"/><circle class="ss" cx="100" cy="14" r="6"/><circle class="c" cx="100" cy="100" r="5"/><text x="100" y="146" text-anchor="middle"></text></svg>`; const q = k => e.querySelector(k), rot = (k, a) => q(k).setAttribute('transform', `rotate(${a} 100 100)`);
    return d => { const s = d.getSeconds(), m = d.getMinutes(); rot('.hh', (d.getHours() % 12 + m / 60) * 30); rot('.mm', (m + s / 60) * 6); rot('.ss', s * 6); q('.ss').style.display = S.widSec ? '' : 'none'; put(q('text'), S.widDate ? dayName(d, { day: 'numeric', month: 'short' }) : ''); };
  }],
  day: ['День', e => {
    e.innerHTML = '<div class="top"><time></time><small></small></div><div class="bars">' + Array.from({ length: 24 }, (_, i) => `<i style="height:${Math.round(22 + 78 * Math.max(0, Math.sin((i - 4) / 18 * Math.PI)))}%"></i>`).join('') + '</div><small></small>'; const b = e.querySelectorAll('.bars i'), [dt, pr] = e.querySelectorAll('small');
    return d => { const H = d.getHours(), k = Math.round((H * 60 + d.getMinutes()) / 14.4); put(e.querySelector('time'), two(H) + ':' + two(d.getMinutes())); put(dt, dateLine(d)); b.forEach((x, i) => { x.className = i < H ? 'past' : i === H ? 'now' : ''; }); put(pr, `Прошло ${k}% дня`); };
  }],
  dots: ['Точки', e => {
    e.innerHTML = '<svg viewBox="0 0 250 72"><path class="off"/><path class="on"/></svg><small></small>'; const [off, on] = e.querySelectorAll('path'); let was = '';
    return d => {
      const blink = S.widSec && d.getSeconds() % 2, t = two(d.getHours()) + ':' + two(d.getMinutes()), k = t + blink; put(e.lastChild, dateLine(d)); if (k === was) return; was = k;
      let x = 0, A = '', B = ''; for (const c of t) { const w = c === ':' ? 1 : 5; for (let r = 0; r < 7; r++) for (let i = 0; i < w; i++) { const lit = c === ':' ? !blink && (r === 2 || r === 4) : DOTS[c][r] >> (4 - i) & 1, p = `M${6 + (x + i) * 10} ${6 + r * 10}h.01`; if (lit) B += p; else if (c !== ':') A += p; } x += w + 1; }
      off.setAttribute('d', A); on.setAttribute('d', B);
    };
  }]
};
let ticks = [];
function runTicks() { clearInterval(clockT); const go = () => { const d = new Date(); ticks.forEach(f => f(d)); }; if (ticks.length) { go(); clockT = setInterval(go, 1000); } }
function makeWid(kind, cls = '') { const e = h('div', { class: `wid w-${kind} ${cls}` }), upd = WID[kind][1](e); upd(new Date()); return [e, upd]; }
function widget() {
  if (!WID[S.wid]) return null;
  const [e, upd] = makeWid(S.wid, `${S.widPos} c-${S.widColor}${S.widBg ? ' gl' : ''}`); ticks.push(upd);
  e.style.setProperty('--ws', S.widSize / 100); e.title = 'Сменить вид часов'; e.tabIndex = 0; e.setAttribute('role', 'button'); e.setAttribute('data-pop', 1); e.id = 'wid';
  e.onclick = () => widPop(e); e.onkeydown = k => { if (k.key === 'Enter') widPop(e); }; return e;
}
const WPOS = { bl: 'Слева внизу', br: 'Справа внизу', tl: 'Слева вверху', tr: 'Справа вверху' };
function fitWid() { // виджет не должен ложиться на карточку: ищем свободный угол, иначе прячем
  const w = $('wid'), c = document.querySelector('.card'); if (!w || !c) return;
  const hit = () => { const a = w.getBoundingClientRect(), b = c.getBoundingClientRect(), s = $('stage').getBoundingClientRect(); return a.left < b.right + 8 && a.right > b.left - 8 && a.top < b.bottom + 8 && a.bottom > b.top - 8 || a.top < s.top || a.bottom > s.bottom; };
  w.style.visibility = ''; for (const p of [S.widPos, ...Object.keys(WPOS).filter(p => p !== S.widPos)]) { w.classList.remove(...Object.keys(WPOS)); w.classList.add(p); if (!hit()) return; } w.style.visibility = 'hidden';
}
const rehome = () => { if (cur()?.url === '') { shown = ''; drawStage(); } };
function widGrid(done) {
  return h('div', { class: 'wgrid' }, [...Object.keys(WID), 'none'].map(k => {
    const on = S.wid === k, box = h('span', { class: 'wbox' }); if (k !== 'none') box.append(makeWid(k, 'prev c-' + S.widColor)[0]); else box.append('Без часов');
    if (k !== 'none') box.style.backgroundImage = `linear-gradient(rgba(0,0,0,.42),rgba(0,0,0,.42)),url("${picUrl(picId(), S.pic === 'own' ? '' : '-s')}")`;
    return h('button', { type: 'button', class: 'wtile' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: () => { set('wid', k, true); rehome(); done(); } }, box, h('span', {}, k === 'none' ? 'Выключен' : WID[k][0]));
  }));
}
function widPop(e) { const r = e.getBoundingClientRect(); openPop('wid', { x: r.left, y: r.top - 330 }, 470, [h('div', { class: 'qh' }, h('b', {}, 'Вид часов')), widGrid(closePop), item('gear', 'Настроить виджет', () => { tab = 'widget'; shown = ''; send('open', { page: 'settings' }); })], 'quick'); }

// ---------- меню ----------
function menu() {
  const go = fn => () => { closePop(); fn(); }, page = p => go(() => send('open', { page: p }));
  const big = (ic, name, key, fn) => h('button', { type: 'button', class: 'mt g', title: key || name, onclick: go(fn) }, icon(ic), h('span', {}, name));
  const act = (ic, name, fn) => h('button', { type: 'button', class: 'ib g', title: name, 'aria-label': name, onclick: go(fn) }, icon(ic));
  let zv; const z = (d, l, t) => h('button', { type: 'button', title: t, onclick: () => send('zoom', { d }) }, l), web = !internal(cur());
  const head = h('div', { class: 'mhead' }, logo(), modeSeg()); head.style.backgroundImage = `linear-gradient(90deg,rgba(0,0,0,.62),rgba(0,0,0,.25)),url("${picUrl(picId(), S.pic === 'own' ? '' : '-s')}")`;
  const p = openPop('menu', under(bMenu, 348), 348, [head,
    h('div', { class: 'mgrid' }, big('plus', 'Вкладка', 'Новая вкладка (Ctrl+T)', () => send('newTab')), big('mask', 'Приватная', 'Приватная вкладка (Ctrl+Shift+N)', () => send('newTab', { private: true })), big('reborn', 'Вернуть', 'Вернуть закрытую вкладку (Ctrl+Shift+T)', () => send('reborn'))),
    h('div', { class: 'mlist' }, [['star', 'Закладки', 'bookmarks', marks.length || ''], ['hist', 'История', 'history', 'Ctrl+H'], ['down', 'Загрузки', 'downloads', 'Ctrl+J'], ['gear', 'Настройки', 'settings', 'Ctrl+,']].map(([ic, n, k, s]) => h('button', { type: 'button', class: 'mi g', onclick: page(k) }, icon(ic), h('span', {}, n), h('small', {}, String(s))))),
    h('div', { class: 'mfoot' + (web ? '' : ' off') }, h('div', { class: 'zoom' }, z(-.1, '−', 'Уменьшить страницу'), zv = z(0, '100%', 'Сбросить масштаб'), z(.1, '+', 'Увеличить страницу')), act('search', 'Найти на странице (Ctrl+F)', () => send('find')), act('print', 'Печать (Ctrl+P)', () => send('print')), act('code', 'Инструменты разработчика (F12)', () => send('devtools')), act('full', 'На весь экран (F11)', () => send('win', { act: 'full' })))], 'menu');
  if (!p) return; bMenu.classList.add('on'); p.zv = zv; if (web) send('zoom', { d: 'get' }); else p.querySelectorAll('.mfoot button').forEach(b => { b.disabled = !b.title.startsWith('На весь'); });
}

// ---------- общие части страниц ----------
const head = (name, sub, ...right) => h('header', { class: 'phead' }, h('div', {}, h('h1', {}, name), h('p', { class: 'sub', id: 'psub' }, sub)), h('div', { class: 'btns' }, right));
const finder = (text, fn, right) => { let t; const i = h('input', { type: 'text', placeholder: text, 'aria-label': text, oninput: () => { clearTimeout(t); t = setTimeout(() => fn(i.value.trim()), 150); } }); return h('label', { class: 'finder' }, icon('search'), i, right); };
const chips = (list, on, fn) => h('div', { class: 'chips' }, list.map(([k, n, f]) => h('button', { type: 'button', class: 'chip' + (k === on ? ' on' : ''), 'aria-pressed': String(k === on), onclick: () => fn(k) }, f || null, n)));
const plural = (n, a, b, c) => n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c);
const dayKey = d => { const a = new Date(); a.setHours(0, 0, 0, 0); const n = Math.ceil((a - d) / 864e5); return d >= a ? 'Сегодня' : n <= 1 ? 'Вчера' : dayName(d, { weekday: 'long', day: 'numeric', month: 'long' }); };

// ---------- история ----------
let hq = '', hper = 'all', hsite = '', hlist = [], hmax = 150;
function historyPage() {
  hq = ''; hper = 'all'; hsite = ''; hmax = 150;
  return h('div', { class: 'page sheet' }, h('div', { class: 'list' }, head('История', '', twice('Очистить', () => { send('clear', { history: true }); top8 = []; hlist = []; fillHistory(); })),
    finder('Название или адрес сайта', q => { hq = q; hmax = 150; send('history', { q }); }), h('div', { id: 'hchips' }), h('div', { id: 'hist' })));
}
function fillHistory(list) {
  if (list) hlist = list; const b = $('hist'); if (!b) return;
  const t0 = new Date(); t0.setHours(0, 0, 0, 0); const from = { all: 0, today: +t0, week: t0 - 6 * 864e5 }[hper], redraw = () => { hmax = 150; fillHistory(); };
  let rows = hlist.filter(m => m.d >= from); const cnt = {}; rows.forEach(m => { const k = host(m.u); if (k) cnt[k] = (cnt[k] || 0) + 1; }); const sites = Object.entries(cnt).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([k]) => k); if (hsite && !sites.includes(hsite)) sites.push(hsite);
  if (hsite) rows = rows.filter(m => host(m.u) === hsite);
  $('hchips').replaceChildren(chips([['all', 'Всё время'], ['today', 'Сегодня'], ['week', '7 дней']], hper, k => { hper = k; redraw(); }), chips(sites.map(s => [s, s, fav('https://' + s)]), hsite, k => { hsite = hsite === k ? '' : k; redraw(); }));
  put($('psub'), rows.length ? plural(rows.length, 'посещение', 'посещения', 'посещений') + (hlist.length >= 600 ? ', показаны последние' : '') : '');
  const out = []; let day = '', sec = null, prev = null;
  rows.slice(0, hmax).forEach(m => {
    const d = new Date(m.d), k = dayKey(d); if (k !== day) { day = k; prev = null; sec = h('section', { class: 'hday' }, h('h2', {}, k)); out.push(sec); }
    if (prev && prev.u === m.u) { prev.n++; prev.all.push(m); put(prev.badge, '×' + prev.n); prev.badge.hidden = false; return; }
    const me = { u: m.u, n: 1, all: [m], badge: h('em', { hidden: true }) }; prev = me;
    const row = h('div', { class: 'hrow', tabIndex: 0, onclick: () => send('newTab', { url: m.u }), onkeydown: e => { if (e.key === 'Enter' && e.target === row) send('newTab', { url: m.u }); } }, h('time', {}, d.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })), fav(m.u), h('div', { class: 'main' }, h('div', {}, m.t || m.u, me.badge), h('div', { class: 'sub' }, host(m.u) || m.u)),
      ib('x', 'Удалить из истории', e => { e.stopPropagation(); me.all.forEach(q => send('historyDel', { d: q.d, url: q.u })); hlist = hlist.filter(q => !me.all.includes(q)); const s = row.parentNode; row.remove(); if (!s.querySelector('.hrow')) s.remove(); }));
    sec.append(row);
  });
  if (!rows.length) out.push(blank('hist', hq || hsite || hper !== 'all' ? 'Ничего не нашлось' : 'История пуста', hq || hsite || hper !== 'all' ? 'Попробуй другой запрос или период.' : 'Здесь появятся сайты, которые ты откроешь.'));
  if (rows.length > hmax) out.push(btn('Показать ещё', () => { hmax += 200; fillHistory(); }));
  b.replaceChildren(...out);
}
const blank = (ic, t, s) => h('div', { class: 'blank' }, icon(ic), h('h3', {}, t), h('p', { class: 'sub' }, s));

// ---------- закладки ----------
function drawBookmarks() {
  const box = h('div', { class: 'bgrid' }), fill = q => {
    const l = marks.filter(m => (m.u + ' ' + m.t).toLowerCase().includes(q.toLowerCase()));
    box.replaceChildren(...l.map(m => h('div', { class: 'bcard', tabIndex: 0, title: m.u, onclick: () => send('newTab', { url: m.u }), onkeydown: e => { if (e.key === 'Enter' && e.target === e.currentTarget) send('newTab', { url: m.u }); } }, fav(m.u), h('div', { class: 'main' }, h('div', {}, m.t || m.u), h('div', { class: 'sub' }, host(m.u))), ib('x', 'Удалить закладку', e => { e.stopPropagation(); send('bookmark', { url: m.u }); }))));
    if (!l.length) box.replaceChildren(blank('star', marks.length ? 'Ничего не нашлось' : 'Закладок пока нет', marks.length ? 'Попробуй другой запрос.' : 'Открой сайт и нажми значок закладки в адресной строке или Ctrl+D.'));
  }; fill('');
  $('stage').replaceChildren(h('div', { class: 'page sheet' }, h('div', { class: 'list' }, head('Закладки', marks.length ? plural(marks.length, 'сайт', 'сайта', 'сайтов') : ''), finder('Найти закладку', fill), box)));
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
    return h('div', { class: 'dcard' + (done ? ' done' : ''), tabIndex: done ? 0 : -1, title: done ? 'Открыть файл' : '', onclick: done ? act('file') : null, onkeydown: e => { if (done && e.key === 'Enter' && e.target === e.currentTarget) act('file')(e); } }, badge, h('div', { class: 'main' }, h('div', {}, d.name), t, d.host ? h('div', { class: 'sub' }, d.host) : null),
      h('div', { class: 'group' }, run ? ib('pause', 'Пауза', act('pause')) : null, !run && !done && d.can ? ib('play', 'Продолжить', act('resume')) : null, done ? ib('folder', 'Показать в папке', act('show')) : null, run ? ib('x', 'Отменить', act('cancel')) : ib('x', 'Убрать из списка (файл останется)', act('remove'))));
  };
  const live = dls.filter(d => d.state !== 'Completed'), fin = dls.filter(d => d.state === 'Completed'), have = Object.keys(KINDS).filter(k => fin.some(d => kindOf(d.name) === k)), out = []; if (dkind && !have.includes(dkind)) dkind = '';
  if (live.length) out.push(h('section', { class: 'hday' }, h('h2', {}, 'Сейчас'), live.map(card)));
  let day = '', sec; fin.filter(d => !dkind || kindOf(d.name) === dkind).forEach(d => { const k = dayKey(new Date(d.date)); if (k !== day) { day = k; sec = h('section', { class: 'hday' }, h('h2', {}, k)); out.push(sec); } sec.append(card(d)); });
  if (!out.length) out.push(blank('down', 'Загрузок пока нет', 'Скачанные файлы появятся здесь и останутся в списке после перезапуска.'));
  const body = h('div', { id: 'dls' }, have.length > 1 ? chips([['', 'Все'], ...have.map(k => [k, KINDS[k][0]])], dkind, k => { dkind = k; drawDownloads(true); }) : null, out), sub = dls.length ? plural(fin.length, 'файл', 'файла', 'файлов') + ' · ' + sizeOf(fin.reduce((s, d) => s + d.got, 0)) : '';
  if ($('dls')) { $('dls').replaceWith(body); put($('psub'), sub); }
  else $('stage').replaceChildren(h('div', { class: 'page sheet' }, h('div', { class: 'list' }, head('Загрузки', sub, btn('Папка загрузок', () => send('dl', { act: 'folder' })), btn('Очистить список', () => send('dl', { act: 'clear' }))), body)));
}
const left = s => s < 60 ? Math.ceil(s) + ' с' : s < 3600 ? Math.ceil(s / 60) + ' мин' : (s / 3600).toFixed(1).replace('.', ',') + ' ч';
function dlRing() { const l = dls.filter(d => d.state === 'InProgress'), t = l.reduce((s, d) => s + d.total, 0); bDl.classList.toggle('busy', l.length > 0); bDl.style.setProperty('--p', t ? l.reduce((s, d) => s + d.got, 0) / t : .25); }

// ---------- выезжающие панели ----------
let slideRun = 0;
function slide(key, toRem, end) {
  const b = document.body, el = $(key), rem = parseFloat(getComputedStyle(document.documentElement).fontSize), from = el.offsetWidth, to = toRem * rem, run = ++slideRun, low = Math.min(from, to);
  if (S.anim === 'off' || Math.abs(from - to) < 1) { b.classList.remove('sliding', 'fold'); return end(); }
  b.style.setProperty('--' + key, from + 'px'); b.classList.add('sliding'); b.classList.toggle('fold', to < from); if (key === 'rail') b.classList.toggle('railon', to > 0); if (to > from && key === 'side') b.classList.remove('compact');
  const ms = Math.max(300, 430 / Math.sqrt(S.speed / 100)); let t0 = 0; // ход виден всегда, даже на большой скорости
  const step = now => {
    if (run !== slideRun) return; t0 = t0 || now; const k = Math.min(1, (now - t0) / ms), w = from + (to - from) * k * k * (3 - 2 * k);
    b.style.setProperty('--' + key, w + 'px'); mark();
    if (k < 1) { sendLayout(w - low); requestAnimationFrame(step); } else { b.classList.remove('sliding', 'fold'); end(); }
  };
  requestAnimationFrame(step);
}
function toggleSide() {
  closePop();
  if (S.tabsPos === 'top') { S.rail = !S.rail; slide('rail', S.rail ? 3.5 : 0, () => set('rail', S.rail)); }
  else { S.compact = !S.compact; slide('side', S.compact ? 3.4 : S.sideW / 16, () => set('compact', S.compact)); }
}
