'use strict';
// Плитки закладок: вид, цвета, свои значки и названия, порядок перетаскиванием.
// Закладка: u адрес, t название страницы; своё: n название, l буква или эмодзи, c цвет, s стоит на стартовой. Новые закладки и перенос из других браузеров на стартовую сами не попадают.

const TINTS = ['#e5484d', '#f08c3a', '#e7b93c', '#4caf6e', '#2aa7a0', '#3f86e0', '#7a63e6', '#d35fa5', '#5c6675', '#f4f4f2'];
const hue = k => { let n = 7; for (const c of k) n = (n * 31 + c.charCodeAt(0)) >>> 0; return TINTS[n % 8]; };
let tints = {}; // главный цвет значка каждого сайта
const onTint = c => contrast('#14181f', c) > contrast('#ffffff', c) ? '#14181f' : '#ffffff';
const cap = s => s && s[0].toUpperCase() + s.slice(1);

// Короткое имя сайта: из заголовка берётся кусок, похожий на адрес («Видео | YouTube» → «YouTube»), иначе имя из адреса
const KNOWN = { 'mail.google.com': 'Gmail', 'drive.google.com': 'Google Диск', 'docs.google.com': 'Google Документы', 'translate.google.com': 'Переводчик', 'music.youtube.com': 'YouTube Music', 'music.yandex.ru': 'Яндекс Музыка', 'ya.ru': 'Яндекс', 'yandex.ru': 'Яндекс', 'vk.com': 'ВКонтакте', 'vk.ru': 'ВКонтакте', 'ok.ru': 'Одноклассники', 'youtube.com': 'YouTube', 'github.com': 'GitHub', 'chatgpt.com': 'ChatGPT', 'store.steampowered.com': 'Steam', 'steamcommunity.com': 'Steam', 'web.telegram.org': 'Telegram', 'web.whatsapp.com': 'WhatsApp', 'x.com': 'X' };
function siteName(m) {
  if (KNOWN[host(m.u)]) return KNOWN[host(m.u)]; const k = host(m.u), parts = k.split('.'), main = parts.length > 1 ? parts[parts.length - 2] : k, flat = s => s.toLowerCase().replace(/[^a-zа-яё0-9]/g, '');
  const hit = (m.t || '').split(/\s*[|\-–—·•:]\s+|\s+[|\-–—·•:]\s*/).map(s => s.trim()).filter(s => s && s.length < 26 && flat(s) === flat(main))[0];
  return hit || cap(main);
}
function markName(m) {
  if (m.n) return m.n; const k = host(m.u);
  if (S.tileName === 'title') return m.t || siteName(m);
  return marks.some(x => x !== m && x.u !== m.u && x.s && host(x.u) === k) ? m.t || siteName(m) : siteName(m);
}
function markIcon(m) {
  if (m.p) return h('span', { class: 'fav pic' }, h('img', { src: 'https://fav.tenseim.invalid/' + m.p, alt: '', draggable: false, decoding: 'async', onerror: e => e.target.replaceWith(h('b', {}, siteName(m)[0])) }));
  if (m.l) return h('span', { class: 'fav' }, h('b', { class: 'own' }, m.l));
  return fav(m.u);
}
const saveMarks = l => { marks = l; send('marks', { list: l }); drawAddr(); drawSites(true); fillTiles(); if (cur()?.url === 'tensei:bookmarks') drawBookmarks(); };
const editMark = (m, o) => saveMarks(marks.some(x => x.u === m.u) ? marks.map(x => x.u === m.u ? { ...x, ...o } : x) : [...marks, { u: m.u, t: m.t, ...o }]);

