'use strict';
// ---------- основа ----------
const $ = id => document.getElementById(id);
const send = (cmd, o = {}) => chrome.webview.postMessage({ cmd, ...o });
function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'i') e.style.setProperty('--i', v);
    else if (k === 'class') e.className = v;
    else if (k in e && k !== 'role') e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter(k => k != null && k !== false));
  return e;
}
const ib = (n, title, fn, props = {}) => h('button', { type: 'button', class: 'ib g', title, 'aria-label': title, onclick: fn, ...props }, icon(n));

const ENGINES = { google: 'Google', yandex: 'Яндекс', duck: 'DuckDuckGo', bing: 'Bing' };
let S = { ...DEF }, T = { list: [], active: 0, closed: 0 }, marks = [], favs = new Set(), dls = [], top8 = [], version = '', booted = false, focused = true;
const cur = () => T.list.find(t => t.id === T.active);
const fmts = new Map(), fmt = (d, o) => { const k = JSON.stringify(o); let f = fmts.get(k); if (!f) fmts.set(k, f = new Intl.DateTimeFormat(LANG, o)); return f.format(d); }; // словарь дат создаётся один раз
const internal = t => !t || t.url === '' || t.url.startsWith('tensei:');
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const NAMES = { '': 'Новая вкладка', 'tensei:settings': 'Настройки', 'tensei:history': 'История', 'tensei:bookmarks': 'Закладки', 'tensei:downloads': 'Загрузки', 'tensei:notes': 'Заметки', 'tensei:account': 'Аккаунт' };
const PICS = { '': 'spark', 'tensei:settings': 'gear', 'tensei:history': 'hist', 'tensei:bookmarks': 'star', 'tensei:downloads': 'down', 'tensei:notes': 'note', 'tensei:account': 'user' };
const nameOf = t => NAMES[t.url] || t.title || host(t.url) || t.url;
const favVer = {}; let favSmall = new Set(); // номер свежей картинки и сайты, у которых пока только мелкий значок
const favSrc = k => 'https://fav.tenseim.invalid/_' + k + '.png' + (favVer[k] ? '?v' + favVer[k] : '');
function fav(url, data) {
  const letter = () => h('b', {}, (host(url) || '?')[0]), src = data || (favs.has(host(url)) && favSrc(host(url)));
  return h('span', { class: 'fav' }, url in PICS ? icon(PICS[url]) : src ? h('img', { src, alt: '', draggable: false, decoding: 'async', onerror: e => e.target.replaceWith(letter()) }) : letter());
}

let saveT, favT;
function set(k, v, silent) {
  S[k] = v; if (silent) applySoon(); else apply(); if (k.startsWith('tile')) setTimeout(fillTiles);
  clearTimeout(saveT); saveT = setTimeout(() => send('settings', { data: S }), 250);
  if (!silent && cur()?.url === 'tensei:settings') drawSettings(false);
}

