'use strict';
// Возможности 1.6: поиск по всему, два сайта рядом, боковое окно, видео поверх окон, игровой уголок, снимки и заметки, звуки, живые обои.

// ---------- поиск по всему ----------
const goTo = (k, name) => { tab = k; goTo.want = name; shown = ''; if (cur()?.url === 'tensei:settings') { shown = 'tensei:settings'; drawSettings(true); } else send('open', { page: 'settings' }); };
function goFlash() { // показываем найденную настройку
  const n = goTo.want; goTo.want = ''; if (!n) return;
  const e = [...document.querySelectorAll('.set .body .opt')].find(o => o.firstChild.firstChild?.textContent === n); if (!e) { if (!fineOpen.has(tab)) { fineOpen.add(tab); goTo.want = n; drawSettings(false); } return; }
  e.scrollIntoView({ block: 'center' }); e.animate([{ background: 'var(--fill2)' }, { background: 'transparent' }], { duration: 1600, easing: 'ease-in' });
}
const HINTS = { themes: 'тема цвет оформление', walls: 'фон картинка', forms: 'форма вкладок кнопок значков окон углы', line: 'рамка контур цвет линии', widget: 'часы календарь таймер заметка', import: 'chrome firefox закладки', pass: 'пароли логин ключ импорт csv chrome', lang: 'language мова язык english українська', keys: 'горячие клавиши сочетания', about: 'обновление версия по умолчанию автозапуск', sound: 'щелчки громкость', tools: 'мессенджеры telegram discord видео рядом' };
let setIdx = null;
function settingsList() {
  if (setIdx) return setIdx; setIdx = [];
  for (const [k, [ic, name, make]] of Object.entries(SECT)) {
    setIdx.push({ ic, t: name, s: 'раздел настроек', w: HINTS[k] || '', f: () => goTo(k) });
    if (['widget', 'import', 'line', 'keys', 'about', 'lang'].includes(k)) continue; // там рисунки, а не строки
    for (const e of make().filter(Boolean)) if (e.matches('.opt')) { const t = e.firstChild.firstChild?.textContent; if (t) setIdx.push({ ic, t, s: name, w: e.firstChild.lastChild?.textContent || '', f: () => goTo(k, t) }); }
  }
  return setIdx;
}
const DEEDS = [['plus', 'Новая вкладка', '', () => send('newTab')], ['mask', 'Приватная вкладка', '', () => send('newTab', { private: true })], ['split', 'Два сайта рядом', 'разделить пополам', () => splitPick()], ['pip', 'Видео поверх окон', 'картинка в картинке', () => send('pip')], ['shot', 'Снимок страницы', 'скриншот', () => send('shot')], ['note', 'Заметки', '', () => send('open', { page: 'notes' })], ['chat', 'Боковое окно', 'telegram discord', () => dockToggle()], ['moon', 'Освободить память', 'усыпить', () => send('sleepAll')], ['game', 'Сменить режим', 'game обычный', () => setMode(game() ? 'normal' : 'game')], ['hist', 'История', '', () => send('open', { page: 'history' })], ['down', 'Загрузки', '', () => send('open', { page: 'downloads' })], ['star', 'Закладки', '', () => send('open', { page: 'bookmarks' })], ['reborn', 'Вернуть закрытую вкладку', '', () => send('reborn')], ['words', 'Перевести страницу', 'translate переклад', () => trGo()], ['key', 'Пароли', 'логин ключ', () => passGo()]];
let palSeq = 0, palGot = null;
function palette_() {
  const input = h('input', { type: 'text', spellcheck: false, placeholder: 'Вкладки, закладки, история, настройки', 'aria-label': 'Поиск по всему' }), box = h('div', { class: 'plist', role: 'listbox' });
  const p = openPop('pal', { x: (innerWidth - 580) / 2, y: innerHeight * .12 }, Math.min(580, innerWidth - 24), [h('label', { class: 'finder' }, icon('search'), input, h('kbd', {}, 'Esc')), box], 'pal'); if (!p) return;
  let rows = [], pick = 0, hist = [];
  const mark1 = () => rows.forEach((r, i) => { r.e.classList.toggle('on', i === pick); if (i === pick) r.e.scrollIntoView({ block: 'nearest' }); });
  const run = r => { closePop(); r.f(); };
  const draw = () => {
    const q = input.value.trim().toLowerCase(), words = q.split(/\s+/), hit = s => words.every(w => s.toLowerCase().includes(w)); rows = []; const out = [];
    const group = (name, list) => { if (!list.length) return; out.push(h('h4', {}, name)); for (const o of list) { const r = { f: o.f }; r.e = h('button', { type: 'button', class: 'mi g', role: 'option', onclick: () => run(r), onpointermove: () => { const i = rows.indexOf(r); if (i !== pick) { pick = i; mark1(); } } }, o.fav || icon(o.ic), h('span', {}, o.t), h('small', {}, o.s || '')); rows.push(r); out.push(r.e); } };
    group('Открытые вкладки', T.list.filter(t => t.id !== T.active && (!q || hit(tabName(t) + ' ' + nameOf(t) + ' ' + t.url))).slice(0, q ? 5 : 6).map(t => ({ fav: tabIcon(t), t: tabName(t), s: host(t.url), f: () => send('activate', { id: t.id }) })));
    if (q) {
      const seen = new Set(T.list.map(t => t.url)), site = m => ({ fav: fav(m.u), t: m.t || m.u, s: host(m.u), f: () => send('newTab', { url: m.u }) });
      group('Настройки', settingsList().filter(o => hit(o.t + ' ' + o.w)).sort((a, b) => b.t.toLowerCase().includes(q) - a.t.toLowerCase().includes(q)).slice(0, 5));
      group('Закладки', marks.filter(m => !seen.has(m.u) && hit(m.t + ' ' + m.u)).slice(0, 4).map(m => (seen.add(m.u), site(m))));
      group('История', hist.filter(m => !seen.has(m.u)).slice(0, 6).map(site));
    }
    group('Действия', DEEDS.filter(d => !q || hit(d[1] + ' ' + d[2])).slice(0, q ? 4 : 8).map(([ic, t, , f]) => ({ ic, t, f })));
    if (q) group('В интернете', [{ ic: looksUrl(input.value.trim()) ? 'open' : 'search', t: input.value.trim(), s: looksUrl(input.value.trim()) ? 'перейти' : ENGINES[S.engine], f: () => send('newTab', { url: input.value.trim() }) }]);
    pick = 0; box.replaceChildren(...out); mark1(); box.scrollTop = 0;
  };
  palGot = m => { if (m.seq === palSeq && popKey === 'pal') { hist = m.list; const keep = pick; draw(); pick = Math.min(keep, rows.length - 1); mark1(); } };
  input.oninput = () => { hist = []; draw(); send('lookup', { q: input.value, seq: ++palSeq }); };
  input.onkeydown = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); pick = (pick + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length; mark1(); } else if (e.key === 'Enter' && rows[pick]) { e.preventDefault(); run(rows[pick]); } };
  draw(); input.focus();
}

