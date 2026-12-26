'use strict';
// Движение: окошки разворачиваются от курсора, у меню есть подменю, выбранное переезжает, удалённое уезжает.
// Двигаем только то, что умеет видеокарта сама (сдвиг, прозрачность, обрезка): остальная страница при этом не пересчитывается.
const EASE = 'cubic-bezier(.16,1,.3,1)', moveMs = n => n / (S.speed / 100), moving = () => S.anim === 'full';

// ---------- окошко разворачивается от места, где нажали ----------
function unfold(e, x, y) {
  if (S.anim === 'off' || !e.animate) return; if (e.children.length > 9) e.classList.add('long'); const w = e.offsetWidth, hh = e.offsetHeight, k = Math.max(0, Math.min(1, (y - e.offsetTop) / hh)), kx = Math.max(0, Math.min(1, (x - e.offsetLeft) / w));
  if (S.anim === 'calm') { e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: moveMs(120) }); return; }
  const a = k * 82, b = (1 - k) * 82, cut = getComputedStyle(e).clipPath.startsWith('polygon'), shape = (t, u) => cut ? `polygon(12px ${t}%,100% ${t}%,100% calc(${100 - u}% - 12px),calc(100% - 12px) ${100 - u}%,0% ${100 - u}%,0px calc(${t}% + 12px))` : `inset(${t}% 0% ${u}% 0% round 10px)`;
  e.style.transformOrigin = `${kx * 100}% ${k * 100}%`;
  e.animate([{ clipPath: shape(a, b), opacity: 0, transform: 'scale(.965)' }, { opacity: 1, offset: .3 }, { clipPath: shape(0, 0), opacity: 1, transform: 'none' }], { duration: moveMs(Math.min(340, 210 + hh * .2)), easing: EASE });
}

// ---------- меню со стрелкой: подменю сбоку ----------
let side2 = null; // открытое подменю: само окошко и строка, из которой оно вышло
let sideT = 0; const inPop = e => !!pop?.contains(e) || !!side2?.el.contains(e);
function subShut(back) {
  clearTimeout(sideT); if (!side2) return; const { el, by } = side2; side2 = null; by.setAttribute('aria-expanded', 'false'); by.classList.remove('open');
  if (S.anim === 'off') el.remove(); else { el.classList.add('bye'); setTimeout(() => { if (el.isConnected) { el.remove(); sendLayout(); } }, 120); } if (back) by.focus({ preventScroll: true }); sendLayout();
}
function subOpen(by, first) {
  clearTimeout(sideT); if (side2?.by === by) { if (first) popStops(side2.el)[0]?.focus({ preventScroll: true }); return; } subShut(); if (!pop || by.disabled) return;
  const kids = by.kids().filter(Boolean); kids.forEach((k, i) => k.style.setProperty('--i', i)); const el = h('div', { class: 'float gb rows sub2', role: 'menu', tabIndex: -1 }, kids); document.body.append(el);
  const p = pop.getBoundingClientRect(), r = by.getBoundingClientRect(), w = el.offsetWidth, hh = el.offsetHeight, right = p.left + pop.offsetWidth - 5 + w < innerWidth - 8, x = right ? p.left + pop.offsetWidth - 5 : Math.max(8, p.left - w + 5);
  el.style.left = Math.round(x) + 'px'; el.style.top = Math.round(Math.max(8, Math.min(innerHeight - hh - 8, r.top - 7))) + 'px'; by.setAttribute('aria-expanded', 'true'); by.classList.add('open'); side2 = { el, by, right };
  decorate(el); el.addEventListener('keydown', popKeys); el.addEventListener('pointerenter', () => clearTimeout(sideT)); unfold(el, right ? x : x + w, r.top + r.height / 2); sendLayout(); if (first) popStops(el)[0]?.focus({ preventScroll: true });
}
const more = (ic, text, kids, off) => { const b = h('button', { class: 'mi g deep', type: 'button', disabled: !!off, 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: () => subOpen(b, byKey) }, icon(ic), h('span', {}, text), h('i', { class: 'chev' })); b.kids = kids; return b; };
const pick1 = (ic, text, fn, hint, off) => { const b = item(ic, text, fn, hint); b.disabled = !!off; return b; };
// Курсор по пути к подменю задевает соседние строки. Пока он едет в его сторону, подменю не прячем
let wasX = 0, wasY = 0; addEventListener('pointermove', e => { if (!pop) return; clearTimeout(unfold.at); unfold.at = setTimeout(() => { wasX = e.clientX; wasY = e.clientY; }, 60); }, { passive: true });
function toSide(e) {
  if (!side2) return false; const r = side2.el.getBoundingClientRect(), x = side2.right ? r.left : r.right, dx = e.clientX - wasX; if (side2.right ? dx <= 0 : dx >= 0) return false;
  const k = (x - wasX) / dx, at = wasY + (e.clientY - wasY) * k; return k > 0 && at > r.top - 40 && at < r.bottom + 40;
}
document.addEventListener('pointerover', e => {
  const b = pop && e.target.closest?.('.mi'); if (!b || !pop.contains(b) || b === side2?.by) { if (b) clearTimeout(sideT); return; } clearTimeout(sideT);
  if (b.kids) sideT = setTimeout(() => subOpen(b), side2 && toSide(e) ? 280 : 90); else if (side2) sideT = setTimeout(() => subShut(), toSide(e) ? 300 : 110);
});

