'use strict';
// Плавные перемены внутри разделов. Список перерисовался: те же строки доезжают до новых мест, новые проявляются.
// Правила те же, что в moves.js: только сдвиг, прозрачность и обрезка, и только то, что видно на экране.

// ---------- список до и после ----------
function spots(box, sel, key) {
  const m = new Map(), n = {}; let i = 0; if (box) for (const e of box.querySelectorAll(sel)) { if (++i > 240) break; const r = e.getBoundingClientRect(); if (!r.width) continue; const k = key(e); n[k] = (n[k] || 0) + 1; m.set(k + '#' + n[k], { e, x: r.left, y: r.top, w: r.width, h: r.height }); }
  return m;
}
const seenNow = b => b.y < innerHeight && b.y + b.h > 0, slideIn = (e, x, y, i, ms = 300) => e.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: moveMs(ms), delay: moveMs(i * 14), easing: EASE, fill: 'backwards' });
const popUp = (e, k = 1.18) => { if (e && moving()) e.animate([{ scale: 1 }, { scale: k, offset: .35 }, { scale: 1 }], { duration: moveMs(380), easing: 'cubic-bezier(.3,1.4,.5,1)' }); };
function flow(was, now, first) {
  if (!now.size) return; const seen = [...now.values()].filter(seenNow); let same = 0; for (const k of now.keys()) if (was.has(k)) same++;
  if (!same) { if (first || was.size) seen.slice(0, 10).forEach((b, i) => slideIn(b.e, 0, 12, i)); return; } // совсем другой список: просто поднимается
  const moved = new Map(), born = now.size > was.size; let nth = 0;
  for (const [k, b] of now) {
    const a = was.get(k); if (!a) { if (born && seenNow(b) && nth < 14 && !b.e.closest('.fine')) b.e.animate([{ opacity: 0, transform: 'translateY(-7px)' }, { opacity: 1, transform: 'none' }], { duration: moveMs(260), delay: moveMs(40 + nth++ * 16), easing: EASE, fill: 'backwards' }); continue; }
    let up = b.e.parentElement, d; while (up && !(d = moved.get(up)) && up !== document.body) up = up.parentElement; // карточка едет сама и везёт свои строки: их сдвиг считаем внутри неё
    const dx = a.x - b.x, dy = a.y - b.y; moved.set(b.e, [dx, dy]); const x = dx - (d?.[0] || 0), y = dy - (d?.[1] || 0);
    if (!seenNow(a) && !seenNow(b)) continue;
    if (Math.abs(x) > 1 || Math.abs(y) > 1) { const far = Math.min(1, innerHeight * .6 / Math.max(1, Math.abs(y))); b.e.animate([{ transform: `translate(${x}px,${y * far}px)` }, { transform: 'none' }], { duration: moveMs(300), easing: EASE }); }
    if (b.e.matches('.grp') && b.h - a.h > 3 && !game()) b.e.animate([{ clipPath: `inset(-2rem -2rem ${b.h - a.h}px -2rem)` }, { clipPath: 'inset(-2rem)' }], { duration: moveMs(300), easing: EASE });
  }
}
// Заменить содержимое списка. key говорит, та же это строка или новая
const rowKey = e => e.k || e.title || e.textContent.slice(0, 70);
function swap(box, kids, o = {}) {
  const go = moving() && box.isConnected && !document.hidden && !drag, sel = o.sel || ':scope > *', key = o.key || rowKey, was = go ? spots(box, sel, key) : null;
  box.replaceChildren(...kids); if (go) flow(was, spots(box, sel, key), o.first !== false);
}