// Свои плитки показываются все, предел tileMax касается только частых сайтов
function tileList() {
  const seen = new Set(), mine = marks.filter(m => m.s && host(m.u) && !seen.has(m.u) && seen.add(m.u)), have = new Set(mine.map(m => host(m.u)));
  const often = S.tileOften ? top8.filter(m => { const k = host(m.u); return k && !have.has(k) && !S.tileHide.includes(k) && have.add(k); }) : [];
  return [...mine, ...often.slice(0, Math.max(0, S.tileMax - mine.length))];
}
const pinMark = m => { const x = marks.find(x => x.u === m.u) || { u: m.u, t: m.t }; saveMarks([...marks.filter(x => x.u !== m.u), { ...x, s: 1 }]); if (!favs.has(host(m.u)) && !x.l && !x.p) send('favLoad', { urls: [m.u] }); };
const unpin = m => editMark(m, { s: 0 });
let gone = []; // что убрала кнопка «Убрать все», чтобы вернуть
function clearTiles() { gone = marks.filter(m => m.s).map(m => m.u); if (S.tileOften) set('tileOften', false, true); saveMarks(marks.map(m => ({ ...m, s: 0 }))); redrawTab('tiles'); toast('Стартовая теперь пустая. Закладки на месте', 'Вернуть', backTiles); }
function backTiles() { const was = new Set(gone); gone = []; saveMarks(marks.map(m => was.has(m.u) ? { ...m, s: 1 } : m)); redrawTab('tiles'); }
function tileEl(m, live) {
  const f = markIcon(m), tint = m.c || (S.tileTint === 'own' ? S.tileOwn : S.tileTint === 'many' ? mix(tints[host(m.u)] || hue(host(m.u)), '#10141b', .5) : ''), name = markName(m);
  if (S.tileView === 'icon' && S.tileHover === 'ring') f.insertAdjacentHTML('beforeend', '<svg class="enso" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="28" pathLength="1"/></svg>');
  const e = h('button', { class: 'tile' + (tint ? ' tint' : ''), type: 'button', title: name + '\n' + host(m.u), 'aria-label': name, onclick: () => { if (live && !e.moved) send('nav', { text: m.u }); }, onauxclick: x => { if (live && x.button === 1) send('newTab', { url: m.u, back: true }); }, oncontextmenu: x => { if (live) tileMenu(e, m, x); } }, f, h('span', { class: 'nm' }, name));
  if (tint) { e.style.setProperty('--tc', tint); e.style.setProperty('--ti', onTint(tint)); }
  e.m = m; if (live) dragTile(e); return e;
}
let tintAsk = '';
function fillTiles() {
  const ask = S.tileTint === 'many' ? tileList().map(m => host(m.u)).filter(k => favs.has(k) && !tints[k]) : []; if (ask.length && ask.join() !== tintAsk) { tintAsk = ask.join(); send('tints', { list: ask }); }
  for (const b of document.querySelectorAll('#tiles,.tprev.big > .tiles')) {
    const live = b.id === 'tiles', list = live ? tileList() : tileList().concat([{ u: 'https://youtube.com', t: 'YouTube' }, { u: 'https://github.com', t: 'GitHub' }, { u: 'https://ru.wikipedia.org', t: 'Wikipedia' }, { u: 'https://twitch.tv', t: 'Twitch' }].slice(0, Math.max(0, 4 - tileList().length))).slice(0, 8);
    b.className = ['tiles', 'v-' + S.tileView, 'h-' + S.tileHover, S.tileTint === 'none' ? 'clear' : '', S.tileName === 'none' ? 'noname' : '', S.tileLines === 2 ? 'two' : '', S.tileCols ? 'bycol' : ''].filter(Boolean).join(' ');
    for (const [k, x] of [['--tcols', S.tileCols], ['--tgap', S.tileGap + 'px'], ['--tic', S.tileIcon + '%']]) b.style.setProperty(k, x);
    b.replaceChildren(...list.map(m => tileEl(m, live)));
    if (live && S.tileAdd) { const a = h('button', { type: 'button', class: 'tile plus', title: 'Добавить сайт на стартовую', 'aria-label': 'Добавить сайт на стартовую', 'data-pop': 1, onclick: () => tileForm(a, null), oncontextmenu: x => tileMenu(a, null, x) }, h('span', { class: 'fav' }, icon('plus')), h('span', { class: 'nm' }, 'Добавить')); b.append(a); }
  }
  if ($('tiles')) fitWid();
}