// ---------- меню вкладки ----------
tabMenu = (id, x, y) => { // eslint-disable-line no-func-assign
  const l = T.list, t = l.find(q => q.id === id); if (!t) return; closePop(); const inn = internal(t), at = l.indexOf(t), top = S.tabsPos === 'top', web = /^https?:/.test(t.url), kept = marks.some(m => m.u === t.url), pins = l.filter(q => q.pinned).length;
  const same1 = t.url ? l.filter(q => q !== t && !q.pinned && q.url === t.url && q.priv === t.priv) : [], ids = f => l.filter((q, i) => q !== t && !q.pinned && f(q, i)).map(q => q.id), shut = f => () => send('closeMany', { id, ids: ids(f) }), some = f => ids(f).length, num = f => String(some(f) || '');
  const lo = t.pinned ? 0 : pins, hi = t.pinned ? pins - 1 : l.length - 1, to = i => () => send('move', { id, index: i }), before = (q, i) => i < at, after = (q, i) => i > at, naps = q => q.asleep;
  openPop('tab' + id, { x, y }, 326, [
    h('div', { class: 'mhat' }, tabIcon(t), h('b', {}, tabName(t))),
    pick1('plus', 'Новая вкладка рядом', () => send('newNear', { id })),
    more('folder', t.group ? 'Группа' : 'Добавить в группу', () => [...grpAll().filter(g => !t.group || g.id !== t.group.id).map(g => { const b = item('folder', grpName(g), () => send('group', { act: 'put', g, tabs: [id] }), String(grpTabs(g.id).length)); b.firstChild.replaceWith(h('i', { class: 'gdot', style: '--gc:' + g.c }, g.e)); return b; }),
      item('plus', 'Новая группа', () => { const g = grpNew([id]); setTimeout(() => grpForm(g.id, x, y), 180); }), t.group ? sep() : null, t.group ? item('pen', 'Изменить группу', () => grpForm(t.group.id, x, y)) : null, t.group ? item('back', 'Убрать из группы', () => send('group', { act: 'out', tabs: [id] })) : null], t.pinned),
    T.pair?.on && mateOf(id) ? item('split', 'Оставить один сайт', () => send('split', { act: 'end' })) : pick1('split', 'Открыть рядом', () => send('split', { act: 'tab', id }), '', id === T.active || inn || internal(cur())), sep(),
    pick1('reload', 'Обновить вкладку', () => send('refresh', { id }), id === T.active ? 'F5' : '', inn), pick1(t.muted ? 'sound' : 'mute', t.muted ? 'Включить звук' : 'Выключить звук', () => send('mute', { id }), '', inn), item('pin', t.pinned ? 'Открепить' : 'Закрепить', () => send('pin', { id })),
    pick1('moon', 'Усыпить', () => send('sleep', { id }), t.asleep ? 'спит' : '', id === T.active || t.asleep || inn), item('copy', 'Дублировать', () => send('dup', { id })), sep(),
    item('pen', 'Имя, значок и цвет', () => tabForm(id, x, y)), pick1('star', kept ? 'Убрать из закладок' : 'Добавить в закладки', () => { if (kept) return unmark(t.url); send('bookmark', { url: t.url, title: nameOf(t) }); toast('Закладка добавлена'); }, id === T.active ? 'Ctrl+D' : '', inn),
    more('swap', 'Переместить', () => [pick1('first', 'В самое начало', to(lo), '', at <= lo), pick1(top ? 'back' : 'up', top ? 'Левее' : 'Выше', to(at - 1), '', at <= lo), pick1(top ? 'fwd' : 'dn', top ? 'Правее' : 'Ниже', to(at + 1), '', at >= hi), pick1('last', 'В самый конец', to(hi), '', at >= hi)], l.length < 2),
    more('open', 'Открыть по-другому', () => [pick1('mask', 'В приватной вкладке', () => send('newTab', { url: t.url, private: true }), '', t.priv), pick1('dock', 'В боковом окне', () => dockOpen(t.url), '', t.priv), pick1('book', 'Гайд поверх игры', () => send('guide', { act: 'open', url: t.url }), '', t.priv), pick1('side', 'На боковую линию', () => { saveSites([...S.sites, { u: t.url, t: host(t.url) }]); if (S.tabsPos === 'top' && !S.rail) toggleSide(); }, '', S.sites.some(s => s.u === t.url)), sep(), item('copy', 'Скопировать адрес', async () => { await copyText(t.url); toast('Адрес скопирован'); })], !web), sep(),
    item('x', 'Закрыть вкладку', () => send('close', { id }), 'Ctrl+W'), pick1('x', 'Закрыть одинаковые', () => send('closeMany', { id, ids: same1.map(q => q.id) }), String(same1.length || ''), !same1.length),
    more('x', 'Закрыть несколько', () => [pick1('x', top ? 'Все левее' : 'Все выше', shut(before), num(before), !some(before)), pick1('x', top ? 'Все правее' : 'Все ниже', shut(after), num(after), !some(after)), pick1('moon', 'Все спящие', shut(naps), num(naps), !some(naps)), pick1('x', 'Все остальные', shut(() => true), num(() => true), !some(() => true))], !some(() => true)), sep(),
    pick1('reborn', 'Вернуть закрытую вкладку', () => send('reborn'), 'Ctrl+Shift+T', !T.closed), item('ring', 'Круг перерождений', () => send('open', { page: 'ring' }))
  ], 'rows');
};
// Правая кнопка по пустому месту под вкладками
$('side').addEventListener('contextmenu', e => {
  if (S.tabsPos === 'top' || e.target.closest('.tab,.tgrp,#hud,#sites,.crow,input')) return; const x = e.clientX, y = e.clientY; closePop();
  openPop('tabsAll', { x, y }, 326, [item('plus', 'Новая вкладка', () => send('newTab'), 'Ctrl+T'), item('mask', 'Приватная вкладка', () => send('newTab', { private: true })), pick1('reborn', 'Вернуть закрытую вкладку', () => send('reborn'), 'Ctrl+Shift+T', !T.closed), sep(), item('folder', 'Собрать по сайтам', () => grpBySite()), item('moon', 'Освободить память', () => send('sleepAll')), item('gear', 'Настроить вкладки', () => goTo('tabs'))], 'rows');
});