// ---------- два сайта рядом ----------
const splitBar = h('div', { id: 'split', title: 'Потяни, чтобы изменить ширину. Двойной щелчок: поровну' }, h('i')); splitBar.hidden = true; document.body.append(splitBar);
const GAP = 10; let splitDrag = false, splitK = 0;
function splitPlace(k) { splitK = k; const r = $('stage').getBoundingClientRect(), e = S.edge, w = r.width - 2 * e; splitBar.style.left = r.left + e + (w - GAP) * k + 'px'; splitBar.style.top = r.top + e + 'px'; splitBar.style.height = r.height - 2 * e + 'px'; holeDraw(); }
function splitDraw() { const p = T.pair, on = !!p?.on; splitBar.hidden = !on; document.body.classList.toggle('pair', on); if (on && !splitDrag) splitPlace(p.k); }
splitBar.onpointerdown = d => {
  if (d.button) return; splitDrag = true; splitBar.setPointerCapture(d.pointerId); splitBar.classList.add('on'); let k = T.pair.k, wait = 0;
  splitBar.onpointermove = m => { const r = $('stage').getBoundingClientRect(); k = Math.max(.2, Math.min(.8, (m.clientX - r.left - S.edge - GAP / 2) / (r.width - 2 * S.edge - GAP))); if (!wait) wait = requestAnimationFrame(() => { wait = 0; splitPlace(k); send('split', { act: 'size', k }); }); };
  splitBar.onpointerup = splitBar.onpointercancel = () => { splitBar.onpointermove = splitBar.onpointerup = splitBar.onpointercancel = null; cancelAnimationFrame(wait); splitDrag = false; splitBar.classList.remove('on'); send('split', { act: 'size', k, done: true }); };
};
splitBar.ondblclick = () => send('split', { act: 'size', k: .5, done: true });
splitBar.oncontextmenu = m => openPop('splitMenu', { x: m.clientX, y: m.clientY }, 230, [item('copy', 'Поменять местами', () => send('split', { act: 'swap' })), item('split', 'Поровну', () => send('split', { act: 'size', k: .5, done: true })), sep(), item('x', 'Оставить один сайт', () => send('split', { act: 'end' }))]);
function splitPick() {
  if (T.pair?.on) return send('split', { act: 'end' });
  if (internal(cur())) return toast('Сначала открой первый сайт');
  const input = h('input', { type: 'text', spellcheck: false, placeholder: 'Адрес или запрос', 'aria-label': 'Что открыть рядом', onkeydown: e => { if (e.key === 'Enter' && input.value.trim()) { closePop(); send('split', { act: 'url', url: input.value.trim() }); } } }), seen = new Set([cur().url]);
  const tabs1 = T.list.filter(t => t.id !== T.active && !internal(t)).slice(0, 7).map(t => { seen.add(t.url); return h('button', { type: 'button', class: 'mi g', onclick: () => { closePop(); send('split', { act: 'tab', id: t.id }); } }, tabIcon(t), h('span', {}, tabName(t)), h('small', {}, 'вкладка')); });
  const sites = [...S.sites, ...marks, ...top8].filter(m => !seen.has(m.u) && seen.add(m.u)).slice(0, 9 - Math.min(tabs1.length, 4)).map(m => h('button', { type: 'button', class: 'mi g', onclick: () => { closePop(); send('split', { act: 'url', url: m.u }); } }, fav(m.u), h('span', {}, m.t || host(m.u)), h('small', {}, host(m.u))));
  if (openPop('splitPick', { x: (innerWidth - 420) / 2, y: innerHeight * .16 }, 420, [h('div', { class: 'qh' }, h('b', {}, 'Открыть рядом')), h('label', { class: 'finder' }, icon('search'), input), h('div', { class: 'plist short' }, tabs1, sites)], 'pal')) input.focus();
}