// ---------- настройки ----------
const setKey = e => e.matches('.opt') ? 'o' + (e.firstChild?.firstChild?.textContent || '') : e.matches('.grp') ? 'g' + (e.querySelector('h3')?.textContent || '') : e.matches('h3') ? 'h' + e.textContent : e.matches('.extcard,.wcard') ? 'c' + (e.querySelector('b')?.textContent || e.querySelector('input')?.value || '') : e.tagName + (e.className || '');
const SETROWS = '.grp, .grp > :not(.fr,.glide), .wcards > *, .fine';
let sectWas = '';
{ const was = drawSettings; drawSettings = fresh => { // eslint-disable-line no-func-assign
  const body = document.querySelector('.page.set > .body'), go = fresh !== true && body && moving() && !document.hidden && sectWas === tab, a = go ? spots(body, SETROWS, setKey) : null; was(fresh); sectWas = tab;
  if (go) flow(a, spots(body, SETROWS, setKey), false);
}; }
// Открыли другой раздел: ниже по списку значит снизу, выше значит сверху
function sectIn(page, cards, first) {
  if (!moving()) return; const all = Object.values(NAVS).flatMap(n => n[1]), at = all.indexOf(tab), dir = first || at >= all.indexOf(sectWas) ? 1 : -1;
  if (first) page.firstChild.animate([{ transform: 'translateX(-18px)' }, { transform: 'none' }], { duration: moveMs(360), easing: EASE });
  const l = cards.flatMap(c => c.matches('.cols2') ? [...c.children].flatMap(x => [...x.children]) : c).slice(0, 8); (dir > 0 ? l : [...l]).forEach((k, i) => slideIn(k, 0, dir * 18, i, 340));
  const ic = page.hero?.children[1], tx = page.hero?.lastChild; ic?.firstChild?.animate([{ transform: 'scale(.55) rotate(-18deg)' }, { transform: 'none' }], { duration: moveMs(460), easing: 'cubic-bezier(.3,1.5,.5,1)' }); if (tx) slideIn(tx, 14, 0, 0, 340);
}

// ---------- страницы внутри окошек: вперёд справа, назад слева ----------
function turn(box, dir) { if (moving() && dir) [...box.children].slice(0, 14).forEach((e, i) => e.animate([{ opacity: 0, transform: `translateX(${dir * 24}px)` }, { opacity: 1, transform: 'none' }], { duration: moveMs(260), delay: moveMs(Math.min(i, 8) * 12), easing: EASE, fill: 'backwards' })); }
function grow(h0) { // окошко стало выше: раскрывается вниз
  if (!pop || !moving() || game()) return; const d = pop.offsetHeight - h0; if (d > 4) pop.animate([{ clipPath: `inset(0 0 ${d}px 0 round 14px)` }, { clipPath: 'inset(0 0 0 0 round 14px)' }], { duration: moveMs(260), easing: EASE });
}
function popTurn(draw, id, page, deep) { // deep: насколько страница глубже главной
  let old = '', el = null; return (...a) => {
    const b = $(id), calmly = !b || !moving() || !pop || el !== b || pop.getAnimations().length > 0; if (el !== b) old = ''; el = b;
    const h0 = calmly ? 0 : pop.offsetHeight, from = old, rows = calmly ? null : spots(b, ':scope > *, .who-list > *', rowKey); draw(...a); old = page(); if (calmly || !b.isConnected) return;
    if (from !== old) { turn(b, deep(old) >= deep(from) ? 1 : -1); grow(h0); } else flow(rows, spots(b, ':scope > *, .who-list > *', rowKey), false);
  };
}
whoFill = popTurn(whoFill, 'whoBox', () => whoPage, p => p === 'main' ? 0 : 1); // eslint-disable-line no-func-assign
vpnFill = Object.assign(popTurn((was => () => { // eslint-disable-line no-func-assign
  const b = $('vpnBox'), old = b?.querySelector('.vpn-go'), s0 = old?.dataset.vpn, p0 = old ? parseFloat(getComputedStyle(old).getPropertyValue('--vp')) || 0 : 0; was(); const now = b?.querySelector('.vpn-go'); if (!old || !now || now === old || !moving()) return;
  now.animate([{ '--vp': p0 }, { '--vp': parseFloat(now.style.getPropertyValue('--vp')) || 0 }], { duration: moveMs(520), easing: EASE }); if (s0 === now.dataset.vpn) return;
  popUp(now, now.dataset.vpn === 'on' ? 1.1 : 1.04); [now.nextSibling, now.nextSibling?.nextSibling].forEach((e, i) => e?.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: moveMs(280), delay: moveMs(i * 40), easing: EASE, fill: 'backwards' }));
})(vpnFill), 'vpnBox', () => vpnPage, p => p === 'main' ? 0 : 1), { last: '' });
// Вход по почте: шаг вперёд и шаг назад
{ const was = accDraw, order = ['form', 'code', 'folder', 'in']; let old = '', el = null; accDraw = () => { // eslint-disable-line no-func-assign
  const c = $('accCard'), from = old; was(); old = acc.step + (acc.step === 'form' ? accReg : ''); if (!c || el !== c) { el = c; return; } if (from === old) return;
  const a = order.indexOf(from.replace(/true|false/, '')), z = order.indexOf(acc.step), dir = a === z ? (accReg ? 1 : -1) : z > a ? 1 : -1; if (moving()) [...c.children].slice(1).forEach((e, i) => { if (!e.matches('.fr,.glide')) slideIn(e, dir * 26, 0, i, 340); });
}; }