function dragTile(e) {
  e.onpointerdown = p => {
    if (p.button) return; e.moved = false; const x0 = p.clientX, y0 = p.clientY, box = e.parentNode, all = () => [...box.querySelectorAll('.tile:not(.plus)')];
    const mv = q => { if (!(q.buttons & 1)) return up(); // кнопку уже отпустили
      if (!e.moved) { if (Math.hypot(q.clientX - x0, q.clientY - y0) < 7) return; e.moved = true; e.classList.add('drag'); box.classList.add('sorting'); try { e.setPointerCapture(p.pointerId); } catch { } }
      const o = all().find(s => { const r = s.getBoundingClientRect(); return s !== e && q.clientX > r.left && q.clientX < r.right && q.clientY > r.top && q.clientY < r.bottom; });
      if (o) { const l = all(), was = new Map(l.map(s => [s, s.getBoundingClientRect()])); l.indexOf(o) > l.indexOf(e) ? o.after(e) : o.before(e); if (S.anim !== 'off') for (const s of l) { const a = was.get(s), b = s.getBoundingClientRect(); if (s !== e && (a.x !== b.x || a.y !== b.y)) s.animate([{ transform: `translate(${a.x - b.x}px,${a.y - b.y}px)` }, { transform: 'none' }], { duration: 22000 / S.speed, easing: 'cubic-bezier(.2,.9,.25,1)' }); } }
    };
    const up = () => {
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); e.classList.remove('drag'); box.classList.remove('sorting'); if (!e.moved) return;
      const l = all().map(s => s.m).filter(m => marks.includes(m) || m === e.m).map(m => ({ ...(marks.find(x => x.u === m.u) || { u: m.u, t: m.t }), s: 1 })), used = new Set(l.map(m => m.u)); // перетащил частый сайт — он закрепился
      setTimeout(() => { e.moved = false; saveMarks([...l, ...marks.filter(m => !used.has(m.u))]); });
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  };
}
function tileMenu(e, m, x) {
  const mine = marks.includes(m), row = tileList().filter(t => marks.includes(t)), i = row.indexOf(m);
  const swap = d => { const l = [...marks], a = l.indexOf(m), b = l.indexOf(row[i + d]);[l[a], l[b]] = [l[b], l[a]]; saveMarks(l); };
  closePop(); openPop('tile' + (m ? m.u : ''), { x: x.clientX || e.getBoundingClientRect().x, y: x.clientY || e.getBoundingClientRect().bottom }, 260, [...(!m ? [item('plus', 'Добавить сайт', () => tileForm(e, null))] : [item('open', 'Открыть в новой вкладке', () => send('newTab', { url: m.u })), item('brush', 'Изменить плитку', () => tileForm(e, m)),
    mine ? null : item('pin', 'Закрепить', () => pinMark(m)), i > 0 ? item('back', 'Сдвинуть влево', () => swap(-1)) : null, mine && i < row.length - 1 ? item('fwd', 'Сдвинуть вправо', () => swap(1)) : null, sep(),
    mine ? item('x', 'Убрать со стартовой', () => { unpin(m); toast('Плитка убрана. В закладках сайт остался', 'Вернуть', () => editMark(m, { s: 1 })); }) : item('x', 'Больше не показывать', () => { set('tileHide', [...S.tileHide, host(m.u)], true); fillTiles(); })]),
    tileList().length ? item('trash', 'Убрать все плитки', clearTiles) : null, sep(),
    item('gear', 'Настроить все плитки', () => { tab = 'tiles'; send('open', { page: 'settings' }); shown = ''; })].filter(Boolean));
}
function tileForm(at, m) {
  const r = at.getBoundingClientRect(), d = m ? { ...m } : { u: '', t: '' }, prev = h('div', { class: 'tprev' }), err = h('p', { class: 'sub err', role: 'alert' });
  const u = h('input', { class: 'field', type: 'text', spellcheck: false, placeholder: 'Адрес, например youtube.com', 'aria-label': 'Адрес сайта', value: d.u, oninput: () => { d.u = fixUrl(u.value) || d.u; show(); } });
  const n = h('input', { class: 'field', type: 'text', maxLength: 40, placeholder: 'Название', 'aria-label': 'Название', value: d.n || (m ? markName(m) : ''), oninput: () => { d.n = n.value.trim(); show(); } });
  const l = h('input', { class: 'field ltr', type: 'text', maxLength: 8, placeholder: 'A', title: 'Буква или эмодзи (Win + точка)', 'aria-label': 'Буква или эмодзи', value: d.l || '', oninput: () => { d.l = l.value.trim(); delete d.p; show(); } });
  const own = h('input', { type: 'color', value: d.c || '#3f86e0', title: 'Свой цвет', 'aria-label': 'Свой цвет плитки', oninput: () => { d.c = own.value; show(); } }), cols = h('div', { class: 'tcols' });
  const ic = h('div', { class: 'seg gb tic' }), pic = async () => { const url = fixUrl(u.value); if (!url) { err.textContent = 'Сначала напиши адрес сайта.'; return; } save(); send('markPic', { url }); };
  function show() {
    const t = d.u ? tileEl({ ...d, n: d.n || n.value.trim() }, false) : h('span', { class: 'sub' }, 'Здесь будет плитка'), b = h('div', { class: 'tiles v-' + S.tileView }); b.style.setProperty('--tic', S.tileIcon + '%'); b.append(t); prev.replaceChildren(b);
    const mode = d.p ? 'p' : d.l ? 'l' : 's';
    ic.replaceChildren(...[['s', 'Сайта', () => { delete d.p; delete d.l; l.value = ''; show(); }], ['l', 'Буква', () => { delete d.p; if (!d.l) d.l = l.value = siteName(d)[0] || 'A'; show(); l.focus(); l.select(); }], ['p', 'Картинка', pic]].map(([k, t1, fn]) => h('button', { type: 'button', class: 'g' + (k === mode ? ' on' : ''), 'aria-pressed': String(k === mode), onclick: fn }, t1)));
    l.hidden = mode !== 'l';
    cols.replaceChildren(h('button', { type: 'button', class: 'duo none' + (d.c ? '' : ' on'), title: 'Как у остальных', 'aria-label': 'Цвет как у остальных', onclick: () => { delete d.c; show(); } }, icon('x')), ...TINTS.map(c => { const e = h('button', { type: 'button', class: 'duo' + (d.c === c ? ' on' : ''), title: c, 'aria-label': 'Цвет ' + c, onclick: () => { d.c = c; own.value = c; show(); } }); e.style.background = c; return e; }), own);
  }
  function save() {
    let url = fixUrl(u.value); if (!url) { err.textContent = 'С адресом что-то не так. Нужен такой: сайт.ru'; u.focus(); return; }
    if (marks.some(x => !(m && x.u === m.u) && (x.u === url || fixUrl(x.u) === url))) { const x = marks.find(x => x.u === url || fixUrl(x.u) === url); if (m || x.s) { err.textContent = 'Такая плитка уже есть.'; return; } d.t = x.t; url = x.u; }
    const name = n.value.trim(), o = { ...d, u: url, t: d.t || name || host(url), s: m && marks.some(x => x.u === m.u) ? d.s : 1 }; if (name && name !== markName({ ...o, n: '' })) o.n = name; else delete o.n;
    for (const k of ['l', 'c', 'p', 's']) if (!o[k]) delete o[k];
    closePop(); const was = marks.some(x => m && x.u === m.u) ? m.u : url; saveMarks(marks.some(x => x.u === was) ? marks.filter(x => x.u === was || x.u !== url).map(x => x.u === was ? (m ? o : null) : x).filter(Boolean).concat(m ? [] : [o]) : [...marks, o]); if (!favs.has(host(url)) && !o.l && !o.p) send('favLoad', { urls: [url] });
  }
  for (const i of [u, n, l]) i.addEventListener('keydown', e => { if (e.key === 'Enter') save(); }); show();
  const p = openPop('tileForm', { x: r.left + r.width / 2 - 170, y: r.bottom + 8 }, 340, [h('div', { class: 'qh' }, h('b', {}, m ? 'Изменить плитку' : 'Новая плитка')), h('div', { class: 'sform' }, prev, u, n, h('div', { class: 'tr' }, h('span', {}, 'Значок'), ic, l), h('div', { class: 'tr' }, h('span', {}, 'Цвет'), cols), err, btn(m ? 'Сохранить' : 'Добавить', save))], 'site-pop');
  if (p) setTimeout(() => (m ? n : u).focus());
}