// ---------- боковое окно ----------
const APPS = [['https://web.telegram.org/a/', 'Telegram'], ['https://discord.com/app', 'Discord'], ['https://music.yandex.ru/', 'Яндекс Музыка'], ['https://open.spotify.com/', 'Spotify'], ['https://web.whatsapp.com/', 'WhatsApp'], ['https://vk.com/im', 'ВКонтакте'], ['https://music.youtube.com/', 'YouTube Music'], ['https://chatgpt.com/', 'ChatGPT']];
const dockBox = h('aside', { id: 'dock', 'aria-label': 'Боковое окно' }), dockHead = h('header'), dockBody = h('div', { class: 'dbody' }), dockEdge = h('i', { class: 'dedge', title: 'Потяни, чтобы изменить ширину' }); dockBox.append(dockEdge, dockHead, dockBody); dockBox.hidden = true; document.body.append(dockBox);
let dockName = '', dockUrl = '', dockMove = false, dockLive = [];
const appIcon = a => { const f = h('span', { class: 'fav' }), k = host(a.u), l = () => h('b', {}, a.t[0]); f.append(favs.has(k) ? h('img', { src: favSrc(k), alt: '', draggable: false, onerror: e => e.target.replaceWith(l()) }) : l()); return f; };
function dockHeadDraw() {
  const add = ib('plus', 'Добавить сайт', () => dockAdd(add), { 'data-pop': 1 });
  dockHead.replaceChildren(h('div', { class: 'apps gb' }, S.dockApps.map(a => h('button', { type: 'button', class: 'ib g' + (a.u === dockUrl ? ' on' : '') + (dockLive.includes(a.u) ? ' live' : ''), title: a.t, 'aria-label': a.t, onclick: () => dockOpen(a.u), oncontextmenu: m => openPop('app' + a.u, { x: m.clientX, y: m.clientY }, 220, [item('x', 'Убрать «' + a.t + '»', () => { set('dockApps', S.dockApps.filter(x => x !== a), true); send('dockDrop', { url: a.u }); if (a.u === dockUrl) dockHide(); else dockHeadDraw(); })]) }, appIcon(a))), add),
    h('div', { class: 'group gb' }, ib('reload', 'Обновить', () => send('dockAct', { act: 'reload' })), ib('open', 'Открыть во вкладке', () => { send('dockAct', { act: 'tab' }); dockHide(); }), ib('pin', S.dockPin ? 'Поверх страницы' : 'Закрепить рядом со страницей', () => { set('dockPin', !S.dockPin, true); dockPlace(); dockHeadDraw(); }, { class: 'ib g' + (S.dockPin ? ' on' : '') }), ib('x', 'Закрыть (Ctrl+Shift+M)', () => dockHide())));
}
// Свои страницы браузера боковое окно не закрывает, а сдвигает: иначе от них остаётся один заголовок
function dockPin() { const was = document.body.classList.contains('dockpin'), on = !dockBox.hidden && !!dockUrl && (S.dockPin || internal(cur())); if (was === on) return; document.body.classList.toggle('dockpin', on); requestAnimationFrame(() => { sendLayout(); fitWid(); }); }
function dockPlace() {
  const open = !dockBox.hidden && dockUrl, w = Math.min(S.dockW, innerWidth * .6); document.body.style.setProperty('--dockw', w + 'px'); dockPin();
  if (open) { dockBox.style.width = w + 'px'; sendLayout(); if (T.pair?.on) splitDraw(); }
}
const dockSide = () => S.tabsPos === 'right' ? -1 : 1;
function dockRun(show, done) {
  if (S.anim === 'off') { dockMove = false; done?.(); return sendLayout(); }
  dockMove = true; const a = { transform: `translateX(${dockSide() * 105}%)` }, z = { transform: 'none' }, go = dockBox.animate(show ? [a, z] : [z, a], { duration: 260 / (S.speed / 100), easing: 'cubic-bezier(.3,.8,.25,1)' }), step = () => { if (!dockMove) return; sendLayout(); requestAnimationFrame(step); }; step();
  go.onfinish = () => { dockMove = false; done?.(); sendLayout(); };
}
function dockOpen(u, name = '') { const was = !dockBox.hidden; dockUrl = u; dockName = name; if (!name) { S.dockLast = u; set('dockLast', u, true); } dockBox.hidden = false; dockHeadDraw(); dockWait(); dockPlace(); send('dock', { url: u }); bDock.classList.add('lit'); if (!was) dockRun(true); else sendLayout(); }
function dockHide() { if (dockBox.hidden) return; send('dock'); bDock.classList.remove('lit'); document.body.classList.remove('dockpin'); dockRun(false, () => { dockBox.hidden = true; dockUrl = ''; if (T.pair?.on) splitDraw(); }); }
const dockWait = () => dockBody.replaceChildren(h('div', { class: 'wait' }, h('i'), dockName || S.dockApps.find(a => a.u === dockUrl)?.t || host(dockUrl)));
function dockToggle() { if (!dockBox.hidden) return dockHide(); const a = S.dockApps.find(a => a.u === S.dockLast) || S.dockApps[0]; if (a) dockOpen(a.u); else dockAdd(bDock); }
function dockAdd(at) {
  const r = at.getBoundingClientRect(), have = new Set(S.dockApps.map(a => a.u)), u = h('input', { class: 'field', type: 'text', spellcheck: false, placeholder: 'Адрес, например vk.com', 'aria-label': 'Адрес' }), err = h('p', { class: 'sub err', role: 'alert' });
  const put1 = (url, t) => { closePop(); if (!have.has(url)) set('dockApps', [...S.dockApps, { u: url, t }], true); dockOpen(url); }, ok = () => { const x = fixUrl(u.value); x ? put1(x, host(x)) : err.textContent = 'С адресом что-то не так. Нужен такой: сайт.ru'; }; u.onkeydown = e => { if (e.key === 'Enter') ok(); };
  if (openPop('dockAdd', { x: r.left - 120, y: r.bottom + 6 }, 280, [h('div', { class: 'qh' }, h('b', {}, 'Добавить сбоку')), ...APPS.filter(a => !have.has(a[0])).slice(0, 6).map(([x, t]) => h('button', { type: 'button', class: 'mi g', onclick: () => put1(x, t) }, appIcon({ u: x, t }), h('span', {}, t))), h('div', { class: 'sform' }, u, err, btn('Добавить', ok))], 'site-pop')) u.focus();
}
dockEdge.onpointerdown = d => {
  dockEdge.setPointerCapture(d.pointerId); const x0 = d.clientX, w0 = dockBox.offsetWidth; let wait = 0;
  dockEdge.onpointermove = m => { S.dockW = Math.round(Math.max(320, Math.min(innerWidth * .6, w0 - (m.clientX - x0) * dockSide()))); if (!wait) wait = requestAnimationFrame(() => { wait = 0; dockPlace(); }); };
  dockEdge.onpointerup = dockEdge.onpointercancel = () => { dockEdge.onpointermove = dockEdge.onpointerup = dockEdge.onpointercancel = null; set('dockW', S.dockW, true); dockPlace(); };
};
// Для окна программы: где лежит боковое окно и где в нём место под сайт
function dockRect() {
  if (dockBox.hidden || !dockUrl) return null; const r = dockBox.getBoundingClientRect(), b = dockBody.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height, ix: b.left, iy: b.top, iw: b.width, ih: b.height, on: !dockMove };
}
const bDock = ib('chat', 'Боковое окно: мессенджеры и музыка (Ctrl+Shift+M)', () => dockToggle()), bPip = ib('pip', 'Видео поверх окон', () => send('pip')); bPip.hidden = true;
bDl.before(bPip, bDock);