// ---------- боковая линия, плитки, загрузки ----------
{ const was = drawSites, key = e => e.o?.u || 'plus'; drawSites = force => { // eslint-disable-line no-func-assign
  const box = sitesBox, home = box.parentNode, go = home && moving() && !document.hidden && booted, a = go ? spots(box, '.ib', key) : null, first = box.firstChild; was(force); if (go && box.firstChild !== first && box.parentNode === home) flow(a, spots(box, '.ib', key), false);
}; }
{ const was = fillTiles, key = e => e.m?.u || 'plus'; fillTiles = () => { // eslint-disable-line no-func-assign
  const box = $('tiles'), go = box && moving() && !document.hidden, a = go ? spots(box, '.tile', key) : null; was(); if (go && a.size) flow(a, spots(box, '.tile', key), false);
}; }
{ const was = drawDownloads, state = new Map(), key = e => e.k || e.textContent; drawDownloads = force => { // eslint-disable-line no-func-assign
  const box = $('dls'), go = box && moving() && !document.hidden, a = go ? spots(box, '.dcard, h2', key) : null; was(force); const now = $('dls'); if (go && now !== box) flow(a, spots(now, '.dcard, h2', key), false);
  for (const d of dls) { if (go && state.get(d.id) === 'InProgress' && d.state === 'Completed') popUp([...now.querySelectorAll('.dcard')].find(e => e.k === d.id)?.firstChild); state.set(d.id, d.state); }
}; }
// Началась загрузка: стрелка в панели подпрыгивает. Закончилась: кнопка отвечает
{ const was = dlRing; let n0 = 0; dlRing = () => { // eslint-disable-line no-func-assign
  was(); const n = dls.filter(d => d.state === 'InProgress').length, e = bDl.firstElementChild; if (e && moving() && focused && n !== n0) { if (n > n0) e.animate([{ transform: 'none' }, { transform: 'translateY(-5px)', offset: .3 }, { transform: 'translateY(3px)', offset: .65 }, { transform: 'none' }], { duration: moveMs(520), easing: 'ease-out' }); else popUp(e, 1.3); } n0 = n;
}; }
// Блокировку на этом сайте включили или выключили
{ const was = drawShield; let old = ''; drawShield = () => { was(); const now = host(cur()?.url || '') + '|', off = bShield.classList.contains('off'); if (old === now + !off) popUp(bShield.firstElementChild, 1.35); old = now + off; }; } // eslint-disable-line no-func-assign
// Боковое окно: сайты сверху меняются местами плавно
{ const was = dockHeadDraw, key = e => e.title; dockHeadDraw = () => { const go = moving() && !dockBox.hidden && !dockMove, a = go ? spots(dockHead, '.apps > button', key) : null; was(); if (go && a.size) flow(a, spots(dockHead, '.apps > button', key), false); }; } // eslint-disable-line no-func-assign
// Другая песня в Crowtone: обложка и название сменяются, а не прыгают
{ const was = crowDraw; let old = ''; crowDraw = () => { // eslint-disable-line no-func-assign
  was(); const now = crow.on ? crow.title + '|' + crow.artist : ''; if (now === old) return; const first = !old; old = now; if (!now || first || !moving() || !focused) return;
  for (const b of [crowBox, bCrow, popKey === 'crow' ? pop : null]) if (b && !b.hidden) { b.querySelectorAll('.ccov > *, .cbig > *, :scope > .nocov, :scope > img').forEach(e => e.animate([{ opacity: 0, transform: 'scale(1.14)' }, { opacity: 1, transform: 'none' }], { duration: moveMs(420), easing: EASE })); b.querySelectorAll('.ctxt > *, .cinfo > *').forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateX(12px)' }, { opacity: 1, transform: 'none' }], { duration: moveMs(320), delay: moveMs(i * 50), easing: EASE, fill: 'backwards' })); }
}; }
// Игровой уголок: другая полка выезжает со своей стороны
{ const was = fillCorner; let old = -1; fillCorner = () => { // eslint-disable-line no-func-assign
  was(); const l = [...$('corner')?.querySelectorAll('.seg button') || []], at = l.findIndex(e => e.classList.contains('on')), dir = at - old, go = old >= 0 && at >= 0 && dir; old = at; if (go && moving()) [...$('corner').querySelectorAll('.gcard')].slice(0, 6).forEach((e, i) => slideIn(e, Math.sign(dir) * 34, 0, i, 340));
}; }
// Кнопки панели, которые появляются по делу (пароль, расширение, видео), проявляются. При запуске всё стоит сразу
setTimeout(() => document.body.classList.add('up'), 4000);