// ---------- выбранное переезжает, а не перепрыгивает ----------
const PILL = '.seg button, .set nav [data-k]';
document.addEventListener('click', e => {
  const b = e.target.closest?.(PILL); if (!b || !moving() || game()) return; const nav = b.matches('[data-k]'), box = b.parentNode, was = [...box.children].find(q => q !== b && q.classList.contains('on')); if (!was) return; const a = was.getBoundingClientRect(), z = b.getBoundingClientRect(), name = b.textContent;
  requestAnimationFrame(() => {
    let now = b; if (!b.isConnected) now = [...document.querySelectorAll(PILL)].find(q => q.classList.contains('on') && q.textContent === name && Math.abs(q.getBoundingClientRect().top - z.top) < 60); if (!now?.classList.contains('on')) return;
    const r = now.getBoundingClientRect(), dy = nav ? a.top - r.top : a.top - z.top, dx = nav ? 0 : a.left - z.left; now.animate([{ transform: `translate(${dx}px,${dy}px) scale(${a.width / r.width},${a.height / r.height})` }, { transform: 'none' }], { duration: moveMs(320), easing: EASE, pseudoElement: '::before' });
  });
}, true);

// ---------- удалённое уезжает, соседи подтягиваются ----------
function leave(e, fn) {
  if (!e?.parentNode) return e ? undefined : fn(); if (e.leaving) return; e.leaving = true; if (S.anim === 'off') { setTimeout(() => { e.leaving = false; }, 900); return fn(); } e.inert = true;
  const box = e.parentNode, like = '.' + [...box.classList].join('.'), no = box.className ? [...document.querySelectorAll(like)].indexOf(box) : -1, all = [...box.children], k = all.indexOf(e), at = all.slice(k, k + 60).map(q => q.getBoundingClientRect());
  const a = e.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: moving() ? 'translateX(1.6rem) scale(.97)' : 'none' }], { duration: moveMs(150), easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
  a.onfinish = () => { // список перерисуется сразу или когда ответит браузер: ловим этот миг до показа на экране
    let t = 0; const seen = new MutationObserver(() => close()), close = () => {
      const b = box.isConnected ? box : no < 0 ? null : document.querySelectorAll(like)[no], now = b ? [...b.children] : []; if (now.includes(e) && t) return; seen.disconnect(); clearTimeout(t); if (!moving() || now.length !== all.length - 1) return;
      const d = now.slice(k, k + 59).map((q, i) => { const r = q.getBoundingClientRect(); return [q, at[i + 1].left - r.left, at[i + 1].top - r.top]; }); for (const [q, dx, dy] of d) if (dx || dy) q.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: moveMs(280), easing: EASE });
    };
    seen.observe($('stage'), { childList: true, subtree: true }); t = setTimeout(() => { seen.disconnect(); if (e.isConnected) { a.cancel(); e.leaving = e.inert = false; } }, 900); fn();
  };
}