// ---------- игровой уголок ----------
let news = null, newsFail = false;
const NEWS = { free: 'Бесплатно', sale: 'Скидки', new: 'Новинки' };
function cornerBox() { return h('section', { id: 'corner', 'aria-label': 'Игровой уголок' }); }
function fillCorner() {
  const b = $('corner'); if (!b) return; const list = news || [], tabs1 = Object.keys(NEWS).filter(k => list.some(o => o.k === k)); b.hidden = !tabs1.length && !newsFail; if (b.hidden) { fitWid(); return; }
  if (!tabs1.length) { b.replaceChildren(h('p', { class: 'sub' }, 'Игровой уголок: магазины не отвечают. '), btn('Повторить', e => { const b1 = e.currentTarget; b1.disabled = true; b1.textContent = 'Проверяю…'; send('news', { force: true }); })); fitWid(); return; }
  const on = tabs1.includes(S.cornerTab) ? S.cornerTab : tabs1[0], price = o => o.p ? new Intl.NumberFormat(LANG, { style: 'currency', currency: /^[A-Z]{3}$/.test(o.c) ? o.c : 'USD', maximumFractionDigits: o.p % 1 ? 2 : 0 }).format(o.p) : o.k === 'free' ? 'Забрать' : 'Бесплатно';
  const row = h('div', { class: 'games' }, list.filter(o => o.k === on).map(o => h('button', { type: 'button', class: 'gcard g', title: o.t + '\n' + o.s, onclick: () => send('newTab', { url: o.u }) }, h('i', {}, o.off ? h('em', {}, '−' + o.off + '%') : null), h('b', {}, o.t), h('span', {}, price(o), h('small', {}, o.s)))));
  [...row.children].forEach((e, i) => { const o = list.filter(x => x.k === on)[i]; if (o.img) e.firstChild.style.backgroundImage = `url("https://wall.tenseim.invalid/news/${encodeURIComponent(o.img)}")`; });
  row.addEventListener('wheel', e => { if (e.deltaY) { row.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  b.replaceChildren(h('div', { class: 'chead' }, h('div', { class: 'seg gb' }, tabs1.map(k => h('button', { type: 'button', class: 'g' + (k === on ? ' on' : ''), 'aria-pressed': String(k === on), onclick: () => { set('cornerTab', k, true); fillCorner(); } }, NEWS[k]))), h('small', {}, on === 'free' ? 'Epic Games, GamerPower.com' : 'Steam')), row); fitWid();
}

// ---------- снимок и подпись ----------
let shotBox = null;
function shotEnd(quiet) { if (!shotBox) return; removeEventListener('keydown', shotBox.key, true); shotBox.remove(); shotBox = null; sendLayout(); if (!quiet) send('note', { act: 'shotDone' }); }
async function shotStart(m) {
  shotEnd(true); closePop(); const img = new Image(); img.crossOrigin = 'anonymous'; img.src = 'https://wall.tenseim.invalid/' + m.name; try { await img.decode(); } catch { toast('Снимок не получился'); return send('note', { act: 'shotDone' }); }
  const cv = h('canvas'), g = cv.getContext('2d'), area = h('div', { class: 'sarea' }, cv), bar = h('div', { class: 'sbar gb' }), box = shotBox = h('div', { id: 'shot' }, area, bar);
  let crop = null, sel = null, marks1 = [], tool = 'arrow', color = '#ff3b52', k = 1; const COLORS = ['#ff3b52', '#ffd23e', '#35d07f', '#3aa0ff', '#ffffff', '#101014'];
  const draw = (sketch) => {
    const c = crop || { x: 0, y: 0, w: img.width, h: img.height }; if (cv.width !== c.w || cv.height !== c.h) { cv.width = c.w; cv.height = c.h; }
    k = Math.min(1, (area.clientWidth - 24) / c.w, (area.clientHeight - 24) / c.h); cv.style.width = c.w * k + 'px'; g.drawImage(img, c.x, c.y, c.w, c.h, 0, 0, c.w, c.h);
    if (!crop) { g.fillStyle = 'rgba(8,10,16,.5)'; g.fillRect(0, 0, c.w, c.h); if (sel) { g.drawImage(img, sel.x, sel.y, sel.w, sel.h, sel.x, sel.y, sel.w, sel.h); g.strokeStyle = '#fff'; g.lineWidth = 2 / k; g.strokeRect(sel.x, sel.y, sel.w, sel.h); } }
    for (const o of sketch ? [...marks1, sketch] : marks1) {
      g.strokeStyle = g.fillStyle = o.c; g.lineWidth = o.lw; g.lineCap = g.lineJoin = 'round'; const [a, z] = [o.p[0], o.p[o.p.length - 1]]; g.beginPath();
      if (o.k === 'pen') { g.moveTo(...a); for (const q of o.p) g.lineTo(...q); g.stroke(); }
      else if (o.k === 'box') g.strokeRect(Math.min(a[0], z[0]), Math.min(a[1], z[1]), Math.abs(z[0] - a[0]), Math.abs(z[1] - a[1]));
      else if (o.k === 'arrow') { const d = Math.atan2(z[1] - a[1], z[0] - a[0]), l = o.lw * 4.5; g.moveTo(...a); g.lineTo(...z); g.moveTo(z[0] - l * Math.cos(d - .5), z[1] - l * Math.sin(d - .5)); g.lineTo(...z); g.lineTo(z[0] - l * Math.cos(d + .5), z[1] - l * Math.sin(d + .5)); g.stroke(); }
      else { g.font = `600 ${o.lw * 6}px "Segoe UI", sans-serif`; g.textBaseline = 'top'; g.lineWidth = o.lw * 1.2; g.strokeStyle = o.c === '#101014' ? '#fff' : '#101014'; g.strokeText(o.s, ...a); g.fillText(o.s, ...a); }
    }
  };
  const text = h('input', { class: 'field', type: 'text', maxLength: 300, placeholder: 'Подпись к снимку', 'aria-label': 'Подпись' }), data = () => cv.toDataURL('image/png');
  const tools = () => {
    if (!crop) { bar.replaceChildren(h('b', {}, 'Выдели нужную часть'), btn('Взять всё', () => { crop = { x: 0, y: 0, w: img.width, h: img.height }; tools(); }), btn('Отмена', () => shotEnd())); draw(); return; }
    const t = (id, ic, n) => ib(ic, n, () => { tool = id; tools(); }, { class: 'ib g' + (tool === id ? ' on' : '') });
    const keep = text.value; bar.replaceChildren(h('div', { class: 'group' }, t('arrow', 'arrow', 'Стрелка'), t('box', 'max', 'Рамка'), t('pen', 'pen', 'Кисть'), t('text', 'type', 'Текст'), ib('undo', 'Отменить штрих (Ctrl+Z)', () => { marks1.pop(); draw(); })), h('div', { class: 'dots' }, COLORS.map(c => { const e = h('button', { type: 'button', class: c === color ? 'on' : '', title: 'Цвет', 'aria-label': 'Цвет ' + c, onclick: () => { color = c; tools(); } }); e.style.background = c; return e; })), text,
      btn('Копировать', () => send('note', { act: 'copyData', data: data() })), btn('Сохранить', () => { send('note', { act: 'add', data: data(), text: text.value.trim(), url: m.url, title: m.title }); shotEnd(true); }), ib('x', 'Закрыть', () => quit())); text.value = keep; draw();
  };
  const at = e => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(cv.width, (e.clientX - r.left) / r.width * cv.width)), Math.max(0, Math.min(cv.height, (e.clientY - r.top) / r.height * cv.height))]; };
  const typeAt = (e, p, lw) => { const i = h('input', { class: 'stext', type: 'text', maxLength: 80, 'aria-label': 'Текст на снимке' }), end = ok => { if (!i.isConnected) return; if (ok && i.value.trim()) marks1.push({ k: 'text', c: color, lw, p: [p], s: i.value.trim() }); i.remove(); draw(); }; i.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;color:${color};font-size:${lw * 6 * k}px`; i.onkeydown = q => { q.stopPropagation(); if (q.key === 'Enter') end(true); if (q.key === 'Escape') end(false); }; i.onblur = () => end(true); box.append(i); setTimeout(() => i.focus()); };
  cv.onpointerdown = e => {
    if (e.button) return; const a = at(e), lw = Math.max(3, 4 / k); if (crop && tool === 'text') return typeAt(e, a, lw); cv.setPointerCapture(e.pointerId); const o = { k: tool, c: color, lw, p: [a, a] }; let wait = 0;
    cv.onpointermove = q => { const z = at(q); if (!crop) sel = { x: Math.round(Math.min(a[0], z[0])), y: Math.round(Math.min(a[1], z[1])), w: Math.round(Math.abs(z[0] - a[0])), h: Math.round(Math.abs(z[1] - a[1])) }; else if (tool === 'pen') o.p.push(z); else o.p[1] = z; if (!wait) wait = requestAnimationFrame(() => { wait = 0; draw(crop ? o : null); }); };
    cv.onpointerup = cv.onpointercancel = () => { cv.onpointermove = cv.onpointerup = null; cancelAnimationFrame(wait); if (!crop) { if (sel && sel.w > 12 && sel.h > 12) { crop = sel; tools(); } else { sel = null; draw(); } return; } if (Math.hypot(o.p[0][0] - o.p[o.p.length - 1][0], o.p[0][1] - o.p[o.p.length - 1][1]) > 3 || o.p.length > 4) marks1.push(o); draw(); };
  };
  let sure = 0; const quit = () => { if (!marks1.length && !text.value.trim() || Date.now() - sure < 4000) return shotEnd(); sure = Date.now(); toast('На снимке есть правки. Нажми ещё раз, если сохранять не нужно'); }; // нарисованное не пропадает от случайного Esc
  box.key = e => { if (e.key === 'Escape') { e.stopPropagation(); quit(); } else if (e.ctrlKey && e.code === 'KeyZ' && e.target !== text) { marks1.pop(); draw(); } };
  addEventListener('keydown', box.key, true); document.body.append(box); box.draw = () => draw(); shotFit(); sendLayout(); tools();
}
function shotFit() { if (!shotBox) return; const r = $('stage').getBoundingClientRect(); shotBox.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; shotBox.draw?.(); }

// ---------- страница заметок ----------
let notes = [], nq = '';
function notesPage() {
  const fill = () => {
    const l = notes.filter(n => (n.x + ' ' + n.t + ' ' + n.u).toLowerCase().includes(nq.toLowerCase()));
    swap(grid, l.map(n => { let t; const area = h('textarea', { rows: n.img ? 2 : 5, maxLength: 4000, placeholder: n.img ? 'Подпись' : 'Текст заметки', 'aria-label': 'Текст', oninput: () => { n.x = area.value; clearTimeout(t); t = setTimeout(() => send('note', { act: 'text', note: n.id, text: area.value }), 350); } }); area.value = n.x; const a = act => () => send('note', { act, note: n.id });
      return Object.assign(h('article', { class: 'ncard' }, n.img ? h('img', { src: 'https://wall.tenseim.invalid/notes/' + encodeURIComponent(n.img), alt: n.x || 'Снимок', loading: 'lazy', decoding: 'async', draggable: false }) : null, area, h('footer', {}, h('div', { class: 'main' }, n.u ? h('button', { type: 'button', class: 'nlink', title: n.u, onclick: () => send('newTab', { url: n.u }) }, host(n.u)) : null, h('small', {}, fmt(new Date(n.d), withYear(new Date(n.d), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })))), h('div', { class: 'group' }, ib('copy', 'Скопировать', a('copy')), n.img ? ib('folder', 'Сохранить в «Изображения»', a('file')) : null, twiceIcon('trash', 'Удалить', b => leave(b.closest('.ncard'), a('del')))))), { k: n.id }); }));
    if (!l.length) grid.replaceChildren(blank('note', notes.length ? 'Ничего не нашлось' : 'Заметок пока нет', notes.length ? 'Попробуй написать по-другому.' : 'На любом сайте нажми Ctrl+Shift+S, выдели кусок страницы и подпиши его.'));
    put($('psub') || {}, notes.length ? plural(notes.length, 'заметка', 'заметки', 'заметок') : '');
  }, grid = h('div', { class: 'ngrid' }); notesPage.fill = fill; nq = '';
  $('stage').replaceChildren(h('div', { class: 'page sheet' }, h('div', { class: 'list wide' }, head('Заметки', '', btn('Новая заметка', () => send('note', { act: 'add' }))), finder('Найти в заметках', q => { nq = q; fill(); }), grid))); fill();
}
function twiceIcon(ic, name, fn) { let armed = 0; const b = ib(ic, name, () => { if (armed) { clearTimeout(armed); fn(b); } else { b.classList.add('on'); b.title = 'Нажми ещё раз, чтобы удалить'; armed = setTimeout(() => { armed = 0; b.classList.remove('on'); b.title = name; }, 2500); } }); return b; }

// ---------- звуки: рисуются на лету, файлов нет ----------
// форма волны, основной тон, шаг второго тона, длительность, приглушение
const VOICES = { forest: ['sine', 392, 1.5, .16, 1800], lake: ['sine', 523, 1.335, .22, 2400], sunset: ['triangle', 330, 1.5, .2, 1500], fuji: ['sine', 659, 1.2, .26, 3200], moon: ['sine', 294, 1.5, .28, 1200], autumn: ['triangle', 349, 1.25, .13, 1400], winter: ['sine', 880, 1.5, .24, 4200], dunes: ['triangle', 262, 1.335, .18, 1300], bamboo: ['triangle', 587, 1.125, .09, 2600], lighthouse: ['sine', 440, 1.5, .3, 1700],
  ghoul: ['triangle', 208, 1.2, .3, 1100], unravel: ['triangle', 196, 1.2, .32, 1000], gojo: ['sine', 622, 1.5, .26, 3000], sukuna: ['triangle', 156, 1.06, .3, 900], skylove: ['sine', 740, 1.25, .28, 3600], himeno: ['triangle', 370, 1.2, .22, 1700], denji: ['triangle', 185, 1.335, .16, 1100], kira: ['sine', 277, 1.2, .3, 1300], dabi: ['triangle', 466, 1.2, .2, 2200], arima: ['sine', 831, 1.2, .24, 3400], clover: ['triangle', 220, 1.5, .24, 1200], genos: ['triangle', 523, 1.5, .1, 2600], sekiro: ['triangle', 262, 1.125, .26, 1300], kaiju: ['sine', 175, 1.5, .24, 1400], rasengan: ['triangle', 415, 1.5, .14, 2100], mage: ['sine', 587, 1.5, .24, 3000], blades: ['triangle', 494, 1.5, .18, 2800], aegis: ['triangle', 294, 1.335, .22, 1500], slime: ['sine', 370, 1.68, .12, 2200], frost: ['sine', 698, 1.2, .34, 3600], titan: ['triangle', 165, 1.5, .26, 900], demon: ['triangle', 554, 1.335, .16, 2600], curse: ['sine', 233, 1.06, .3, 1500], solo: ['triangle', 247, 1.5, .22, 1300], elf: ['sine', 784, 1.25, .3, 3800], ninja: ['triangle', 392, 1.125, .11, 2000],
  neon: ['square', 440, 1.5, .07, 1900], inferno: ['sawtooth', 147, 1.5, .1, 900], synth: ['sawtooth', 330, 2, .12, 1500], toxic: ['square', 220, 1.2, .1, 1000], storm: ['sawtooth', 196, 1.335, .09, 1200], orbit: ['sine', 494, 2, .2, 2200], custom: ['sine', 440, 1.5, .16, 2000] };
let audio = null, audioT = 0, lastSnd = 0;
function snd(kind) {
  if (!S.snd || !booted || splashOn) return; const now = performance.now(); if (now - lastSnd < 45) return; lastSnd = now;
  audio ||= new AudioContext({ latencyHint: 'interactive' }); if (audio.state === 'suspended') audio.resume(); clearTimeout(audioT); audioT = setTimeout(() => audio.suspend(), 1500);
  const [wave, f, step, len, cut1] = VOICES[themeId()] || VOICES.custom, loud = S.sndVol / 100 * ({ square: .1, sawtooth: .13 }[wave] || .3), t0 = audio.currentTime + .005;
  const tone = (hz, at, d, v) => { const o = audio.createOscillator(), a = audio.createGain(), q = audio.createBiquadFilter(); o.type = wave; o.frequency.value = hz; q.type = 'lowpass'; q.frequency.value = cut1; a.gain.setValueAtTime(0, t0 + at); a.gain.linearRampToValueAtTime(loud * v, t0 + at + .006); a.gain.exponentialRampToValueAtTime(.0001, t0 + at + d); o.connect(q).connect(a).connect(audio.destination); o.start(t0 + at); o.stop(t0 + at + d + .02); };
  if (kind === 'tap') tone(f * 2, 0, len * .35, .45); else if (kind === 'open') { tone(f, 0, len, .7); tone(f * step, .055, len * 1.3, .7); } else if (kind === 'close') { tone(f * step, 0, len, .6); tone(f, .055, len * 1.2, .6); } else if (kind === 'on') { tone(f * step, 0, len * .8, .7); } else if (kind === 'off') tone(f * .75, 0, len * .8, .7); else { tone(f, 0, len * 1.4, .5); tone(f * step, .08, len * 1.4, .5); tone(f * 2, .16, len * 1.8, .4); }
}
addEventListener('click', e => { const b = e.target.closest?.('button,.tab,.hrow,.bcard'); if (!b || b.disabled) return; if (b.matches('.sw')) setTimeout(() => snd(b.getAttribute('aria-checked') === 'true' ? 'on' : 'off')); else snd('tap'); }, true);

// ---------- живые обои: рисует отдельный поток, интерфейс не ждёт ----------
const SCENES = {
  forest: { p: 'fly', n: 26 }, lake: { p: 'fly', n: 12, w: [.27, .8, .69, .97] }, sunset: { p: 'fly', n: 10, w: [0, 1, .68, .81] }, fuji: { p: 'petal', n: 26, w: [.3, 1, .76, .98] }, moon: { p: 'star', n: 40, sky: .45 }, autumn: { p: 'leaf', n: 20 }, winter: { p: 'snow', n: 60 }, dunes: { p: 'dust', n: 34 }, bamboo: { p: 'leaf', n: 14 }, lighthouse: { p: 'star', n: 34, sky: .5, w: [0, .68, .7, .82], sway: .835, beam: [.8185, .407] },
  ghoul: { p: 'leaf', n: 18 }, mage: { p: 'dust', n: 26 }, blades: { p: 'ember', n: 24 }, aegis: { p: 'fly', n: 26 }, slime: { p: 'dust', n: 16, w: [.29, .93, .715, .885] }, frost: { p: 'snow', n: 50 }, titan: { p: 'ember', n: 34 }, demon: { p: 'petal', n: 22 }, curse: { p: 'snow', n: 30 }, solo: { p: 'ember', n: 34 }, elf: { p: 'petal', n: 14 }, ninja: { p: 'leaf', n: 18 },
  city: { p: 'ember', n: 16, w: [0, 1, .86, .97] }, volcano: { p: 'ember', n: 46, from: [.5, .4] }, synth: { p: 'star', n: 30, sky: .4, grid: .655 }, toxic: { p: 'fly', n: 40 }, storm: { p: 'rain', n: 90, bolt: 1 }, orbit: { p: 'star', n: 60, sky: .7 }, own: { p: 'dust', n: 24 }
};
let liveW = null, liveCv = null, liveKey = '', liveV = null;
let farOff = false, liveAt = 0; // farOff: окно давно не активно, liveAt: где остановилось выгруженное видео
let liveS = null, liveSlow = false; // liveS: дорисовка кадров, liveSlow: видеокарта не успевает, до перезапуска играет обычное видео
function liveStop() { if (liveS) { liveS.off(); liveS = null; } if (liveV) { liveV.onerror = liveV.onplaying = null; liveV.pause(); liveV.removeAttribute('src'); liveV.load(); liveV = null; } if (liveW) { liveW.terminate(); liveW = null; } liveCv?.remove(); liveCv = null; liveKey = ''; liveAt = 0; }
// Окно давно не активно: видео выгружаем, на его месте остаётся последний кадр. При возврате ролик продолжится с того же места.
function liveRest() {
  const v = liveV, box = liveCv; if (!v?.videoWidth || v.readyState < 2) return; const q = Math.min(1, 1600 / v.videoWidth), c = h('canvas', { class: 'still', width: Math.round(v.videoWidth * q), height: Math.round(v.videoHeight * q) });
  try { c.getContext('2d').drawImage(liveS?.last?.() || v, 0, 0, c.width, c.height); } catch { return; }
  liveS?.off(); liveS = null; liveV = null; liveAt = v.currentTime || .001; v.onerror = v.onplaying = null; v.pause(); box.replaceChildren(c); v.removeAttribute('src'); v.load();
}
function liveGo(id, W, H) {
  const box = liveCv, from = liveAt, old = box.querySelector('.still'), v = liveV = h('video', { muted: true, loop: true, playsInline: true, crossOrigin: 'anonymous', disablePictureInPicture: true, disableRemotePlayback: true }); v.muted = true; v.volume = 0; /* звук включает только liveSound */ liveAt = 0;
  v.onplaying = () => { box.classList.add('on'); if (old) v.requestVideoFrameCallback(() => old.remove()); }; v.onerror = () => { console.error('Видео темы не играет: ' + v.error?.message); box.remove(); };
  if (from) v.onloadedmetadata = () => { v.currentTime = from; }; v.src = picUrl(id).replace(/\.jpg$/, '.mp4'); box.prepend(v); if (S.liveSmooth && !liveSlow) smoothOn(v, box, Math.max(W / 1920, H / 1080) * devicePixelRatio); return livePlay();
}
function fx() {
  const home = cur()?.url === '', on = S.fx && S.anim !== 'off' && home && !splashOn, hero = game() ? document.querySelector('.hero') : $('fx');
  if (!on || !hero) { liveStop(); return; }
  const id = picId(), W = hero.clientWidth || innerWidth, H = hero.clientHeight || innerHeight, key = [id, W, H, game(), palette().c[0], LIVE[id] && S.liveSmooth, animePics.get(id)].join(); // файл скачался: картинку сменяет видео
  if (key !== liveKey || !liveCv?.isConnected) {
    liveStop(); liveKey = key;
    if (LIVE[id] && animePics.has(id)) {
      liveCv = h('div', { class: 'vlive' }); hero.prepend(liveCv); return liveGo(id, W, H);
    }
    const q = Math.min(1, 1600 / W); liveCv = h('canvas', { class: 'live', width: Math.round(W * q), height: Math.round(H * q) }); hero.prepend(liveCv); liveW = new Worker('livew.js' + location.search); liveW.onerror = e => { console.error(e.message); liveStop(); };
    const off = liveCv.transferControlToOffscreen(); liveW.postMessage({ canvas: off, scene: animePics.has(id) ? { ...SCENES[id], w: null } : SCENES[id] || SCENES.own, wall: new URL(picUrl(id), location.href).href, c: palette().c, speed: S.speed / 100 }, [off]);
  }
  if (liveAt && !liveV) { if (!farOff) liveGo(id, W, H); return; }
  if (liveV) return livePlay(); liveW?.postMessage({ run: focused && !document.hidden });
}
function livePlay() { const on = focused && !document.hidden, v = liveV; liveSound(); if (on) v.play().catch(e => { if (e.name === 'NotAllowedError' && v === liveV) { v.muted = true; v.play().catch(() => { }); } }); else v.pause(); liveS?.run(on); }
// Звук ролика: по выбору пользователя, после первого нажатия в окне (раньше движок не даёт) и только если не играет другая вкладка
function liveSound() { if (!liveV) return; const on = S.liveSnd && navigator.userActivation.hasBeenActive && !T.list.some(t => t.audio && !t.muted); liveV.volume = on ? S.liveVol / 100 : 0; liveV.muted = !on; }
for (const e of ['pointerup', 'keyup']) addEventListener(e, () => { if (liveV?.muted && S.liveSnd) liveSound(); }, true);
const pace = n => new Promise(ok => { const a = []; const f = t => { a.push(t); if (a.length > n) { a.sort((x, y) => x - y); ok(1000 * n / (a[n] - a[0])); } else requestAnimationFrame(f); }; requestAnimationFrame(f); });
async function smoothOn(v, box, k) {
  let sm = null, raf = 0, on = true, dead = false, off = null, turn = 0, was = -1, n = 0, since = 0, vf = 0, gap = 1 / 60;
  const me = liveS = { hz: 0, fps: 0, run(x) { if (x === on) return; on = x; n = 0; cancelAnimationFrame(raf); if (on && sm) raf = requestAnimationFrame(show); }, off() { dead = true; cancelAnimationFrame(raf); v.cancelVideoFrameCallback?.(vf); sm?.free(); sm = null; } };
  await new Promise(ok => v.addEventListener('playing', ok, { once: true })); me.hz = await pace(24); if (dead || me.hz < 75 || !v.videoWidth) return; // на обычном мониторе дорисовывать нечего
  const cv = h('canvas'), q = Math.min(1, k); cv.width = Math.round(v.videoWidth * q); cv.height = Math.round(v.videoHeight * q);
  const fail = e => { console.error('Плавность видео: ' + (e?.message || e)); cancelAnimationFrame(raf); cv.remove(); sm?.free(); sm = null; dead = true; liveSlow = true; };
  try { sm = new Smooth(cv, v.videoWidth, v.videoHeight); } catch (e) { return fail(e); }
  cv.addEventListener('webglcontextlost', () => { if (!dead) fail('видеокарта сброшена'); });
  const got = (now, m) => { if (dead) return; if (m.mediaTime < was - 1) turn += v.duration; else if (was >= 0 && m.mediaTime > was) gap += (Math.min(.06, m.mediaTime - was) - gap) * .1; was = m.mediaTime; const at = was + turn, o = m.expectedDisplayTime / 1000 - at; off = off == null || Math.abs(o - off) > .1 ? o : off + (o - off) * .05; try { sm.push(v, at); } catch (e) { return fail(e); } vf = v.requestVideoFrameCallback(got); };
  let shown = 0; me.last = () => shown && cv.isConnected && !dead && sm ? (sm.draw(shown), cv) : null; // кадр, который сейчас на экране
  const show = now => { // показ отстаёт на два кадра ролика: следующий кадр уже должен быть известен
    if (dead || !on) return; raf = requestAnimationFrame(show); const at = now / 1000 - off - Math.max(.036, gap * 1.6); if (off == null || !sm.draw(at)) return; shown = at; if (!cv.isConnected) box.append(cv);
    if (!n) since = now; if (++n > 300) { me.fps = 1000 * (n - 1) / (now - since); n = 0; if (me.fps < me.hz * .7) fail('видеокарта не успевает, ' + Math.round(me.fps) + ' кадров'); }
  };
  vf = v.requestVideoFrameCallback(got); if (on) raf = requestAnimationFrame(show);
}

// Первый кадр видео становится картинкой темы: она видна в списках и пока видео не началось
async function livePoster(m) {
  const v = h('video', { muted: true, crossOrigin: 'anonymous', preload: 'auto' }), pic = (src, w, hh, q) => { const c = h('canvas', { width: w, height: hh }); c.getContext('2d').drawImage(src, 0, 0, w, hh); return q ? c.toDataURL('image/jpeg', q).split(',')[1] : c; };
  v.muted = true; v.volume = 0;
  try {
    await new Promise((ok, no) => { v.onseeked = ok; v.onerror = () => no(v.error); setTimeout(no, 15000, new Error('долго')); v.onloadeddata = () => { v.currentTime = LIVE[m.name]?.[2] || .001; }; v.src = `https://wall.tenseim.invalid/anime/${m.file}.mp4`; });
    send('livePoster', { name: m.name, full: pic(v, v.videoWidth, v.videoHeight, .9), s: pic(v, 480, 270, .86), b: pic(pic(v, 32, 18), 320, 180, .9) });
  } catch (e) { console.error('Кадр темы: ' + e?.message); send('livePoster', { name: m.name }); } finally { v.removeAttribute('src'); v.load(); }
}