// ---------- раскладка и всплывающие окна ----------
let lastLayout = '';
let layoutHold = false; // раскладка меняется, но движение ещё не началось: промежуточное место сайту не сообщаем
function sendLayout(extra = 0) { // extra: на сколько панель шире своего узкого вида. Ширина сайта при движении не меняется, он едет вместе с панелью
  if (!booted || layoutHold) return; holeDraw();
  const r = $('stage').getBoundingClientRect();
  const e = S.edge, o = { l: r.left + e, top: r.top + e, r: innerWidth - r.right + e, b: innerHeight - r.bottom + e, hl: r.left + e, hr: innerWidth - r.right + e, radius: panelRadius(), dpr: devicePixelRatio, cut: panelKind(), pr: panelPop(),
    pops: [...document.querySelectorAll('.float')].map(e => ({ x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight })) };
  o.dock = splashOn ? null : dockRect(); o.ext = extRect(); if (shotBox) o.pops.push({ x: r.left, y: r.top, w: r.width, h: r.height });
  if (splashOn) o.pops.push({ x: -40, y: -40, w: innerWidth + 80, h: innerHeight + 80 });
  o.r -= extra;
  const k = JSON.stringify(o);
  if (k !== lastLayout) { lastLayout = k; send('layout', o); }
}
addEventListener('resize', () => { if (!booted) return; closePop(); shotFit(); dockPlace(); mark(); sendLayout(); fitWid(); splitDraw(); fx(); });
let pop = null, popKey = '', downX = 0, downY = 0; // где нажали последний раз: оттуда окошко и разворачивается
let byKey = false, fullOn = false; addEventListener('keydown', () => { byKey = true; }, true); addEventListener('pointerdown', () => { byKey = false; }, true); // чем человек пользовался последним
const popStops = (box = pop) => [...box.querySelectorAll('button,input,select,textarea')].filter(e => !e.disabled && e.tabIndex >= 0 && e.offsetWidth);
// Стрелки ходят по окошку, Tab не выпускает из него
function popKeys(e) {
  if (e.key === 'ArrowRight' && e.target.kids) { e.preventDefault(); subOpen(e.target, true); return; } if (side2 && e.currentTarget === side2.el && (e.key === 'ArrowLeft' || e.key === 'Escape')) { e.preventDefault(); e.stopPropagation(); subShut(true); return; }
  const l = popStops(e.currentTarget), at = l.indexOf(document.activeElement); if (!l.length || e.defaultPrevented) return; const typing = e.target.matches('input,select,textarea,[role=slider]');
  if (e.key === 'Tab') { if (e.shiftKey ? at <= 0 : at === l.length - 1) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); } return; }
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key], edge = { Home: 0, End: l.length - 1 }[e.key]; if (typing || step === undefined && edge === undefined) return;
  e.preventDefault(); l[edge ?? (at < 0 ? step > 0 ? 0 : l.length - 1 : (at + step + l.length) % l.length)].focus();
}
function popGone(e) { // окошко гаснет, а не обрывается; пока оно видно, место под ним не отдаём сайту
  if (S.anim === 'off' || ['ext', 'sug'].includes(popKey)) return e.remove();
  e.classList.add('bye'); setTimeout(() => { if (e.isConnected) { e.remove(); sendLayout(); } }, e.id ? 190 : 120);
}
function closePop() { if (!pop) return; subShut(); if (popKey === 'ext') extGone(); popGone(pop); pop = null; popKey = ''; clearInterval(perfT); document.querySelectorAll('.ib.on').forEach(e => e.classList.remove('on')); sendLayout(); }
function openPop(key, at, width, kids, cls = '') {
  const same = popKey === key, still = key === 'sug' && !!document.querySelector('.float.sug'); closePop();
  if (same) return null;
  document.querySelectorAll('.float.bye').forEach(e => e.remove());
  kids = kids.filter(Boolean); kids.forEach((k, i) => k.style.setProperty('--i', i)); // у окошка могут быть строки «по случаю»: на месте ненужной приходит null
  pop = h('div', { class: 'float gb ' + cls + (key === 'sug' ? ' sug' : '') + (still ? ' still' : '') }, kids); popKey = key;
  if (width) pop.style.width = width + 'px';
  document.body.append(pop);
  const w = pop.offsetWidth, hh = pop.offsetHeight;
  pop.style.left = Math.round(Math.max(8, Math.min(innerWidth - w - 8, at.x))) + 'px';
  pop.style.top = Math.round(Math.max(8, Math.min(innerHeight - hh - 8, at.y))) + 'px';
  pop.back = byKey ? document.activeElement : null; decorate(pop); if (!still && key !== 'ext') unfold(pop, byKey ? at.x : downX, byKey ? at.y : downY); sendLayout();
  if (key !== 'sug' && key !== 'pal') { pop.tabIndex = -1; pop.addEventListener('keydown', popKeys); (byKey && popStops()[0] || pop).focus({ preventScroll: true }); }
  return pop;
}
const popW = () => Math.min(innerWidth - 16, Math.round(320 * S.scale / 100)); // окно растёт вместе с размером интерфейса
const under = (btn, w) => { let r = btn.getBoundingClientRect(); if (!r.width) r = bMenu.getBoundingClientRect(); /* в узком окне кнопка спрятана в меню */ return { x: r.right - w, y: r.bottom + 6 }; };
addEventListener('pointerdown', e => { downX = e.clientX; downY = e.clientY; if (pop && !inPop(e.target) && !e.target.closest('[data-pop],#omni,.search')) closePop(); }, true);
addEventListener('blur', () => { if (popKey !== 'ext' && !whoAsk) closePop(); }); // щелчок внутри окошка расширения его не закрывает
// Окно получает фокус программно: не подсвечивать первую кнопку, пока человек сам не нажал Tab
let tabKey = 0;
addEventListener('keydown', e => { if (e.key === 'Tab') tabKey = Date.now(); }, true);
document.addEventListener('focusin', e => { if (e.target === bSide && Date.now() - tabKey > 200) bSide.blur(); });
// Закрыли окошко клавишей: клавиатура возвращается сайту
const toPage = () => { if (!internal(cur())) { document.activeElement?.blur?.(); send('toPage'); } };
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return; const had = !!pop, back = pop?.back; closePop();
  if (had) { if (back?.isConnected && back !== document.body) back.focus(); else toPage(); } else if (fullOn) send('win', { act: 'full' });
});
addEventListener('contextmenu', e => e.preventDefault());
const item = (ic, text, fn, hint) => h('button', { class: 'mi g', type: 'button', onclick: () => { closePop(); fn(); } }, icon(ic), h('span', {}, text), hint ? h('small', {}, hint) : null);
const sep = () => h('div', { class: 'sep' });
let toastT, toastNow = null, toastBack = null;
function toast(text, act, fn, again) {
  if (!again && toastNow && toastNow.a[0] !== text && toastNow.a[0].length > 90 && Date.now() - toastNow.at < toastNow.ms * .6 && $('toast')) toastBack = toastNow.a; // длинное не успели дочитать: покажем его ещё раз после нового
  document.querySelectorAll('#toast').forEach(e => e.remove());
  const t = h('div', { id: 'toast', class: 'float', role: 'status' }, h('div', {}, text), act ? h('button', { type: 'button', class: 'btn', onclick: () => { popGone(t); fn(); } }, act) : null);
  document.body.append(t); decorate(t);
  t.style.left = Math.round((innerWidth - t.offsetWidth) / 2) + 'px'; t.style.top = Math.round(innerHeight - t.offsetHeight - 28) + 'px';
  sendLayout(); clearTimeout(toastT); if (moving()) t.animate([{ transform: 'translateY(2.2rem) scale(.96)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: moveMs(340), easing: EASE }); const ms = Math.max(act ? 7000 : 3000, 2000 + text.length * 75), end = () => { popGone(t); toastNow = null; const b = toastBack; toastBack = null; if (b) setTimeout(() => $('toast') || toast(...b, true), 400); };
  toastNow = { a: [text, act, fn], at: Date.now(), ms }; toastT = setTimeout(end, ms); t.onpointerenter = () => clearTimeout(toastT); t.onpointerleave = () => { clearTimeout(toastT); toastT = setTimeout(end, 2500); };
}

// ---------- верхняя панель ----------
const bSide = ib('side', 'Свернуть или развернуть вкладки (Ctrl+Shift+B)', () => toggleSide()), bBack = ib('back', 'Назад (Alt+←)', () => send('back')), bFwd = ib('fwd', 'Вперёд (Alt+→)', () => send('forward')), bRel = ib('reload', 'Обновить (F5)', () => send('reload'));
bSide.id = 'bSide'; bBack.classList.add('back'); bFwd.classList.add('fwd');
bRel.addEventListener('click', () => { if (S.anim !== 'off') bRel.firstChild.animate([{ transform: 'none' }, { transform: 'rotate(1turn)' }], { duration: 600 / (S.speed / 100), easing: 'cubic-bezier(.3,.9,.3,1)' }); });
$('nav').append(bSide, h('div', { class: 'navs gb' }, bBack, bFwd, bRel));
$('rail').firstChild.append(h('i', { class: 'line' }), ...[['star', 'Закладки', 'bookmarks'], ['hist', 'История (Ctrl+H)', 'history'], ['down', 'Загрузки (Ctrl+J)', 'downloads']].map(([i, n, p]) => ib(i, n, () => send('open', { page: p }))), ib('mask', 'Приватная вкладка (Ctrl+Shift+N)', () => send('newTab', { private: true })), ib('reborn', 'Вернуть закрытую вкладку (Ctrl+Shift+T)', () => send('reborn')), ib('moon', 'Освободить память', () => send('sleepAll')), ib('gear', 'Настройки (Ctrl+,)', () => send('open', { page: 'settings' })));
const bDl = ib('down', 'Загрузки (Ctrl+J)', () => send('open', { page: 'downloads' })), bPerf = ib('gauge', 'Нагрузка браузера', () => perf(), { 'data-pop': 1 }), bMenu = ib('menu', 'Меню', () => menu(), { 'data-pop': 1, id: 'bMenu' });
const bMode = ib('game', 'Обычный или Game-режим', e => setMode(game() ? 'normal' : 'game', e)); bMode.append(h('span', {}, 'GAME')); bMode.id = 'bMode';
$('tools').append(bMode, bDl, bPerf, bMenu);
const wb = (n, t, a) => h('button', { type: 'button', class: 'g', title: t, 'aria-label': t, onclick: () => send('win', { act: a }) }, icon(n));
const bMax = wb('max', 'Развернуть', 'max');
$('wins').append(wb('min', 'Свернуть', 'min'), bMax, wb('wx', 'Закрыть', 'close'));
$('star').append(icon('star')); $('star').onclick = () => { star(); popStar(); };
$('grip').onpointerdown = () => send('win', { act: 'top' });
// За пустое место панели окно перетаскивается, двойной щелчок разворачивает, правая кнопка открывает системное меню
const hold = e => !e.target.closest('button,input,a,#omni,.tab,.ib,#hud,#sites') && (e.target.closest('#bar') || document.body.classList.contains('ptop') && e.target.closest('#side'));
addEventListener('pointerdown', e => {
  if (e.button || e.detail > 1 || !hold(e)) return; const x = e.screenX, y = e.screenY, end = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('blur', end); };
  const mv = m => { if (!(m.buttons & 1)) return end(); if (Math.hypot(m.screenX - x, m.screenY - y) > 3) { end(); send('win', { act: 'move' }); } };
  addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('blur', end);
});
addEventListener('dblclick', e => { if (hold(e)) send('win', { act: 'max' }); });
addEventListener('contextmenu', e => { if (hold(e)) { e.preventDefault(); send('win', { act: 'menu' }); } });
function star() { const t = cur(); if (internal(t)) return; if (marks.some(m => m.u === t.url)) unmark(t.url); else send('bookmark', { url: t.url, title: nameOf(t) }); }
function unmark(u) { // удаление можно отменить: закладка вернётся на то же место со своим именем и картинкой
  const at = marks.findIndex(m => m.u === u), m = marks[at]; if (!m) return; send('bookmark', { url: u });
  toast('Закладка удалена', 'Вернуть', () => { if (!marks.some(x => x.u === u)) saveMarks([...marks.slice(0, at), m, ...marks.slice(at)]); });
}
let perfT;
function perf() {
  const n = () => h('strong', {}, '…'), a = n(), b = n(), c = n(), lim = h('div', { class: 'sub' }, S.memLimit ? 'Лимит памяти: ' + gb(S.memLimit) : 'Лимита памяти нет. Поставить его можно в настройках.');
  const p = openPop('perf', under(bPerf, popW()), popW(), [
    h('div', { class: 'nums' }, h('div', {}, a, 'память'), h('div', {}, b, 'процессор'), h('div', {}, c, 'вкладок спит')), lim,
    h('button', { class: 'btn', type: 'button', onclick: () => { closePop(); send('sleepAll'); } }, 'Освободить память')], 'perf');
  if (!p) return;
  bPerf.classList.add('on');
  p.show = m => { a.textContent = gb(m.mem); b.textContent = m.cpu + '%'; c.textContent = m.asleep + ' из ' + m.total; };
  send('perf'); perfT = setInterval(() => send('perf'), 1500);
}
const gb = m => m >= 1024 ? (m / 1024).toFixed(1).replace('.', ',') + ' ГБ' : Math.round(m) + ' МБ';

// ---------- адресная строка и подсказки ----------
const looksUrl = s => /^(https?|file|edge|view-source|tensei):/i.test(s) || (!/\s/.test(s) && /^(localhost|\d{1,3}(\.\d{1,3}){3}|([\p{L}\p{N}_-]+\.)+\p{L}{2,})(:\d+)?([/?#]|$)/iu.test(s));
let seq = 0;
function suggestBox(input, anchor) {
  let list = [], pick = 0, typed = '', mine = 0;
  const go = o => { closePop(); input.blur(); if (o.k === 'tab') send('activate', { id: o.id }); else send('nav', { text: o.u }); };
  const draw = () => {
    if (document.activeElement !== input || !list.length) return;
    closePop(); const r = anchor.getBoundingClientRect();
    openPop('sug', { x: r.left, y: r.bottom + 6 }, r.width, list.map((o, i) => h('button', { type: 'button', class: 'mi g' + (i === pick ? ' on' : ''), onpointerdown: e => { e.preventDefault(); go(o); } },
      o.k === 'go' ? icon(looksUrl(o.u) ? 'open' : 'search') : fav(o.u, o.f), h('span', {}, o.t || o.u), h('small', {}, o.k === 'tab' ? 'открытая вкладка' : o.k === 'go' ? (looksUrl(o.u) ? 'перейти' : ENGINES[S.engine]) : host(o.u)))));
  };
  input.addEventListener('input', () => {
    typed = input.value.trim(); pick = 0; mine = ++seq;
    if (!typed) { list = []; closePop(); return; }
    list = [{ k: 'go', u: typed }, ...list.filter(o => o.k !== 'go' && (o.u + o.t).toLowerCase().includes(typed.toLowerCase()))]; draw(); send('suggest', { q: typed, seq: mine });
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); const o = pick ? list[pick] : { k: 'go', u: input.value.trim() }; if (o.u) go(o); }
    else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && list.length) { e.preventDefault(); pick = (pick + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length; input.value = list[pick].u; document.querySelectorAll('.float .mi').forEach((m, i) => m.classList.toggle('on', i === pick)); }
    else if (e.key === 'Escape') { e.stopPropagation(); list = []; input.blur(); if (popKey === 'sug') closePop(); toPage(); }
  });
  input.addEventListener('blur', () => { list = []; if (popKey === 'sug') closePop(); });
  return m => { if (m.seq === mine && typed) { list = [{ k: 'go', u: typed }, ...m.list]; pick = 0; draw(); } };
}
const addr = $('addr'), sugMain = suggestBox(addr, $('omni'));
let sugHome = null;
$('omni').onsubmit = e => e.preventDefault();
addr.onfocus = () => { const t = cur(); addr.value = t && t.url !== '' ? t.url : ''; setTimeout(() => addr.select()); };
addr.addEventListener('blur', drawAddr);
// Длинный адрес обрезаем слева: настоящий владелец сайта всегда написан в конце, а не в начале
const tail = h1 => h1.length > 42 ? '…' + h1.slice(-42) : h1;
function drawAddr() {
  const t = cur(); if (!t) return;
  const inn = internal(t), b = $('omniIcon');
  if (document.activeElement !== addr) addr.value = t.url === '' ? '' : inn ? NAMES[t.url] || '' : /^https?:/.test(t.url) ? tail(host(t.url)) + (t.title ? '  ·  ' + t.title : '') : t.url;
  b.ic = ''; b.replaceChildren(icon(t.priv ? 'mask' : inn ? 'search' : t.url.startsWith('https:') && !t.bad ? 'lock' : 'open'));
  const bad = t.bad || t.url.startsWith('http:') && !/^http:\/\/(localhost|127\.)/.test(t.url); b.classList.toggle('warn', bad); if (bad) b.append('Не защищено');
  const kept = marks.some(m => m.u === t.url); $('star').hidden = inn; $('star').classList.toggle('on', kept); $('star').title = (kept ? 'Убрать из закладок' : 'Добавить в закладки') + ' (Ctrl+D)'; $('star').setAttribute('aria-label', $('star').title); $('star').setAttribute('aria-pressed', String(kept));
  bBack.disabled = !t.back; bFwd.disabled = !t.fwd; bRel.disabled = inn; setIcon(bRel, t.loading && !inn ? 'stop' : 'reload');
}

// ---------- вкладки ----------
const els = new Map(); let drag = null, late = false, stopDrag = null;
const tabsBox = $('tabs');
$('sideEnd').append(h('button', { class: 'add g', type: 'button', title: 'Новая вкладка (Ctrl+T)', onclick: () => send('newTab') }, icon('plus'), h('span', {}, 'Новая вкладка')));
function mark() {
  const e = els.get(T.active), m = $('mark'); if (!e) return;
  m.style.width = e.offsetWidth + 'px'; m.style.height = e.offsetHeight + 'px'; m.style.transform = `translate(${e.offsetLeft}px,${e.offsetTop}px)`;
}
const mateOf = id => !!T.pair && (T.pair.a === id || T.pair.b === id);
function drawTabs() {
  if (drag) { late = true; return; }
  const order = T.list.map(t => t.id + (t.pinned ? 'p' : '') + (t.group ? t.group.id + (t.group.shut ? '-' + (t.id === T.active) : '') : '')).join(), same = order === drawTabs.order; drawTabs.order = order;
  const move = S.anim !== 'off' && !same, ms = 320 / (S.speed / 100), was = move ? new Map([...els, ...grpEls].map(([id, e]) => [id, [e.offsetLeft, e.offsetTop, e.offsetWidth]])) : null;
  const ids = new Set(T.list.map(t => t.id));
  for (const [id, e] of els) if (!ids.has(id)) {
    els.delete(id);
    if (!move || !e.offsetWidth) { e.remove(); continue; }
    const [x, y, w] = was.get(id); e.classList.add('ghost'); e.style.cssText = `left:${x}px;top:${y}px;width:${w}px`;
    e.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 100% 0 0)', opacity: .4 }], { duration: ms * .6, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' }).onfinish = () => e.remove();
  }
  if (drawTabs.seen) { const now = T.list.length; if (now !== drawTabs.seen) snd(now > drawTabs.seen ? 'open' : 'close'); } drawTabs.seen = T.list.length;
  let prev = $('mark'), gNow = ''; grpClean();
  T.list.forEach(t => {
    const g = t.group, gid = g ? g.id : ''; if (g && gid !== gNow) { const e = grpHead(g); if (prev.nextSibling !== e) prev.after(e); prev = e; } gNow = gid;
    let e = els.get(t.id); const fresh = !e;
    if (fresh) { e = makeTab(t.id); els.set(t.id, e); }
    const sig = [t.url, t.title, t.fav, t.loading, t.pinned, t.priv, t.muted, t.audio, t.asleep, t.id === T.active, mateOf(t.id), JSON.stringify([tabLook(t), g])].join('|');
    if (e.sig !== sig) {
      e.sig = sig;
      e.className = ['tab g', t.id === T.active && 'on', t.loading && 'load', t.pinned && 'pin', t.priv && 'priv', t.asleep && 'asleep', mateOf(t.id) && 'mate', ...tabDress(e, t)].filter(Boolean).join(' ');
      e.setAttribute('aria-selected', t.id === T.active); e.title = nameOf(t) + (t.asleep ? '\nСпит и почти не занимает память' : '') + '\nЗакрывается двойным щелчком';
      e.replaceChildren(tabIcon(t), h('span', { class: 'name' }, tabName(t)),
        t.audio || t.muted ? h('button', { class: 'mini', type: 'button', title: t.muted ? 'Включить звук' : 'Выключить звук', onclick: () => send('mute', { id: t.id }) }, icon(t.muted ? 'mute' : 'sound')) : '',
        t.pinned ? '' : h('button', { class: 'mini x', type: 'button', tabIndex: -1, title: 'Закрыть вкладку', 'aria-label': 'Закрыть вкладку', onclick: () => { xAt = Date.now(); send('close', { id: t.id }); } }, icon('x')));
    }
    if (prev.nextSibling !== e) prev.after(e);
    prev = e;
    e.fresh = fresh;
  });
  if (same && drawTabs.active === T.active) return;
  mark(); if (move) { clearTimeout(drawTabs.fix); drawTabs.fix = setTimeout(mark, ms + 60); } // размер берём до анимации появления, потом сверяем
  if (move) for (const [id, e] of [...els, ...grpEls]) {
    if (!e.offsetWidth) continue;
    if (e.fresh || !was.get(id)?.[2]) { if (S.tabsPos === 'top') e.animate([{ maxWidth: 0, minWidth: 0, opacity: 0 }, { maxWidth: '12rem', opacity: 1 }], { duration: ms, easing: 'cubic-bezier(.2,.8,.25,1)' }); else e.animate([{ opacity: 0, transform: 'translateX(-1rem)' }, { opacity: 1, transform: 'none' }], { duration: ms * 1.1, easing: 'cubic-bezier(.2,.9,.25,1)' }); }
    else { const [x, y] = was.get(id), dx = x - e.offsetLeft, dy = y - e.offsetTop; if (dx || dy) e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: ms, easing: 'cubic-bezier(.2,.9,.25,1)' }); }
  }
  if (drawTabs.active !== T.active) { drawTabs.active = T.active; els.get(T.active)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
}
const quickMark = id => { const now = T.active; els.get(now)?.classList.remove('on'); els.get(id)?.classList.add('on'); T.active = id; mark(); T.active = now; }; // подсветка едет сразу, не дожидаясь ответа окна
let xAt = 0; // только что закрыли крестиком: второй щелчок не должен закрыть соседнюю вкладку
function makeTab(id) {
  const e = h('div', { role: 'tab', tabIndex: 0 });
  e.onkeydown = k => { if (k.key === 'Enter' && k.target === e) send('activate', { id }); };
  e.ondblclick = m => { if (!m.target.closest('.mini') && Date.now() - xAt > 600) send('close', { id }); };
  e.onmousedown = m => { if (m.button === 1) m.preventDefault(); };
  e.onauxclick = m => { if (m.button === 1) send('close', { id }); };
  e.oncontextmenu = m => tabMenu(id, m.clientX, m.clientY);
  e.onpointerdown = p => {
    if (p.button || p.target.closest('.mini')) return;
    if (id !== T.active) { send('activate', { id }); quickMark(id); }
    tabDrag(p, e, [e]);
  };
  return e;
}
function tabMenu(id, x, y) {
  const t = T.list.find(q => q.id === id); if (!t) return; closePop();
  openPop('tab' + id, { x, y }, 260, [
    item('pin', t.pinned ? 'Открепить' : 'Закрепить', () => send('pin', { id })), ...tabItems(t, x, y), item('copy', 'Дублировать', () => send('dup', { id })), T.pair?.on && mateOf(id) ? item('split', 'Оставить один сайт', () => send('split', { act: 'end' })) : id !== T.active && !internal(t) && !internal(cur()) ? item('split', 'Открыть рядом', () => send('split', { act: 'tab', id })) : null, !internal(t) && !S.sites.some(s => s.u === t.url) ? item('side', 'На боковую линию', () => { saveSites([...S.sites, { u: t.url, t: host(t.url) }]); if (S.tabsPos === 'top' && !S.rail) toggleSide(); }) : null,
    item(t.muted ? 'sound' : 'mute', t.muted ? 'Включить звук' : 'Выключить звук', () => send('mute', { id })),
    id !== T.active && !t.asleep && !internal(t) ? item('moon', 'Усыпить', () => send('sleep', { id })) : null, sep(),
    !internal(t) && !t.priv ? item('book', 'Гайд поверх игры', () => send('guide', { act: 'open', url: t.url })) : null, item('reborn', 'Вернуть закрытую вкладку', () => send('reborn')), item('ring', 'Круг перерождений', () => send('open', { page: 'ring' })), item('x', 'Закрыть остальные', () => send('closeOthers', { id })), item('x', 'Закрыть', () => send('close', { id }), 'Ctrl+W')].filter(Boolean));
}
new ResizeObserver(() => { if (!drag) mark(); }).observe(tabsBox); // сменился масштаб или ширина окна: подсветка подстраивается под вкладку
tabsBox.addEventListener('wheel', e => { if (S.tabsPos === 'top') tabsBox.scrollLeft += e.deltaY; }, { passive: true });