// ---------- группа вкладок складывается в свой заголовок ----------
{ const was = drawTabs, folds = () => T.list.filter(t => t.group).map(t => t.group.id + (t.group.shut ? 1 : 0)).join(); let old = ''; drawTabs = () => { // eslint-disable-line no-func-assign
  const now = folds(), fold = old !== now && moving() && !drag; old = now; const seen = fold ? T.list.filter(t => t.group?.shut).map(t => els.get(t.id)).filter(e => e?.offsetWidth).map(e => [e, e.offsetLeft, e.offsetTop, e.offsetWidth]) : []; was();
  for (const [e, x, y, w] of seen) { if (!e.classList.contains('tuck')) continue; const g = e.cloneNode(true), head = grpEls.get(e.dataset.g); g.classList.remove('tuck', 'on'); g.classList.add('ghost'); g.inert = true; g.style.cssText += `;left:${x}px;top:${y}px;width:${w}px;z-index:-1`; tabsBox.append(g);
    const top = S.tabsPos === 'top'; g.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translate(${top && head ? head.offsetLeft - x : 0}px,${!top && head ? (head.offsetTop - y) * .6 : 0}px)` }], { duration: moveMs(220), easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }).onfinish = () => g.remove(); }
}; }

// ---------- страницы браузера ----------
function pageIn() { // без прозрачности: резкая смена света режет глаза
  const l = $('stage').querySelector(':scope > .page > .list, :scope > .page > .card.acc'); if (!l || !moving()) return;
  [...(l.matches('.card') ? [l] : l.children)].flatMap(q => q.matches('.bgrid,.ngrid,#hist,#dls') ? [...q.children].slice(0, 12) : q).slice(0, 16).forEach((q, i) => q.animate([{ transform: 'translateY(14px)' }, { transform: 'none' }], { duration: moveMs(360), delay: moveMs(i * 14), easing: EASE, fill: 'backwards' }));
}
{ let old = ''; const was = drawStage; drawStage = () => { was(); if (shown !== old) { old = shown; if (shown.startsWith('tensei:') && shown !== 'tensei:settings') pageIn(); } }; } // eslint-disable-line no-func-assign
const popStar = () => { if (moving()) $('star').firstChild?.animate([{ scale: .5, rotate: '-30deg' }, { scale: 1.35, rotate: '8deg', offset: .45 }, { scale: 1, rotate: '0deg' }], { duration: moveMs(420), easing: 'cubic-bezier(.3,1.4,.5,1)' }); };