// ---------- сообщения и разделы настроек ----------
Object.assign(ON, {
  palette() { palette_(); }, lookup(m) { palGot?.(m); }, dockKey: () => dockToggle(), splitKey: () => splitPick(),
  dock(m) { dockLive = m.live; if (!m.open && !dockBox.hidden && !dockMove) { dockBox.hidden = true; dockUrl = ''; bDock.classList.remove('lit'); document.body.classList.remove('dockpin'); sendLayout(); } if (m.open && m.ready && m.home === dockUrl && dockBody.firstChild) dockBody.replaceChildren(); if (!dockBox.hidden) dockHeadDraw(); },
  news(m) { news = m.list; newsFail = !!m.fail; fillCorner(); }, shot(m) { shotStart(m); }, notes(m) { notes = m.list; if (cur()?.url === 'tensei:notes') notesPage.fill?.(); },
  liveReady: livePoster, away(m) { farOff = m.on; if (farOff) liveRest(); else fx(); },
  async animePic(m) {
    animeWait.delete(m.name); if (m.ok) animePics.set(m.name, m.file); else if (!animeWait.size) toast(LIVE[m.name] ? 'Видео не скачалось. Если интернет работает, значит, автор его убрал. Выбери другую тему, а эту попробуй позже.' : 'Фон не скачался. Если интернет работает, значит, картинку убрали с сайта. Выбери другую тему, а эту попробуй позже.');
    if (m.ok && picId() === m.name) { await preload(picUrl(m.name)); morph('ink', () => restyle()); }
    if (LIVE[m.name]) liveNext(); if (cur()?.url === 'tensei:settings' && ['themes', 'walls', 'live'].includes(tab)) drawSettings(false);
  },
  gaming(m) { document.body.classList.toggle('gaming', m.on); if (m.on) liveStop(); else fx(); }
});
Object.assign(HINTS, { speed: 'память оперативная гб игра' });
SECT.tools = ['split', 'Окна и видео', () => [
  sub('Сайты и видео', 'split'), opt('Два сайта рядом', 'Открывается через меню → «Рядом» или правой кнопкой по вкладке. Потяни полоску между сайтами, чтобы поменять ширину. Правая кнопка на ней меняет сайты местами.', keyCaps('Ctrl+Shift+E')),
  sw('pipAuto', 'Видео само уходит в окошко', 'Уходишь с вкладки, а видео остаётся поверх всех окон. Кнопка для этого появляется вверху, когда на сайте есть звук.'), opt('Снимки и заметки', 'Ctrl+Shift+S: выдели кусок страницы, нарисуй стрелку, подпиши и сохрани.', btn('Открыть заметки', () => send('open', { page: 'notes' }))),
  sub('Боковое окно', 'chat'), withPic(['telegram', 'discord'], sw('btnDock', 'Кнопка бокового окна вверху', 'Telegram, Discord и музыка всегда сбоку, отдельная вкладка не нужна. Открывается ещё и по Ctrl+Shift+M.')), sw('dockPin', 'Боковое окно двигает страницу', 'Если выключить, окно ляжет поверх сайта.'), rng('dockW', 'Ширина бокового окна', '', 320, 800, 10, px)]];
SECT.sound = ['sound', 'Звуки', () => [sw('snd', 'Звуки интерфейса', 'Кнопки и вкладки тихо щёлкают. У каждой темы звук свой.'), rng('sndVol', 'Громкость', '', 5, 100, 5, pc), opt('Послушать', 'Так звучит твоя тема.', h('div', { class: 'btns' }, btn('Открытие', () => setTimeout(() => snd('open'), 90)), btn('Закрытие', () => setTimeout(() => snd('close'), 90)), btn('Уведомление', () => setTimeout(() => snd('ding'), 90))))]];
for (const k of ['priv', 'import', 'keys', 'about']) { const s = SECT[k]; delete SECT[k]; SECT[k] = s; } // новые разделы стоят перед служебными