// ---------- раздел настроек ----------
let favBusy = false;
const favMissing = () => [...new Map(marks.filter(m => m.s && !m.l && !m.p && host(m.u) && (!favs.has(host(m.u)) || favSmall.has(host(m.u)))).map(m => [host(m.u), m.u])).values()].slice(0, 60);
const TILE_SETS = [['Кружки', { tileView: 'icon', tileTint: 'theme', tileHover: 'ring', tileCols: 0, tileIcon: 48 }], ['Цветные', { tileView: 'icon', tileTint: 'many', tileHover: 'lift', tileCols: 0, tileIcon: 52 }], ['Плашки', { tileView: 'plate', tileTint: 'theme', tileHover: 'fill', tileCols: 3, tileIcon: 48 }], ['Карточки', { tileView: 'card', tileTint: 'many', tileHover: 'lift', tileCols: 4, tileIcon: 48 }], ['Только текст', { tileView: 'text', tileTint: 'none', tileHover: 'fill', tileCols: 0, tileIcon: 48 }]];
function tileSect() {
  const miss = favMissing(), count = marks.filter(m => m.s).length, re = (k, v) => { set(k, v, true); drawSettings(false); }; setTimeout(fillTiles);
  return [h('div', { class: 'tprev big' }, h('div', { class: 'tiles' })),
    h('div', { class: 'tsets' }, TILE_SETS.map(([name, o]) => { const on = Object.entries(o).every(([k, v]) => S[k] === v), i = h('i', { class: 'ts k-' + o.tileView + (o.tileTint === 'many' ? ' many' : '') }, h('b'), h('b'), h('b')); return h('button', { type: 'button', class: 'fset' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: () => { Object.assign(S, o); re('tileView', o.tileView); } }, i, h('span', {}, name)); })),
    h('p', { class: 'sub' }, 'Нажми на плитку правой кнопкой, чтобы поменять название, значок или цвет. А порядок меняется мышкой: просто перетащи.'),
    sub('Сайты', 'open'), sw('tiles', 'Показывать на стартовой', ''), opt('Сайтов на стартовой: ' + count, 'Здесь только твои сайты: добавь новый кнопкой «Добавить» на стартовой или булавкой в закладках.', h('div', { class: 'tpair' }, gone.length ? btn('Вернуть убранные', backTiles) : null, count || S.tileOften ? btn('Убрать все', clearTiles) : null, btn('Все закладки', () => send('open', { page: 'bookmarks' })))), miss.length || favBusy ? opt('Значки сайтов', favBusy ? 'Загружаю…' : `Без значка или с мутным: ${miss.length}. Браузер сам зайдёт на эти сайты и заберёт значки.`, favBusy ? null : btn('Загрузить значки', () => { favBusy = true; send('favLoad', { urls: miss }); drawSettings(false); })) : null,
    sw('tileOften', 'Частые сайты', 'После твоих сайтов появятся те, что ты открываешь чаще всего. Список меняется сам.'), S.tileOften ? rng('tileMax', 'Сколько всего плиток', '', 4, 40, 1, x => x) : null, S.tileHide.length ? opt('Скрытые частые сайты', '', btn('Вернуть все', () => re('tileHide', []))) : null,
    sub('Вид плиток', 'brush'), seg('tileName', 'Подписи', '', { site: 'Имя сайта', title: 'Полное название', none: 'Без подписи' }), S.tileName === 'none' ? null : seg('tileLines', 'Строк в подписи', '', { 1: 'Одна', 2: 'Две' }),
    seg('tileTint', 'Цвет плиток', '', { theme: 'Из темы', many: 'Разноцветные', own: 'Свой', none: 'Без подложки' }, true), S.tileTint === 'own' ? opt('Свой цвет', '', h('input', { type: 'color', value: S.tileOwn, 'aria-label': 'Свой цвет плиток', oninput: e => set('tileOwn', e.target.value, true) })) : null,
    shapePick('Tile', 'Форма', Object.keys(SHAPES).filter(x => !['ribbon', 'crack', 'slant'].includes(x))),
    seg('tileHover', 'При наведении', '', { ring: 'Обводка', lift: 'Подъём', fill: 'Заливка', none: 'Ничего' }),
    rng('tileSize', 'Размер плиток', '', 60, 180, 5, pc), rng('tileIcon', 'Размер значка в плитке', '', 30, 100, 2, pc), rng('tileGap', 'Расстояние', '', 0, 32, 1, px), rng('tileCols', 'Плиток в ряд', '', 0, 10, 1, v => v || 'Сами'),
    sw('tileAdd', 'Кнопка «Добавить»', '')];
}
{ const all = Object.entries(SECT); for (const k of Object.keys(SECT)) delete SECT[k]; for (const [k, s] of all) { SECT[k] = s; if (k === 'home') SECT.tiles = ['star', 'Закладки', () => tileSect()]; } }
Object.assign(ON, { tints(m) { tints = { ...tints, ...m.map }; if (S.tileTint === 'many') fillTiles(); }, favDone(m) { favBusy = false; favSmall.clear(); fillTiles(); if (m.miss && m.n + m.miss > 1) toast(`Значки загружены: ${m.n}. Не нашлись: ${m.miss}`); redrawTab('tiles'); }, markPic(m) { marks = m.list; fillTiles(); drawSites(true); if (cur()?.url === 'tensei:bookmarks') drawBookmarks(); } });
function wipeFavs() { const keep = new Set(marks.map(m => host(m.u))); [...favs].forEach(k => keep.has(k) || favs.delete(k)); }
// Переход на 2.1: остаются плитки, которые уже были видны, остальные закладки со стартовой уходят
function pickTiles() { S.tileOften = false; if (!marks.length || marks.some(m => m.s)) return; let k = S.tileMax || 12; marks = marks.map(({ h: off, ...m }) => !off && host(m.u) && k-- > 0 ? { ...m, s: 1 } : m); send('marks', { list: marks }); }