// ---------- страницы ----------
let shown = '', clockT;
const homeSeen = new Set(), calmDraw = e => e.getAnimations({ subtree: true }).forEach(a => { if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish(); });
function drawStage() {
  const t = cur(); if (!t) return; dockPin();
  const inn = internal(t), key = inn ? t.url + (t.priv ? '!' : '') + (t.url === '' ? t.id : '') : T.pair?.on ? 'pair' : t.ready ? 'web' : 'wait' + host(t.url);
  document.body.classList.toggle('home', ['', 'tensei:account'].includes(t.url));
  fx(); holeDraw();
  if (key === shown) return;
  shown = key; shotEnd(); clearTimeout(clockT); ticks = []; sugHome = null;
  const st = $('stage');
  if (t.url === '') {
    st.replaceChildren(...[homePage(t), widget(1), widget(2)].filter(Boolean)); fillTiles(); if ($('corner')) fillCorner(); runTicks(); fitWid(); send('top'); fx(); // плитки и игры сразу: карточка не дорастает на глазах
    if (homeSeen.has(t.id)) { calmDraw(st); requestAnimationFrame(() => calmDraw(st)); } homeSeen.add(t.id); // вернулись на вкладку: логотип и часы уже на месте
  }
  else if (t.url === 'tensei:settings') drawSettings(true);
  else if (t.url === 'tensei:history') { st.replaceChildren(historyPage()); send('history', { q: '' }); }
  else if (t.url === 'tensei:bookmarks') drawBookmarks();
  else if (t.url === 'tensei:account') st.replaceChildren(syn.mailOn !== false ? accPage() : h('div', { class: 'page hero' }, h('div', { class: 'card acc' }, h('h1', {}, 'Вход по почте'), h('p', {}, 'Скоро будет. А синхронизация уже работает, по секретной фразе.'), btn('Профили и синхронизация', whoSet))));
  else if (t.url === 'tensei:downloads') { send('downloads'); drawDownloads(true); }
  else if (t.url === 'tensei:notes') { notesPage(); send('note', { act: 'list' }); }
  else if (t.url === 'tensei:ring') { ringPage(); send('ring', { act: 'list' }); }
  else if (key === 'pair') st.replaceChildren(h('div', { class: 'pairbg' }));
  else if (key === 'web') st.replaceChildren(); // под сайтом ничего не рисуем и не крутим
  else st.replaceChildren(h('div', { class: 'wait' }, h('i'), host(t.url)));
}
// ---------- проверка настроек ----------
// Файл настроек мог испортиться или прийти с другого устройства: берём только знакомое и того же вида, остальное будет как в начале
const LISTS = { sites: 1, dockApps: 1, worlds: 0, barLooks: 0, shieldOff: 2, popOk: 2, tileHide: 2 }, isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
const sameKind = (k, v) => v != null && typeof v === typeof DEF[k] && Array.isArray(v) === Array.isArray(DEF[k]);
function tidySet(o) {
  const r = {}; for (const [k, v] of Object.entries(isObj(o) ? o : {})) if (!(k in DEF) || sameKind(k, v)) r[k] = v;
  for (const [k, kind] of Object.entries(LISTS)) if (r[k]) r[k] = r[k].filter(x => kind === 2 ? typeof x === 'string' : isObj(x) && (!kind || typeof x.u === 'string'));
  if (r.custom && (r.custom.length !== 3 || r.custom.some(c => !HEX6.test(c)))) delete r.custom; if (r.font && !Object.hasOwn(FONTS, r.font)) delete r.font; if (r.widFont && r.widFont !== 'theme' && !Object.hasOwn(FONTS, r.widFont)) delete r.widFont;
  if (r.lineBy) r.lineBy = Object.fromEntries(Object.entries(r.lineBy).filter(([, v]) => Array.isArray(v))); return r;
}
// ---------- сообщения от браузера ----------
const ON = {
  init(m) {
    const old = tidySet(m.settings);
    if (!old.v || old.v < 2) for (const k of ['theme', 'veil', 'gap', 'radius', 'anim', 'speed', 'flow', 'clock', 'wall', 'custom', 'customDark', 'angle']) delete old[k]; // оформление версии 1.0 начинаем заново
    S = { ...DEF, ...old, v: 8 }; upgrade(old); if (!old.homeSite && !old.sites?.length) S.sites = DEF.sites; /* сайт AETHRON ставим один раз и только на пустую линию: убрали, значит не нужен */ if ((old.v || 1) < 8) { if (!S.memLimit || S.memLimit > 512) S.memLimit = 512; if (S.saver === 'off') S.saver = 'max'; } // один раз: с выключенной экономией браузер занимал больше 800 МБ
    if ((old.v || 1) < 6) { S.fx = true; S.memLimit = 512; } delete S.sleepMin; if ((old.v || 1) < 4) S.rail = true; if ((old.v || 1) < 3) { S.clock = 'none'; if (/^\s*tenseim\s*$/i.test(S.greet)) S.greet = ''; } // время теперь показывает виджет в углу
    S.custom = [...S.custom];
    marks = m.bookmarks || []; if ((old.v || 1) < 7) pickTiles(); favs = new Set(m.favs); favSmall = new Set(m.favSmall); animePics = new Map(Object.entries(m.anime)); films = m.series || []; worldNow = m.world || 'main'; version = m.version; booted = true; ON.max({ on: m.max }); const base = old.base; apply(); if (base !== S.base || old.v !== 8 || !old.homeSite) send('settings', { data: S }); animeAsk(picId()); greetStart(m.hello);
  },
  tabs(m) { if (m.active !== T.active && document.activeElement === addr) addr.blur(); /* вкладка сменилась: недописанный адрес к ней не относится */ const moved = m.active !== T.active; T = m; drawTabs(); drawAddr(); drawStage(); if (moved && internal(cur())) { let n = 5; const step = () => --n ? requestAnimationFrame(step) : send('shown', { id: m.active }); step(); } /* два кадра рисуем, ещё два они идут до экрана */ hereSites(); drawShield(); splitDraw(); bPip.hidden = !cur()?.audio; }, shield(m) { shieldId = m.id; if (m.fresh) { again = '?1'; apply(); } if (S.shieldOff.length || m.fresh) shieldSend(); },
  bookmarks(m) { marks = m.list; drawAddr(); drawSites(); fillTiles(); if (cur()?.url === 'tensei:bookmarks') drawBookmarks(); },
  suggest(m) { sugMain(m); sugHome?.(m); },
  history(m) { fillHistory(m.list); },
  top(m) { top8 = m.list; fillTiles(); },
  downloads(m) { dls = m.list; dlRing(); if (cur()?.url === 'tensei:downloads') drawDownloads(); },
  perf(m) { if (popKey === 'perf') pop.show(m); hudShow(m); widPerf?.(m); }, fav(m) { favs.add(m.h); favSmall.delete(m.h); favVer[m.h] = Date.now(); clearTimeout(favT); favT = setTimeout(() => { drawSites(true); fillTiles(); }, 120); },
  async favDraw(m) { // любой формат превращаем в PNG 128 на 128; мелкое не растягиваем
    try {
      const i = new Image(); i.src = m.src; await i.decode(); const c = document.createElement('canvas'), nw = i.naturalWidth || 128, nh = i.naturalHeight || 128, n = m.src.startsWith('data:image/svg') ? 128 : Math.min(128, Math.max(nw, nh)), k = n / Math.max(nw, nh), g = c.getContext('2d');
      c.width = c.height = n; g.imageSmoothingQuality = 'high'; g.drawImage(i, (n - nw * k) / 2, (n - nh * k) / 2, nw * k, nh * k); send('favPng', { h: m.h, data: c.toDataURL('image/png') });
    } catch { }
  },
  zoom(m) { if (popKey === 'menu') pop.zv.textContent = m.v + '%'; },
  wall(m) { S.own = m.name; S.pic = 'own'; restyle(); toast('Обои обновлены'); },
  toast(m) { toast(m.text); snd('ding'); }, favsGone() { wipeFavs(); drawSites(true); fillTiles(); drawTabs(); }, wipeKey() { goTo('priv', 'Очистить'); },
  popup(m) { // сайт сам открыл окно: его можно пустить один раз или разрешить сайту насовсем
    toast('Заблокировано окно ' + (host(m.url) || ''), 'Открыть', () => { send('newTab', { url: m.url, private: m.priv }); if (!m.priv && m.from) toast('Всегда пускать окна сайта ' + m.from + '?', 'Пускать', () => set('popOk', [...new Set([...S.popOk, m.from])], true)); });
  },
  max(m) { document.body.classList.toggle('max', m.on); setIcon(bMax, m.on ? 'unmax' : 'max'); bMax.title = m.on ? 'Свернуть в окно' : 'Развернуть'; },
  focus(m) { focused = m.on; document.body.classList.toggle('idle', !m.on); if (m.on && sys.known) send('sys'); hudRun(); fx(); runTicks(); },
  full(m) { fullOn = m.on; sendLayout(); }, omni(m) { if (m.back && document.activeElement === addr) toPage(); else addr.focus(); }, star, sidebar: toggleSide
};
chrome.webview.addEventListener('message', e => ON[e.data.t]?.(e.data));
$('hudNap').textContent = 'Освободить'; $('hudNap').onclick = () => send('sleepAll');
// Старые настройки: цвета обводки были общими для всех тем, теперь у каждой темы свои
function upgrade(o) {
  if ((o.v || 1) >= 5) return; const key = lineKey();
  if (o.lineA || o.lineB || o.lineC) S.lineBy = { [key]: [o.lineA, o.lineB, o.lineC] }; S.lineKind = { solid: 'solid', grad: 'grad', anim: { comet: S.lineCount > 1 ? 'twin' : 'comet', dash: 'dash' }[o.lineStyle] || 'flow' }[o.line] || 'auto';
  if (o.widBg) S.widSkin = 'glass'; if (o.splashHold === 900) S.splashHold = 500; for (const k of ['lineA', 'lineB', 'lineC', 'lineFps', 'edge2', 'widBg']) delete S[k];
}
addEventListener('DOMContentLoaded', () => { if (window.BOOT) ON.init(BOOT); send('ready'); if (!window.BOOT) $('splash').remove(); }); // после rail.js
