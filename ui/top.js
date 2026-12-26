'use strict';
// Верхняя панель на свой вкус: фон, узоры, движение, кнопки, адресная строка и сохранённые виды.
// Пока человек ничего не менял, S.bar пустой и панель рисуется как раньше.

// ---------- что можно настроить. В S.bar лежит только то, что отличается от этих значений ----------
const TB0 = {
  bg: 'theme', c1: '', c2: '', c3: '', ang: 90, img: '', ar: 1.8, px: 50, py: 50, zoom: 100, blur: 0, dim: 25, ink: 'auto', h: 48,
  art: 'theme', em: '🌙⭐✨', size: 100, gap: 45, tilt: 0, mess: true, op: 30, wide: false, flow: false, fx: 'none', fxN: 45, fxV: 100,
  left: [], right: [], stash: [], own: [], ic: {}, btn: 100, col: '', glow: false, names: false,
  om: 'center', omW: 38, omForm: 'auto', omFill: 'auto', omCol: '#101722', omOp: 70, omLine: 'auto', omLineCol: '#8fd0ff', omSay: '', omText: 'center',
  st: [], pet: 'none', petV: '', petS: 100, petGo: true
};
const TB_FILE = /^[\w-]{1,40}\.(webp|gif|png|jpe?g|bmp)$/, TB_ID = /^[\w-]{1,40}$/, tbCol = v => v === '' || HEX6.test(v), tbStr = n => v => typeof v === 'string' && v.length <= n;
const tbIds = v => Array.isArray(v) && v.length <= 40 && v.every(x => typeof x === 'string' && TB_ID.test(x));
const TB_FX = { none: 'Нет', snow: 'Снег', petal: 'Лепестки', spark: 'Искры', star: 'Звёзды', emoji: 'Эмодзи' };
const TB_ACTS = {
  priv: ['mask', 'Приватная вкладка', () => send('newTab', { private: true })], reborn: ['reborn', 'Вернуть закрытую вкладку', () => send('reborn')], find: ['search', 'Поиск по всему', () => palette_()], notes: ['note', 'Заметки', () => send('open', { page: 'notes' })],
  marks: ['star', 'Закладки', () => send('open', { page: 'bookmarks' })], hist: ['hist', 'История', () => send('open', { page: 'history' })], ring: ['ring', 'Круг перерождений', () => send('open', { page: 'ring' })], split: ['split', 'Два сайта рядом', () => splitPick()],
  shot: ['shot', 'Снимок страницы', () => send('shot')], guide: ['book', 'Гайд поверх игры', () => guideGo()], sleep: ['moon', 'Освободить память', () => send('sleepAll')], gear: ['gear', 'Настройки', () => send('open', { page: 'settings' })]
};
const tbIco = v => !!v && (v.k === 'e' ? typeof v.v === 'string' && !!v.v && v.v.length <= 24 : v.k === 'p' ? TB_FILE.test(v.v) : v.k === 'i' && Object.hasOwn(ICONS, v.v));
const TB_WID = { clock: ['clock', 'Часы'], date: ['clock', 'Дата'], focus: ['clock', 'Таймер'], load: ['gauge', 'Нагрузка'], tabs: ['side', 'Сколько вкладок'], text: ['type', 'Надпись'], wx: ['cloudsun', 'Погода'], rank: ['spark', 'Ранг'] }; // виджеты панели, рисует deco.js
const tbStkOk = x => !!x && (x.k === 'e' || x.k === 'p') && tbIco(x) && [[x.x, 0, 100], [x.y, -30, 130], [x.s, 12, 140], [x.r, -180, 180]].every(([n, a, z]) => Number.isFinite(n) && n >= a && n <= z);
const tbOwnOk = o => o && typeof o.id === 'string' && TB_ID.test(o.id) && o.id.startsWith('o') && typeof o.v === 'string' && tbStr(30)(o.n) && (o.k === 'site' ? !!fixUrl(o.v) : o.k === 'theme' ? !!(THEMES[o.v] || GAMES[o.v]) : o.k === 'world' ? TB_ID.test(o.v) : o.k === 'wid' ? Object.hasOwn(TB_WID, o.v) : o.k === 'do' && Object.hasOwn(TB_ACTS, o.v));
// Числу нужны границы, списку варианты, остальное проверяет функция. Чужие данные (код, синхронизация) проходят тот же отбор
const TB_OK = {
  bg: ['theme', 'color', 'grad', 'photo', 'wall'], c1: tbCol, c2: tbCol, c3: tbCol, ang: [0, 360], img: v => TB_FILE.test(v), ar: [.05, 40], px: [0, 100], py: [0, 100], zoom: [100, 500], blur: [0, 30], dim: [0, 90], ink: ['auto', 'light', 'dark'], h: [40, 84],
  art: v => v === 'theme' || v === 'emoji' || Object.hasOwn(ART, v), em: v => typeof v === 'string' && !!v && v.length <= 80, size: [50, 260], gap: [0, 100], tilt: [-90, 90], op: [5, 100], fx: Object.keys(TB_FX), fxN: [5, 100], fxV: [40, 250],
  left: tbIds, right: tbIds, stash: tbIds, own: Array.isArray, st: Array.isArray, pet: v => v === 'none' || v === 'pic' || v === 'emoji' || Object.hasOwn(PETS, v), petV: v => v === '' || TB_FILE.test(v) || tbStr(24)(v), petS: [50, 220], ic: v => !!v && typeof v === 'object' && !Array.isArray(v) && Object.entries(v).every(([k, x]) => TB_ID.test(k) && tbIco(x)), btn: [80, 135], col: tbCol,
  om: ['left', 'center', 'right', 'fill'], omW: [14, 80], omForm: ['auto', 'pill', 'soft', 'square', 'line'], omFill: ['auto', 'own', 'none'], omCol: v => HEX6.test(v), omOp: [5, 100], omLine: ['auto', 'own', 'none'], omLineCol: v => HEX6.test(v), omSay: tbStr(60), omText: ['center', 'left']
};
function tbClean(o) {
  const r = {}; if (!o || typeof o !== 'object') return r;
  for (const k of Object.keys(TB0)) {
    if (!Object.hasOwn(o, k)) continue; const v = o[k], rule = TB_OK[k];
    if (typeof TB0[k] === 'boolean' ? typeof v === 'boolean' : typeof TB0[k] === 'number' ? Number.isFinite(v) && v >= rule[0] && v <= rule[1] : typeof rule === 'function' ? rule(v) : rule.includes(v)) r[k] = v;
  }
  if (r.own) r.own = r.own.filter(tbOwnOk).slice(0, 12); if (r.st) r.st = r.st.filter(tbStkOk).slice(0, 16); // одна испорченная запись не должна уносить остальные
  return r;
}
const tbKey = () => game() && S.barSplit ? 'barG' : 'bar'; // у Game может быть своя панель
let tbSeen = null, tbNowIs = { ...TB0 };
const tb = () => { const raw = S[tbKey()]; if (raw !== tbSeen) { tbSeen = raw; tbNowIs = { ...TB0, ...tbClean(raw) }; } return tbNowIs; };
function tbSet(o, silent = true) { // отличия от обычного вида; что вернулось к обычному, не храним
  const next = { ...tbClean(S[tbKey()]) }; for (const [k, v] of Object.entries(o)) if (same(v, TB0[k])) delete next[k]; else next[k] = v; set(tbKey(), next, silent);
}

// ---------- фон ----------
const tbBox = h('div', { id: 'topbg', 'aria-hidden': 'true', hidden: true }, h('i', { class: 'pic' }), h('i', { class: 'dim' }), h('i', { class: 'art' }, h('b')), h('i', { class: 'fly' })), [tbPic, tbDim, tbArt, tbFly] = tbBox.children; $('fx').after(tbBox);
const tbUrl = n => 'https://wall.tenseim.invalid/bar/' + encodeURIComponent(n), tbBad = new Set(); // картинки, которых на этом компьютере нет
const tbC = (b, p) => [b.c1 || p.c[0], b.c2 || p.c[1], b.c3], tbGrad = (b, p) => `linear-gradient(${b.ang}deg,${tbC(b, p).filter(Boolean)})`;
const tbBg = b => b.bg === 'photo' && (!b.img || tbBad.has(b.img)) ? 'theme' : b.bg;
const tbTop = () => S.tabsPos === 'top', tbHigh = () => (tbTop() ? $('side') : $('bar')).getBoundingClientRect().bottom;
// Картинка целиком закрывает панель при любой ширине окна. Проценты одинаково считаются и для панели, и для маленького просмотра
const tbCover = (b, w, hh) => { const k = Math.max(w, hh * b.ar) * b.zoom / 100; return { backgroundSize: `${k / w * 100}% ${k / b.ar / hh * 100}%`, backgroundPosition: `${b.px}% ${b.py}%` }; };
const tbEsc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), tbSeg = new Intl.Segmenter(LANG, { granularity: 'grapheme' });
const tbGlyphs = s => [...tbSeg.segment(s)].map(x => x.segment).filter(x => x.trim()).slice(0, 12);
function tbTile(b, p) { // одна плитка узора: ширина, высота и рисунок
  if (b.art !== 'emoji') {
    const [c1, c2] = p.dark || b.bg !== 'theme' ? [b.c1 && b.bg === 'theme' ? b.c1 : p.c[0], p.c[1]] : [p.c[1], mix(p.c[1], p.c[2], .5)], k = b.size / 100, id = b.art === 'theme' ? ART_OF[themeId()] : b.art;
    return { w: 240 * k, h: 96 * k, body: `<g transform="scale(${k})">${(ART[id] || ART.star)().replace(/"A"/g, `"${c1}"`).replace(/"B"/g, `"${c2}"`)}</g>` };
  }
  let g = tbGlyphs(b.em); if (!g.length) g = ['⭐']; const s = 22 * b.size / 100, step = s * (1.15 + b.gap / 100 * 3), n = g.length * Math.max(1, Math.ceil(4 / g.length)), W = n * step, body = [];
  for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) {
    const x = (i + .25 + r * .5) * step, y = (r + .5) * step * .8, q = (i * 7 + r * 5) % 9 - 4, turn = b.tilt + (b.mess ? q * 9 : 0), z = b.mess ? 1 + q * .06 : 1, one = X => `<text transform="translate(${X.toFixed(1)} ${y.toFixed(1)}) rotate(${turn}) scale(${z})" font-size="${s.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI Emoji,Segoe UI Symbol" fill="${p.c[0]}">${tbEsc(g[(i + r * 2) % g.length])}</text>`;
    body.push(one(x)); if (x + s > W) body.push(one(x - W)); if (x - s < 0) body.push(one(x + W));
  }
  return { w: W, h: step * 1.6, body: body.join('') };
}
const tbSvg = (w, hh, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hh}">${body}</svg>`)}")`;
function tbArtUrl(b, p, hh) { // неподвижный узор одной картинкой: затухание к середине уже внутри неё
  const t = tbTile(b, p), s = (o, a) => `<stop offset="${o}" stop-color="#fff" stop-opacity="${a}"/>`;
  return tbSvg('100%', hh, `<defs><pattern id="p" width="${t.w}" height="${t.h}" patternUnits="userSpaceOnUse">${t.body}</pattern><linearGradient id="f">${s(0, 1)}${s(.18, .6)}${s(.36, 0)}${s(.64, 0)}${s(.82, .6)}${s(1, 1)}</linearGradient><mask id="m"><rect width="100%" height="100%" fill="url(#f)"/></mask></defs><rect width="100%" height="100%" fill="url(#p)" opacity="${b.op / 100}"${b.wide ? '' : ' mask="url(#m)"'}/>`);
}
const tbArtNew = b => b.art !== 'theme' || b.size !== 100 || b.op !== TB0.op || b.wide || b.flow;
const tbOwn = b => tbBg(b) !== 'theme' || b.fx !== 'none' || b.st.length > 0 || b.pet !== 'none' || S.barArt && tbArtNew(b) || yearHas('yearGar');

// Светлый или тёмный текст выбираем по тому, что действительно видно под кнопками
const tbTones = new Map(); let tbToneRun = 0;
async function tbTone(b, w, hh) {
  const bg = tbBg(b), src = bg === 'photo' ? tbUrl(b.img) : picUrl(picId()), key = [src, w, hh, ...bg === 'photo' ? [b.px, b.py, b.zoom] : []].join('|'); if (tbTones.has(key)) return tbTones.get(key);
  const bmp = await createImageBitmap(await (await fetch(src)).blob()), W = 160, H = Math.max(4, Math.round(W * hh / w)), c = new OffscreenCanvas(W, H), g = c.getContext('2d', { willReadFrequently: true }), full = bg === 'wall', vh = full ? W * innerHeight / w : H, ar = bmp.width / bmp.height, iw = Math.max(W, vh * ar) * (full ? 1 : b.zoom / 100), ih = iw / ar;
  g.drawImage(bmp, (W - iw) * (full ? .5 : b.px / 100), (vh - ih) * (full ? .5 : b.py / 100), iw, ih); bmp.close(); const d = g.getImageData(0, 0, W, H).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k];
  const tone = hex(s.map(x => x / (d.length / 4))); if (tbTones.size > 60) tbTones.clear(); tbTones.set(key, tone); return tone;
}
const tbPut = (e, k, x) => { if (x == null) e.style.removeProperty(k); else if (e.style.getPropertyValue(k) !== x) e.style.setProperty(k, x); };
const TB_INK = ['--ink', '--ink2', '--line', '--fill', '--fill2', '--accent'];
function tbInk(b, p, tone) { // tone: средний цвет под кнопками, null вернуть цвета темы
  const pale = tone && (b.ink === 'auto' ? contrast('#ffffff', tone) < 3 : b.ink === 'dark'), base = tone && b.ink === 'dark' ? '#e8ecf2' : tone, vars = {};
  if (tone) { inkVars((k, x) => { vars['--' + k] = x; }, pale ? '14,18,26' : '255,255,255'); vars['--accent'] = fit(p.accent, pale ? base : lum(base) > .3 ? '#1a1d26' : base); }
  for (const e of [$('bar'), $('side')]) { const on = tone && (e.id === 'bar' || tbTop()); for (const k of TB_INK) tbPut(e, k, on ? vars[k] : null); e.classList.toggle('inked', !!on); }
  tbOmni(b, p, tone);
}
async function tbInkRun(b, p, w, hh) {
  const run = ++tbToneRun, bg = tbBg(b), down = c => mix(c, '#000000', b.dim / 100), cols = tbC(b, p).filter(Boolean);
  if (bg === 'theme') return tbInk(b, p, b.ink === 'auto' ? null : p.base); if (bg === 'color') return tbInk(b, p, cols[0]); if (bg === 'grad') return tbInk(b, p, hex([0, 1, 2].map(i => cols.reduce((s, c) => s + rgb(c)[i], 0) / cols.length)));
  let tone = '#20242e'; try { tone = await tbTone(b, w, hh); } catch { } if (run === tbToneRun) tbInk(b, p, down(tone));
}

// ---------- движение: частицы двигает видеокарта, без окна в фокусе они стоят ----------
let tbFlySig = '', tbArtSig = '';
function tbFlyDraw(b, p, hh) {
  const kind = S.anim === 'off' ? 'none' : b.fx, sig = [kind, b.fxN, b.fxV, kind === 'emoji' ? b.em : '', Math.round(hh), p.c[0], S.anim].join('|'); if (sig === tbFlySig) return; tbFlySig = sig; tbFly.className = 'fly ' + kind; if (kind === 'none') { tbFly.replaceChildren(); return; }
  const n = Math.round(5 + b.fxN * .4), g = tbGlyphs(b.em), rnd = (i, k) => (Math.sin(i * 127.1 + k * 311.7) * 43758.5453 % 1 + 1) % 1, slow = (S.anim === 'calm' ? 1.7 : 1) * 100 / b.fxV; tbFly.style.setProperty('--fh', hh + 'px');
  tbFly.replaceChildren(...Array.from({ length: n }, (_, i) => {
    const e = h('i', {}, kind === 'emoji' ? g[i % g.length] || '⭐' : null), t = (kind === 'star' ? 2 + rnd(i, 1) * 3 : 5 + rnd(i, 1) * 6) * slow;
    e.style.cssText = `left:${((i + rnd(i, 2)) / n * 100).toFixed(1)}%;--s:${(.6 + rnd(i, 3) * .8).toFixed(2)};--dx:${Math.round(rnd(i, 4) * 60 - 30)}px;animation-duration:${t.toFixed(2)}s;animation-delay:${(-rnd(i, 5) * t).toFixed(2)}s` + (kind === 'star' ? `;top:${(rnd(i, 6) * 86 + 4).toFixed(0)}%` : ''); return e;
  }));
}
function tbArtDraw(b, p, hh) {
  const show = S.barArt, sig = [show, b.art === 'theme' ? themeId() : b.art, b.art === 'emoji' ? b.em : '', b.size, b.gap, b.tilt, b.mess, b.op, b.wide, b.flow && S.anim !== 'off', b.fxV, b.c1, b.bg, Math.round(hh), ...p.c, p.dark].join('|'); if (sig === tbArtSig) return; tbArtSig = sig; const e = tbArt.firstChild, move = b.flow && S.anim !== 'off';
  tbArt.hidden = !show; tbArt.classList.toggle('move', move); tbArt.classList.toggle('fade', move && !b.wide); if (!show) return;
  if (move) { const t = tbTile(b, p), w = Math.round(t.w); e.style.cssText = `background-image:${tbSvg(t.w, t.h, t.body)};background-size:${w}px ${t.h}px;right:-${w}px;--w:-${w}px;opacity:${b.op / 100};animation-duration:${(w / 14 * 100 / b.fxV * (S.anim === 'calm' ? 1.7 : 1)).toFixed(1)}s`; }
  else e.style.cssText = `background:${tbArtUrl(b, p, Math.ceil(hh))} 0 0/100% 100% no-repeat`;
}

// ---------- кнопки ----------
const tbLeft = h('div', { id: 'barL', class: 'group' }); $('nav').append(tbLeft);
const TB_BTN = { crow: bCrow, mode: bMode, world: bWorld, pip: bPip, dock: bDock, ext: bExt, vpn: bVpn, down: bDl, perf: bPerf, who: bWho }, TB_FIX = { side: bSide, back: bBack, fwd: bFwd, rel: bRel, menu: bMenu };
const TB_NAME = { crow: 'Плеер', mode: 'Режим', world: 'Миры', pip: 'Видео', dock: 'Сбоку', ext: 'Расширения', vpn: 'VPN', down: 'Загрузки', perf: 'Нагрузка', who: 'Профиль', side: 'Вкладки', back: 'Назад', fwd: 'Вперёд', rel: 'Обновить страницу', menu: 'Меню' };
const TB_SET = { mode: 'btnMode', world: 'btnWorld', dock: 'btnDock', vpn: 'vpnBtn', down: 'btnDl', perf: 'btnPerf' }; // у этих кнопок уже была своя настройка, она и решает
const TB_ORDER = [...$('tools').children].map(e => Object.keys(TB_BTN).find(k => TB_BTN[k] === e)).filter(Boolean);
const tbOwnEls = new Map(); let tbOwnSig = '';
const tbOwnGo = async o => {
  if (o.k === 'wid') return widGo(o); if (o.k === 'site') return send('newTab', { url: fixUrl(o.v) }); if (o.k === 'do') return TB_ACTS[o.v][2](); if (o.k === 'world') return worldList().some(w => w.id === o.v) ? goWorld(o.v) : toast('Этого мира больше нет');
  if (game() ? !GAMES[o.v] : !THEMES[o.v]) await setMode(game() ? 'normal' : 'game'); pickTheme(o.v);
};
const tbOwnName = o => o.n || (o.k === 'wid' ? TB_WID[o.v][1] : o.k === 'site' ? host(o.v) : o.k === 'do' ? TB_ACTS[o.v][1] : o.k === 'world' ? worldName(worldList().find(w => w.id === o.v) || { id: o.v, name: 'Мир' }) : (THEMES[o.v] || GAMES[o.v])[0]);
const tbOwnPic = o => o.k === 'site' ? fav(o.v) : icon(o.k === 'wid' ? TB_WID[o.v][0] : o.k === 'do' ? TB_ACTS[o.v][0] : o.k === 'world' ? worldIcon(worldList().find(w => w.id === o.v) || {}) : 'brush');
const tbHidden = (id, b = tb()) => TB_SET[id] ? !S[TB_SET[id]] : b.stash.includes(id);
function tbZones(b = tb()) { // новая кнопка, о которой в сохранённом порядке ещё нет ни слова, встаёт рядом со своей обычной соседкой
  const all = [...TB_ORDER, ...b.own.map(o => o.id)], left = b.left.filter(x => all.includes(x)), right = b.right.filter(x => all.includes(x) && !left.includes(x));
  all.forEach((id, i) => { if (left.includes(id) || right.includes(id)) return; let at = -1; for (let k = i - 1; k >= 0 && at < 0; k--) at = right.indexOf(all[k]); right.splice(at + 1, 0, id); }); return { left, right };
}
const tbEl = id => TB_BTN[id] || TB_FIX[id] || tbOwnEls.get(id);
function tbDress(e, id, b) { // свой значок поверх обычного: обычный остаётся в кнопке, потому что его меняет сам браузер
  const x = b.ic[id], bad = x?.k === 'p' && tbBad.has(x.v), kind = !x || bad ? '' : x.k; if (kind) e.dataset.ico = kind; else delete e.dataset.ico;
  if (kind === 'e') e.dataset.em = x.v; else delete e.dataset.em; tbPut(e, '--pic', kind === 'p' ? `url("${tbUrl(x.v)}")` : kind === 'i' ? tbLine(x.v) : null);
  const name = b.names && !TB_FIX[id] && !tbOwnEls.get(id)?.matches('.wid1') ? id.startsWith('o') && !TB_BTN[id] ? tbOwnName(b.own.find(o => o.id === id)) : id === 'vpn' && !kind ? '' : TB_NAME[id] : ''; if (name) e.dataset.lb = name; else delete e.dataset.lb;
}
const tbLine = n => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[n].split('|').map(d => `<path d="${d}"/>`).join('')}</svg>`)}")`;
function tbButtons(b) {
  const sig = JSON.stringify([b.own, [...favs].length, b.own.map(o => tbOwnName(o)), worldNow]); if (sig !== tbOwnSig) {
    tbOwnSig = sig; for (const [id, e] of tbOwnEls) if (!b.own.some(o => o.id === id)) { e.remove(); tbOwnEls.delete(id); }
    for (const o of b.own) { let e = tbOwnEls.get(o.id); if (!e) { e = h('button', { type: 'button', class: 'ib g own', onclick: () => tbOwnGo(tb().own.find(x => x.id === o.id)) }); tbOwnEls.set(o.id, e); } e.title = tbOwnName(o); e.setAttribute('aria-label', e.title); e.classList.toggle('wid1', o.k === 'wid'); if (o.k === 'wid') widFill(e, o); else e.replaceChildren(tbOwnPic(o)); }
  }
  const z = tbZones(b), put1 = (box, ids, last) => { const want = ids.map(tbEl), have = [...box.children].filter(e => e !== last); if (want.length !== have.length || want.some((e, i) => e !== have[i])) want.forEach(e => box.insertBefore(e, last)); }; put1(tbLeft, z.left, null); put1($('tools'), z.right, bMenu);
  tbLeft.hidden = !z.left.length; for (const id of [...z.left, ...z.right]) { const e = tbEl(id); e.classList.toggle('stash', !TB_SET[id] && b.stash.includes(id)); tbDress(e, id, b); } for (const id of Object.keys(TB_FIX)) tbDress(TB_FIX[id], id, b);
  const bar = $('bar'); bar.classList.toggle('names', b.names); bar.classList.toggle('glow', b.glow); bar.classList.toggle('tuned', b.btn !== 100); bar.classList.toggle('dyed', !!b.col); tbPut(bar, '--bz', b.btn === 100 ? null : String(b.btn / 100)); tbPut(bar, '--bc', b.col || null);
}
// Кнопки, которых сейчас нет на панели: спрятаны человеком или не поместились. Они уходят в меню
const tbTucked = () => { const b = tb(), z = tbZones(b); return [...z.left, ...z.right].filter(id => !['mode', 'down'].includes(id)).map(id => [id, tbEl(id)]).filter(([id, e]) => TB_SET[id] ? !S[TB_SET[id]] && (id !== 'vpn' || e.hidden) || !e.hidden && e.matches('.tight') : !e.hidden && e.matches('.tight,.stash')); };
const tbMenuRow = ([id, e], go) => h('button', { type: 'button', class: 'mi g', onclick: go(() => { byKey = false; e.click(); }) }, id === 'vpn' ? icon('shield') : (e.querySelector('.fav,svg,img') || icon('open')).cloneNode(true), h('span', {}, ['vpn', 'world'].includes(id) ? TB_NAME[id] : (e.getAttribute('aria-label') || e.title).replace(/\s*[(:].*$/, '')));

// ---------- адресная строка ----------
const TB_SAY0 = addr.placeholder;
function tbOmni(b, p, tone) {
  const e = $('omni'), bar = $('bar'); for (const [k, x] of Object.entries({ om: b.om === 'center' ? '' : b.om, form: b.omForm === 'auto' ? '' : b.omForm, fill: b.omFill === 'auto' ? '' : b.omFill, edge: b.omLine === 'auto' ? '' : b.omLine, text: b.omText === 'center' ? '' : b.omText })) { const t = k === 'om' ? bar : e; if (x) t.dataset[k] = x; else delete t.dataset[k]; }
  tbPut(e, '--omw', b.omW === TB0.omW ? null : b.omW + 'rem'); tbPut(e, '--omc', b.omFill === 'own' ? `rgba(${rgb(b.omCol)},${b.omOp / 100})` : null); tbPut(e, '--oml', b.omLine === 'own' ? b.omLineCol : null);
  const under = tone || p.base, box = b.omFill === 'own' ? mix(under, b.omCol, b.omOp / 100) : null, back = game() && b.omFill === 'auto' && b.omForm === 'auto'; // у Game своя тёмная подложка
  const root = {}; if (box) inkVars((k, x) => { root['--' + k] = x; }, contrast('#ffffff', box) < 3 ? '14,18,26' : '255,255,255'); else if (back && tone) inkVars((k, x) => { root['--' + k] = x; }, '255,255,255');
  for (const k of ['--ink', '--ink2']) tbPut(e, k, root[k] || null); tbPut(e, '--accent', box ? fit(p.accent, contrast('#ffffff', box) < 3 ? box : lum(box) > .3 ? '#1a1d26' : box) : null); e.classList.toggle('inked', !!root['--ink']);
  tbPut(e, '--ink0', varSeen.get('ink') || null); const say = b.omSay || TB_SAY0; if (addr.placeholder !== say) addr.placeholder = say;
}

// ---------- всё вместе ----------
// Под кнопками узор бледнее: иначе значки теряются среди картинок
const tbShade = () => {
  const b = tb(), a = Math.min(1, (b.art === 'emoji' ? 12 : 30) / b.op), bh = Math.round($('bar').getBoundingClientRect().bottom); if (tbBox.hidden || a === 1) { tbPut(tbArt, '--shade', null); return; }
  const w = innerWidth, runs = []; for (const sel of ['#nav .ib', '#tools > .ib', '#wins > *', ...b.wide ? ['#omni'] : []]) { const r = [...document.querySelectorAll(sel)].map(e => e.getBoundingClientRect()).filter(q => q.width); if (r.length) runs.push([Math.min(...r.map(q => q.left)) - 6, Math.max(...r.map(q => q.right)) + 6]); }
  const all = []; for (const r of runs.sort((x, y) => x[0] - y[0])) { const last = all[all.length - 1]; if (last && r[0] - last[1] < 60) last[1] = Math.max(last[1], r[1]); else all.push(r); }
  const lo = `rgba(0,0,0,${a.toFixed(2)})`; tbPut(tbArt, '--shade', `linear-gradient(90deg,${all.map(([l, r]) => `${l > 40 ? `#000 ${Math.round(l - 24)}px,` : ''}${lo} ${Math.max(0, Math.round(l))}px,${lo} ${Math.round(r)}px${r < w - 40 ? `,#000 ${Math.round(r + 24)}px` : ''}`)})` + (tbTop() ? `,linear-gradient(#000 ${bh - 6}px,${lo} ${bh + 4}px)` : '')); // и под вкладками, когда они сверху
};
function tbPlace() {
  const b = tb(); if (tbBox.hidden) return; const w = innerWidth, hh = tbHigh(), m = Math.round(b.blur * 2), p = palette(), bg = tbBg(b); if (!hh) return; tbPut(tbBox, 'height', hh + 'px');
  if (bg === 'photo') { tbPic.style.inset = -m + 'px'; Object.assign(tbPic.style, tbCover(b, w + 2 * m, hh + 2 * m)); } tbArtDraw(b, p, hh); tbFlyDraw(b, p, hh); tbInkRun(b, p, w, Math.round(hh)); tbShade(); decoPlace(b);
}
let tbHigh0 = '';
function tbDraw() {
  const b = tb(), p = palette(), own = tbOwn(b), bg = tbBg(b), body = document.body, high = b.h === TB0.h ? '' : b.h / 16 + 'rem'; if (high !== tbHigh0) { tbHigh0 = high; tbPut(body, '--barh', high || null); }
  tbButtons(b); body.classList.toggle('barown', own); body.classList.toggle('barflat', own && bg !== 'theme'); tbBox.hidden = !own;
  if (!own) { tbToneRun++; tbInk(b, p, b.ink === 'auto' ? null : p.base); tbFlySig = tbArtSig = ''; tbFly.replaceChildren(); }
  else {
    tbPic.className = 'pic ' + bg; tbPic.style.cssText = bg === 'color' ? `background:${tbC(b, p)[0]}` : bg === 'grad' ? `background:${tbGrad(b, p)}` : bg === 'photo' ? `background-image:url("${tbUrl(b.img)}")${b.blur ? `;filter:blur(${b.blur}px)` : ''}` : ''; tbDim.style.opacity = bg === 'photo' || bg === 'wall' ? b.dim / 100 : 0;
    if (bg === 'photo') tbProbe(b.img); tbPlace();
  }
  decoDraw(b); for (const x of [...Object.values(b.ic), ...b.st]) if (x.k === 'p') tbProbe(x.v); barFit(); if (tbHigh0 !== '') requestAnimationFrame(() => { mark(); sendLayout(); });
}
const tbTried = new Set(); // настройки приехали с другого компьютера, а картинка осталась там: рисуем обычную панель
function tbProbe(n) { if (tbTried.has(n)) return; tbTried.add(n); const i = new Image(); i.onerror = () => { tbBad.add(n); tbDraw(); if (tab === 'top') redrawTab('top'); }; i.src = tbUrl(n); }
{ const was = apply; apply = () => { was(); tbDraw(); }; } // eslint-disable-line no-func-assign
{ const was = drawWorld; drawWorld = () => { was(); if (booted) tbButtons(tb()); }; } // eslint-disable-line no-func-assign
{ const was = ON.focus; ON.focus = m => { was(m); tbBox.classList.toggle('stop', !m.on); }; }
new ResizeObserver(() => { if (booted) tbPlace(); }).observe($('bar')); new ResizeObserver(() => { if (booted && tbTop()) tbPlace(); }).observe($('side'));
new MutationObserver(barFit).observe(tbLeft, { subtree: true, childList: true, attributeFilter: ['hidden'] }); barRo.observe(tbLeft); LOOK.push('bar', 'barG', 'barSplit', 'barArt', 'wins');

// ---------- свои картинки ----------
const tbPick = (to, key = '') => send('barPic', { to, key });
ON.barPic = async m => { // большое фото уменьшаем: в памяти оно заняло бы сотни мегабайт
  try {
    if (!TB_FILE.test(m.name)) return; const max = { bg: 2560, st: 256, pet: 256 }[m.to] || 128, gif = m.name.endsWith('.gif'), bmp = await createImageBitmap(await (await fetch(tbUrl(m.name))).blob()), w = bmp.width, hh = bmp.height, k = Math.min(1, max / w, max / hh);
    if (gif || k === 1 && m.to === 'bg') { bmp.close(); return tbPicked(m, m.name, w / hh); }
    const c = new OffscreenCanvas(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(hh * k))), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
    const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality: .9 })).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); send('barSave', { name: m.name, to: m.to, key: m.key, ar: w / hh, data: btoa(s) });
  } catch { toast('Эту картинку открыть не получилось. Попробуй другую: JPG, PNG, WEBP или GIF'); }
};
ON.barSaved = m => tbPicked(m, m.name, m.ar);
function tbPicked(m, name, ar) {
  if (m.to === 'ic') { tbSetIco(m.key, { k: 'p', v: name }); return; } if (m.to === 'tab' || m.to === 'site') { lookPicked(m, name); return; } if (m.to === 'st') { stkAdd('p', name); return; } if (m.to === 'pet') { tbSet({ pet: 'pic', petV: name }, false); return; }
  tbKeep(); tbSet({ bg: 'photo', img: name, ar: Math.min(40, Math.max(.05, ar)), px: 50, py: 50, zoom: 100 }, false); toast('Фото на панели. Подвинь его мышью, чтобы выбрать место');
}
const tbSetIco = (id, x) => { const ic = { ...tb().ic }; if (x) ic[id] = x; else delete ic[id]; tbSet({ ic }, false); };

// ---------- виды: готовые, свои и код ----------
const TB_DECO = ['st', 'pet', 'petV', 'petS', 'petGo']; // наклейки и персонаж: готовый вид их не трогает, а в коде они есть
const TB_VIEW = Object.keys(TB0).filter(k => !['left', 'right', 'stash', 'own', 'ic', 'img', 'ar', 'px', 'py', 'zoom', 'omSay', ...TB_DECO].includes(k)); // остальное личное: кнопки, фото и подпись
const TB_SETS = [['Как в теме', {}, true], ['Звёздная ночь', { bg: 'grad', c1: '#0b1030', c2: '#1d2b64', c3: '#0b1030', art: 'emoji', em: '🌙⭐✨', op: 55, fx: 'star', fxN: 60 }], ['Сакура', { bg: 'grad', c1: '#5a2340', c2: '#a8577e', c3: '#5a2340', art: 'petal', op: 45, fx: 'petal', omForm: 'pill' }],
  ['Логово дракона', { bg: 'grad', c1: '#2a0808', c2: '#7a1f12', c3: '#2a0808', art: 'emoji', em: '🐉🔥', size: 120, gap: 60, op: 60, fx: 'spark' }], ['Снегопад', { bg: 'grad', c1: '#14304a', c2: '#4b7fa6', art: 'snow', op: 35, wide: true, fx: 'snow', omForm: 'soft' }], ['Обои насквозь', { bg: 'wall', dim: 30, omFill: 'own', omCol: '#0b0f18', omOp: 55 }, false],
  ['Котики', { bg: 'color', c1: '#ffe3cf', art: 'emoji', em: '🐱🐾🧶', op: 70, gap: 55, wide: true, omForm: 'pill', omFill: 'own', omCol: '#ffffff', omOp: 80 }], ['Аркада', { bg: 'color', c1: '#120a24', art: 'emoji', em: '👾🎮🕹️', op: 60, flow: true, wide: true, omForm: 'square', glow: true }], ['Магия', { bg: 'grad', c1: '#160b33', c2: '#4a2a8a', c3: '#160b33', art: 'rune', op: 45, flow: true, glow: true, omForm: 'pill' }], ['Чистый лист', { bg: 'color', c1: '#eef1f5', omForm: 'soft', omFill: 'own', omCol: '#ffffff', omOp: 100 }, false]];
let tbWas = null; const tbKeys = ['bar', 'barG', 'barSplit', 'barArt', 'wins'], tbKeep = () => { tbWas = clone(Object.fromEntries(tbKeys.map(k => [k, S[k]]))); };
function tbBack() { if (!tbWas) return; const w = tbWas; tbWas = null; Object.assign(S, w); set('bar', S.bar); }
function tbWear(view, art, say, whole) { // whole: свой сохранённый вид меняет и кнопки, готовый и чужой их не трогает
  const now = tbClean(S[tbKey()]), next = whole ? {} : Object.fromEntries(Object.entries(now).filter(([k]) => !TB_VIEW.includes(k))); tbKeep(); Object.assign(next, tbClean(view)); if (next.bg === 'photo' && !next.img) delete next.bg; for (const k of Object.keys(next)) if (same(next[k], TB0[k])) delete next[k];
  if (typeof art === 'boolean') S.barArt = art; set(tbKey(), next); toast(say, 'Вернуть как было', tbBack);
}
const tbLooks = () => (Array.isArray(S.barLooks) ? S.barLooks : []).filter(x => x && TB_ID.test(x.id) && typeof x.n === 'string');
async function tbCode() { const now = tbClean(S[tbKey()]), o = { a: S.barArt }; for (const k of TB_VIEW) if (k in now) o[k] = now[k]; if (now.pet && now.pet !== 'pic') for (const k of TB_DECO) if (k !== 'st' && k in now) o[k] = now[k]; const st = (now.st || []).filter(x => x.k === 'e'); if (st.length) o.st = st; return 'TB1' + b64(await press(new TextEncoder().encode(JSON.stringify(o)), CompressionStream)); }
async function tbRead(s) { const m = /TB1([\w-]{2,4000})/.exec(s.replace(/\s+/g, '')); if (!m) return null; try { const u = await press(un64(m[1]), DecompressionStream); if (u.length > 20000) return null; const o = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(u)); if (!o || typeof o !== 'object' || Array.isArray(o)) return null; const c = tbClean(o), view = Object.fromEntries(Object.entries(c).filter(([k]) => TB_VIEW.includes(k) || k !== 'st' && TB_DECO.includes(k) && c.pet && c.pet !== 'pic')); if (c.st) view.st = c.st.filter(x => x.k === 'e'); return typeof o.a === 'boolean' || Object.keys(view).length ? { view, art: typeof o.a === 'boolean' ? o.a : true } : null; } catch { return null; } }
async function tbUse(s) { const c = await tbRead(s); if (!c) { toast('Код не подошёл. Проверь, что он скопирован целиком'); return; } tbCodeText = ''; tbWear(c.view, c.art, 'Панель поменялась'); }
{ const was = useCode; useCode = s => /TB1[\w-]/.test(s) && !/TM[12][\w-]/.test(s) ? tbUse(s) : was(s); } // eslint-disable-line no-func-assign

// ---------- раздел настроек ----------
let tbCodeText = '', tbEdit = '', tbAdd = null;
const tSeg = (k, name, hint, o) => opt(name, hint, h('div', { class: 'seg gb' }, Object.entries(o).map(([v, l]) => h('button', { type: 'button', class: 'g' + (tb()[k] === v ? ' on' : ''), 'aria-pressed': String(tb()[k] === v), onclick: () => tbSet({ [k]: v }, false) }, l))));
const tRng = (k, name, hint, min, max, step, f = pc) => { const out = h('output', {}, f(tb()[k])); return opt(name, hint, h('div', { class: 'rng' }, h('input', { type: 'range', min, max, step, value: tb()[k], 'aria-label': name, oninput: e => { out.textContent = f(+e.target.value); tbSet({ [k]: +e.target.value }); } }), out)); };
const tSw = (k, name, hint) => opt(name, hint, h('button', { class: 'sw', type: 'button', role: 'switch', 'aria-checked': String(tb()[k]), 'aria-label': name, onclick: e => { tbSet({ [k]: !tb()[k] }); e.currentTarget.setAttribute('aria-checked', tb()[k]); } }));
const tCol = (k, name, now) => h('input', { type: 'color', value: tb()[k] || now, 'aria-label': name, oninput: e => tbSet({ [k]: e.target.value }), onchange: () => redrawTab('top') });
const tEmoji = '🌙 ⭐ ✨ 🔥 ❄️ 🌸 🍃 🍂 🌊 ⚡ ☁️ 🌈 🐉 🐱 🐾 🦊 🐺 🐼 🦋 🐸 👾 🎮 🕹️ 🎧 🎲 ⚔️ 🛡️ 🏹 👑 💎 🔮 📜 🗝️ 🍜 🍙 🍡 ☕ 🍓 ❤️ 💙 💜 🖤 💀 👻 🌹 🌻 🚀 🪐'.split(' ');
const tbSmall = (b, art) => { // маленькая панель для карточки вида
  const p = palette(), bg = tbBg(b), e = h('span', { class: 'tprev' + (b.bg === 'color' && lum(tbC(b, p)[0]) > .5 ? ' pale' : '') }, h('i'), h('i'), h('u'), h('u'), h('u')), [a, z] = e.children;
  a.style.background = bg === 'color' ? tbC(b, p)[0] : bg === 'grad' ? tbGrad(b, p) : bg === 'photo' ? `url("${tbUrl(b.img)}") ${b.px}% ${b.py}%/cover` : bg === 'wall' ? `url("${picUrl(picId(), picId() === 'own' ? '' : '-s')}") center/cover` : p.base; if (art) z.style.backgroundImage = tbArtUrl({ ...b, size: b.size * .75, wide: true, op: Math.min(100, b.op * 1.2) }, p, 54); return e;
};
function tbFrame() { // место фото на панели выбирают мышью, стрелками или колёсиком
  const b = tb(), w = innerWidth, hh = tbHigh(), e = h('div', { class: 'tframe', tabIndex: 0, role: 'group', 'aria-label': 'Место фото на панели' }), show = () => Object.assign(e.style, tbCover(tb(), w, hh)); e.style.aspectRatio = `${w} / ${hh}`; e.style.backgroundImage = `url("${tbUrl(b.img)}")`; show();
  const lim = x => Math.max(0, Math.min(100, x)), by = (dx, dy) => { const n = tb(), r = e.getBoundingClientRect(), iw = Math.max(r.width, r.height * n.ar) * n.zoom / 100, ih = iw / n.ar; tbSet({ px: iw - r.width > 1 ? lim(n.px - dx / (iw - r.width) * 100) : n.px, py: ih - r.height > 1 ? lim(n.py - dy / (ih - r.height) * 100) : n.py }); show(); };
  e.onpointerdown = d => { if (d.button) return; e.setPointerCapture(d.pointerId); let x = d.clientX, y = d.clientY; e.classList.add('grab'); e.onpointermove = m => { by(m.clientX - x, m.clientY - y); x = m.clientX; y = m.clientY; }; e.onpointerup = e.onpointercancel = () => { e.onpointermove = null; e.classList.remove('grab'); }; };
  e.onkeydown = k => { const d = { ArrowLeft: [8, 0], ArrowRight: [-8, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] }[k.key]; if (d) { k.preventDefault(); by(...d); } };
  e.addEventListener('wheel', x => { x.preventDefault(); tbSet({ zoom: Math.max(100, Math.min(500, Math.round(tb().zoom * (x.deltaY < 0 ? 1.08 : 1 / 1.08)))) }); show(); const r = document.querySelector('.tzoom input'); if (r) { r.value = tb().zoom; r.nextSibling.textContent = pc(tb().zoom); } }, { passive: false }); e.show = show; return e;
}
const tbEmField = (value, max, fn, label) => { const i = h('input', { class: 'field emo', type: 'text', spellcheck: false, value, 'aria-label': label, onchange: () => fn(tbGlyphs(i.value).slice(0, max).join('')) }); return i; };

// Кнопки: три ряда, между которыми их перетаскивают. С клавиатуры то же самое делают стрелки в карточке кнопки
const TB_ZONE = { left: ['Слева', 'рядом с «Назад» и «Обновить»'], right: ['Справа', 'перед меню'], menu: ['В меню', 'на панели не видно'] };
const tbSplit = () => { const b = tb(), z = tbZones(b); return { left: z.left.filter(x => !tbHidden(x)), right: z.right.filter(x => !tbHidden(x)), menu: [...z.left, ...z.right].filter(x => tbHidden(x)) }; };
function tbStore(l) { // l: что в каком ряду теперь лежит
  const b = tb(), all = [...l.left, ...l.right, ...l.menu], stash = l.menu.filter(x => !TB_SET[x]); for (const [id, k] of Object.entries(TB_SET)) if (all.includes(id)) S[k] = !l.menu.includes(id);
  const left = l.left, right = [...l.right, ...l.menu], usual = !left.length && same(l.right, [...TB_ORDER, ...b.own.map(o => o.id)].filter(x => !l.menu.includes(x))); tbSet({ left, right: usual ? [] : right, stash }, false); drawVpn();
}
function tbMove(id, to, at) { const l = tbSplit(); for (const k of Object.keys(l)) l[k] = l[k].filter(x => x !== id); l[to].splice(at ?? l[to].length, 0, id); tbStore(l); }
const tbLook = id => { const b = tb(), x = b.ic[id], o = b.own.find(q => q.id === id), box = h('span', { class: 'tico' }); if (x && !(x.k === 'p' && tbBad.has(x.v))) box.append(x.k === 'e' ? x.v : x.k === 'p' ? h('img', { src: tbUrl(x.v), alt: '', draggable: false }) : icon(x.v)); else if (o) box.append(tbOwnPic(o)); else box.append(icon({ crow: 'sound', mode: 'game', world: 'world', pip: 'pip', dock: 'chat', ext: 'puzzle', vpn: 'shield', down: 'down', perf: 'gauge', who: 'user', side: 'side', back: 'back', fwd: 'fwd', rel: 'reload', menu: 'menu' }[id])); return box; };
const tbSayName = id => { const o = tb().own.find(q => q.id === id); return o ? tbOwnName(o) : TB_NAME[id]; };
function tbChip(id, fixed) {
  const e = h('button', { type: 'button', class: 'tchip' + (tbEdit === id ? ' on' : '') + (fixed ? ' fixed' : ''), 'aria-pressed': String(tbEdit === id), 'data-id': id }, tbLook(id), h('span', {}, tbSayName(id)));
  e.onclick = () => { if (e.moved) { e.moved = false; return; } tbEdit = tbEdit === id ? '' : id; tbAdd = null; redrawTab('top'); };
  if (!fixed) e.onpointerdown = d => {
    if (d.button) return; const x = d.clientX, y = d.clientY; e.moved = false;
    const mv = m => {
      if (!e.moved) { if (Math.hypot(m.clientX - x, m.clientY - y) < 5) return; e.moved = true; e.classList.add('drag'); document.body.classList.add('tdrag'); }
      const under = document.elementFromPoint(m.clientX, m.clientY), zone = under?.closest('.tzone[data-z]'); if (!zone) return; const box = zone.lastChild, over = under.closest('.tchip:not(.fixed)'); if (over === e) return;
      if (over && box.contains(over)) { const r = over.getBoundingClientRect(); m.clientX > r.left + r.width / 2 ? over.after(e) : over.before(e); } else if (e.parentNode !== box) box.append(e);
    };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); e.classList.remove('drag'); document.body.classList.remove('tdrag'); if (e.moved) { const l = {}; document.querySelectorAll('.tzone[data-z]').forEach(z => { l[z.dataset.z] = [...z.querySelectorAll('.tchip')].map(c => c.dataset.id); }); setTimeout(() => { e.moved = false; tbStore(l); }); } };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }; return e;
}
const tbZoneRow = (k, ids) => h('div', { class: 'tzone', 'data-z': k }, h('b', {}, TB_ZONE[k][0], h('small', {}, TB_ZONE[k][1])), h('div', { class: 'tchips' }, ids.map(id => tbChip(id))));
const tbPicks = (id, now, fn = v => tbSetIco(id, { k: 'i', v })) => h('div', { class: 'tpicks' }, Object.keys(ICONS).filter(n => !['wx', 'x', 'min', 'max', 'unmax'].includes(n)).map(n => h('button', { type: 'button', class: 'ib' + (now?.k === 'i' && now.v === n ? ' on' : ''), 'aria-label': 'Значок', onclick: () => fn(n) }, icon(n))));
function tbCard(id) { // карточка одной кнопки
  const b = tb(), now = b.ic[id], o = b.own.find(q => q.id === id), l = tbSplit(), z = Object.keys(l).find(k => l[k].includes(id)), at = z ? l[z].indexOf(id) : -1, fixed = !!TB_FIX[id];
  return h('div', { class: 'tcard' }, h('header', {}, tbLook(id), h('b', {}, tbSayName(id)), fixed ? h('small', {}, 'Эту кнопку убрать нельзя, но значок поменять можно.') : h('div', { class: 'btns' }, h('button', { type: 'button', class: 'ib g', 'aria-label': 'Левее', title: 'Левее', disabled: at <= 0, onclick: () => tbMove(id, z, at - 1) }, icon('back')), h('button', { type: 'button', class: 'ib g', 'aria-label': 'Правее', title: 'Правее', disabled: at >= l[z].length - 1, onclick: () => tbMove(id, z, at + 1) }, icon('fwd')), Object.entries(TB_ZONE).filter(([k]) => k !== z).map(([k, [n]]) => btn(n, () => tbMove(id, k))))),
    o ? h('label', { class: 'tline' }, h('span', {}, o.k === 'wid' && o.v === 'text' ? 'Текст' : 'Название'), h('input', { class: 'field', type: 'text', maxLength: 30, value: o.n, placeholder: tbOwnName({ ...o, n: '' }), 'aria-label': 'Название', onchange: e => tbSet({ own: b.own.map(q => q.id === id ? { ...q, n: e.target.value.trim() } : q) }, false) })) : null,
    h('div', { class: 'tline' }, h('span', {}, 'Эмодзи'), tbEmField(now?.k === 'e' ? now.v : '', 1, v => tbSetIco(id, v ? { k: 'e', v } : null), 'Эмодзи'), h('div', { class: 'temo' }, tEmoji.slice(0, 24).map(x => h('button', { type: 'button', class: now?.k === 'e' && now.v === x ? 'on' : '', onclick: () => tbSetIco(id, { k: 'e', v: x }) }, x)))),
    h('div', { class: 'tline' }, h('span', {}, 'Рисунок'), tbPicks(id, now)), h('div', { class: 'btns' }, btn('Своя картинка', () => tbPick('ic', id)), now ? btn('Вернуть обычный значок', () => tbSetIco(id, null)) : null, o ? twice('Удалить кнопку', () => { const ic = { ...b.ic }; delete ic[id]; tbEdit = ''; tbSet({ own: b.own.filter(q => q.id !== id), left: b.left.filter(x => x !== id), right: b.right.filter(x => x !== id), stash: b.stash.filter(x => x !== id), ic }, false); }) : null));
}
function tbNew(k, v) {
  const b = tb(); if (b.own.length >= 12) { toast('Больше двенадцати своих кнопок не поместится'); return; } const id = 'o' + Date.now().toString(36), z = tbZones(b); tbAdd = null; tbEdit = id; tbSet({ own: [...b.own, { id, k, v, n: '' }], left: z.left, right: [id, ...z.right] }, false);
}
function tbAddCard() {
  const kinds = { site: 'Сайт', do: 'Действие', theme: 'Тема', world: 'Мир', wid: 'Виджет' }, pick = (list, f) => h('div', { class: 'chips' }, list.map(([v, n, pic]) => h('button', { type: 'button', class: 'chip', onclick: () => f(v) }, pic || null, n))); let body;
  if (tbAdd === 'site') { const u = h('input', { class: 'field', type: 'text', spellcheck: false, placeholder: 'Адрес, например youtube.com', 'aria-label': 'Адрес сайта' }), ok = () => { const x = fixUrl(u.value); x ? tbNew('site', x) : toast('С адресом что-то не так. Нужен такой: сайт.ru'); }; u.onkeydown = e => { if (e.key === 'Enter') ok(); }; const seen = new Set(), l = [...S.sites, ...marks].filter(m => { const k = host(m.u); return k && !seen.has(k) && seen.add(k); }).slice(0, 10); body = [h('div', { class: 'btns codes' }, u, btn('Добавить', ok)), l.length ? pick(l.map(m => [m.u, m.t || host(m.u), fav(m.u)]), v => tbNew('site', fixUrl(v) || '')) : null]; }
  else if (tbAdd === 'do') body = [pick(Object.entries(TB_ACTS).map(([k, [ic, n]]) => [k, n, icon(ic)]), v => tbNew('do', v))]; else if (tbAdd === 'theme') body = [pick([...new Set([...Object.keys(THEMES), ...Object.keys(GAMES)])].map(k => [k, (THEMES[k] || GAMES[k])[0]]), v => tbNew('theme', v))];
  else if (tbAdd === 'wid') body = [pick(Object.entries(TB_WID).map(([k, [ic, n]]) => [k, n, icon(ic)]), v => tbNew('wid', v))]; else body = [pick(worldList().map(w => [w.id, worldName(w), icon(worldIcon(w))]), v => tbNew('world', v))];
  return h('div', { class: 'tcard' }, h('header', {}, h('b', {}, 'Что делает кнопка'), h('div', { class: 'seg gb' }, Object.entries(kinds).map(([k, n]) => h('button', { type: 'button', class: 'g' + (tbAdd === k ? ' on' : ''), 'aria-pressed': String(tbAdd === k), onclick: () => { tbAdd = k; redrawTab('top'); } }, n)))), ...body.filter(Boolean));
}
const tbLookCard = (n, b, art, fn, more) => h('div', { class: 'tview' }, h('button', { type: 'button', onclick: fn }, tbSmall(b, art), h('span', {}, n)), more);
function topSect() {
  const b = tb(), bg = tbBg(b), p = palette(), looks = tbLooks(), z = tbSplit(), col = b.bg === 'color' || b.bg === 'grad', pic = b.bg === 'photo' && b.img, frame = pic && bg === 'photo' ? tbFrame() : null, touched1 = Object.keys(tbClean(S[tbKey()])).length > 0;
  const zoom = frame ? tRng('zoom', 'Приблизить фото', 'Или покрути колёсико над картинкой.', 100, 500, 5) : null; if (zoom) { zoom.classList.add('tzoom'); zoom.querySelector('input').addEventListener('input', () => frame.show()); }
  const arts = { theme: 'Как в теме', emoji: 'Из эмодзи' }, say = h('input', { class: 'field', type: 'text', maxLength: 60, value: b.omSay, placeholder: TB_SAY0, 'aria-label': 'Подпись в пустой строке', oninput: e => tbSet({ omSay: e.target.value.trim() }) }), name = h('input', { class: 'field', type: 'text', maxLength: 24, placeholder: 'Название вида', 'aria-label': 'Название вида', onkeydown: e => { if (e.key === 'Enter') keep(); } });
  const keep = () => { if (looks.length >= 20) { toast('Больше двадцати видов не поместится. Удали лишний'); return; } set('barLooks', [...looks, { id: 'l' + Date.now().toString(36), n: name.value.trim() || 'Мой вид ' + (looks.length + 1), d: tbClean(S[tbKey()]), a: S.barArt, w: S.wins }]); toast('Вид сохранён'); };
  const code = h('input', { class: 'field code', type: 'text', spellcheck: false, value: tbCodeText, placeholder: 'TB…', 'aria-label': 'Код панели', oninput: e => { tbCodeText = e.target.value; }, onkeydown: e => { if (e.key === 'Enter' && tbCodeText.trim()) tbUse(tbCodeText); } });
  return [
    sub('Готовые виды', 'spark'), h('div', { class: 'tviews' }, TB_SETS.map(([n, d, art]) => tbLookCard(n, { ...TB0, ...d }, art !== false, () => tbWear(d, art !== false, n)))), opt('Вернуть обычную панель', touched1 ? 'Фон, кнопки и адресная строка станут такими, как были вначале.' : 'Сейчас она обычная.', touched1 ? btn('Вернуть', () => { tbKeep(); tbEdit = ''; S.barArt = true; for (const k of Object.values(TB_SET)) S[k] = DEF[k]; set(tbKey(), {}); toast('Панель снова обычная', 'Отменить', tbBack); }) : null),
    opt('Своя панель для Game', 'У обычного режима и у Game будут разные панели.', h('button', { class: 'sw', type: 'button', role: 'switch', 'aria-checked': String(S.barSplit), 'aria-label': 'Своя панель для Game', onclick: () => { if (!S.barSplit && !Object.keys(S.barG).length) S.barG = clone(S.bar); set('barSplit', !S.barSplit); } })),
    sub('Мои виды', 'star'), looks.length ? h('div', { class: 'tviews' }, looks.map(x => tbLookCard(x.n, { ...TB0, ...tbClean(x.d) }, x.a !== false, () => { if (['capsule', 'lights', 'plain'].includes(x.w)) { tbKeep(); const w = tbWas; S.wins = x.w; tbWear(x.d, x.a !== false, x.n, true); tbWas = w; } else tbWear(x.d, x.a !== false, x.n, true); }, twiceIcon('x', 'Удалить вид', () => set('barLooks', looks.filter(q => q.id !== x.id)))))) : null,
    opt('Сохранить нынешний вид', 'Со всеми кнопками, цветами и фото.', h('div', { class: 'btns codes' }, name, btn('Сохранить', keep))), opt('Поделиться панелью', 'Одна строка для друга. Твоё фото и твои кнопки в неё не войдут.', btn('Скопировать код', async () => { if (await copyText(await tbCode()) !== false) toast('Код панели скопирован. Отправь его другу'); })), opt('Поставить чужую', 'Вставь код. Кнопки останутся твоими.', h('div', { class: 'btns codes' }, code, btn('Поставить', () => tbCodeText.trim() ? tbUse(tbCodeText) : code.focus()))),
    sub('Фон', 'image'), h('div', { class: 'opt tall' }, h('div', {}, 'Что на панели', b.bg === 'photo' && bg === 'theme' ? h('div', { class: 'sub' }, b.img ? 'Этого фото нет на компьютере. Выбери другое.' : 'Выбери фото.') : null), h('div', { class: 'seg gb' }, Object.entries({ theme: 'Как в теме', color: 'Цвет', grad: 'Переход', photo: 'Фото', wall: 'Обои насквозь' }).map(([k, n]) => h('button', { type: 'button', class: 'g' + (b.bg === k ? ' on' : ''), 'aria-pressed': String(b.bg === k), onclick: () => k === 'photo' && !b.img ? tbPick('bg') : tbSet({ bg: k }, false) }, n)))),
    frame ? h('div', { class: 'tfwrap' }, frame, h('p', { class: 'sub' }, 'Так фото ляжет на панель. Двигай его мышью или стрелками.')) : null, b.bg === 'photo' ? opt('Фото или гифка', 'JPG, PNG, WEBP или GIF. Гифка будет двигаться.', btn(b.img ? 'Выбрать другое' : 'Выбрать файл', () => tbPick('bg'))) : null, zoom, frame ? tRng('blur', 'Размытие', '', 0, 30, 1, px) : null, bg === 'photo' || bg === 'wall' ? tRng('dim', 'Затемнение', 'Если значки плохо видно, прибавь.', 0, 90, 5) : null,
    col ? opt(b.bg === 'color' ? 'Цвет панели' : 'Цвета перехода', b.c1 || b.c2 || b.c3 ? '' : 'Сейчас взяты из темы.', h('div', { class: 'cols' }, tCol('c1', 'Цвет 1', p.c[0]), b.bg === 'grad' ? [tCol('c2', 'Цвет 2', p.c[1]), b.c3 ? tCol('c3', 'Цвет 3', p.c[2]) : btn('Ещё цвет', () => tbSet({ c3: b.c1 || p.c[2] }, false))] : null, b.c1 || b.c2 || b.c3 ? btn('Из темы', () => tbSet({ c1: '', c2: '', c3: '' }, false)) : null)) : null, b.bg === 'grad' ? tRng('ang', 'Наклон перехода', '', 0, 360, 5, v => v + '°') : null,
    tSeg('ink', 'Текст и значки', 'Сами станут тёмными на светлом фоне и наоборот.', { auto: 'Сами', light: 'Светлые', dark: 'Тёмные' }), tRng('h', 'Высота панели', '', 40, 84, 2, px),
    sub('Узор', 'brush'), sw('barArt', 'Узор на верхней панели', 'У каждой темы он свой, но можно выбрать любой.'), h('div', { class: 'tarts' }, [...Object.keys(arts), ...Object.keys(ART)].map(k => { const i = h('i'); i.style.backgroundImage = tbArtUrl({ ...TB0, art: k, em: b.em, op: 90, wide: true, size: 55, gap: 25 }, p, 48); return h('button', { type: 'button', class: S.barArt && b.art === k ? 'on' : '', 'aria-pressed': String(S.barArt && b.art === k), 'aria-label': arts[k] || 'Узор', title: arts[k] || '', onclick: () => { S.barArt = true; tbSet({ art: k, ...(k === 'emoji' && b.op === TB0.op ? { op: 60 } : {}) }, false); } }, i, arts[k] ? h('span', {}, arts[k]) : null); })),
    b.art === 'emoji' ? h('div', { class: 'tline' }, h('span', {}, 'Эмодзи'), tbEmField(b.em, 12, v => tbSet({ em: v || TB0.em }, false), 'Эмодзи для узора'), h('div', { class: 'temo' }, tEmoji.map(x => h('button', { type: 'button', class: tbGlyphs(b.em).includes(x) ? 'on' : '', 'aria-pressed': String(tbGlyphs(b.em).includes(x)), onclick: () => { const g = tbGlyphs(b.em), n = g.includes(x) ? g.filter(q => q !== x) : [...g, x]; if (n.length > 12) { toast('Двенадцати эмодзи хватит'); return; } tbSet({ em: n.join('') || x }, false); } }, x)))) : null,
    tRng('op', 'Насколько видно узор', '', 5, 100, 5), tRng('size', 'Размер рисунка', '', 50, 260, 10), b.art === 'emoji' ? tRng('gap', 'Расстояние между эмодзи', '', 0, 100, 5) : null, b.art === 'emoji' ? tRng('tilt', 'Наклон', '', -90, 90, 5, v => v + '°') : null, b.art === 'emoji' ? tSw('mess', 'Вразнобой', 'Каждый чуть повёрнут и своего размера.') : null, tSw('wide', 'Узор на всю ширину', 'Иначе под адресной строкой его нет, чтобы не мешал читать.'),
    sub('Движение', 'play'), S.anim === 'off' ? opt('Анимации выключены', 'Поэтому на панели ничего не двигается.', btn('К анимациям', () => { tab = 'motion'; drawSettings(true); })) : null, tSw('flow', 'Узор медленно плывёт', ''), tSeg('fx', 'Что летает по панели', 'Когда ты в другом окне или в игре, всё замирает.', TB_FX), b.fx !== 'none' ? tRng('fxN', 'Сколько', '', 5, 100, 5) : null, b.fx !== 'none' || b.flow ? tRng('fxV', 'Скорость движения', '', 40, 250, 10) : null,
    ...decoRows(b), sub('Кнопки', 'layout'), h('p', { class: 'sub' }, 'Перетащи кнопку туда, где ей место. Нажми на неё, чтобы поменять значок.'), h('div', { class: 'tzones' }, tbZoneRow('left', z.left), tbZoneRow('right', z.right), tbZoneRow('menu', z.menu), h('div', { class: 'tzone' }, h('b', {}, 'Стоят на месте', h('small', {}, 'у них меняется только значок')), h('div', { class: 'tchips' }, Object.keys(TB_FIX).map(id => tbChip(id, true))))),
    tbEdit && tbEl(tbEdit) ? tbCard(tbEdit) : null, tbAdd ? tbAddCard() : opt('Своя кнопка', 'Открывает сайт, меняет тему или мир, показывает часы, таймер и другое.', btn('Добавить кнопку', () => { tbAdd = 'site'; tbEdit = ''; redrawTab('top'); })),
    tRng('btn', 'Размер кнопок', '', 80, 135, 5), opt('Цвет значков', b.col ? 'Свой.' : 'Сейчас как в теме.', h('div', { class: 'cols' }, tCol('col', 'Цвет значков', p.dark ? '#ffffff' : '#1a1d26'), b.col ? btn('Как в теме', () => tbSet({ col: '' }, false)) : null)), tSw('glow', 'Свечение значков', ''), tSw('names', 'Подписи под значками', 'Лучше вместе с панелью повыше.'), seg('wins', 'Кнопки окна', 'Свернуть, развернуть и закрыть.', { capsule: 'Капсула', lights: 'Огоньки', plain: 'Во всю высоту' }),
    sub('Адресная строка', 'search'), tSeg('om', 'Где стоит', '', { left: 'Слева', center: 'По центру', right: 'Справа', fill: 'Во всю ширину' }), b.om === 'fill' ? null : tRng('omW', 'Ширина', '', 14, 80, 1, v => Math.round(v * 16) + ' px'), tSeg('omForm', 'Форма', '', { auto: 'Как в теме', pill: 'Капсула', soft: 'Мягкая', square: 'Прямоугольная', line: 'Черта снизу' }), tSeg('omText', 'Адрес внутри', '', { center: 'По центру', left: 'Слева' }),
    tSeg('omFill', 'Заливка', '', { auto: 'Как в теме', own: 'Своя', none: 'Без неё' }), b.omFill === 'own' ? opt('Цвет строки', '', h('div', { class: 'cols' }, tCol('omCol', 'Цвет строки', b.omCol))) : null, b.omFill === 'own' ? tRng('omOp', 'Плотность строки', '', 5, 100, 5) : null, tSeg('omLine', 'Рамка строки', '', { auto: 'Как в теме', own: 'Своя', none: 'Без неё' }), b.omLine === 'own' ? opt('Цвет рамки', '', h('div', { class: 'cols' }, tCol('omLineCol', 'Цвет рамки', b.omLineCol))) : null, opt('Подпись в пустой строке', 'Видна на новой вкладке.', say)
  ];
}
SECT.top = ['bartop', 'Верхняя панель', topSect]; { const l = NAVS[0][1]; l.splice(l.indexOf('look') + 1, 0, 'top'); }
Object.assign(TAB_SAY, { top: 'Собери её сам: своё фото, эмодзи, цвета, кнопки. Всё сразу видно наверху.' }); Object.assign(HINTS, { top: 'панелька эмодзи фото гифка узор кнопки значки адресная строка фон панели стикеры' });
DEEDS.push(['bartop', 'Настроить верхнюю панель', 'эмодзи фото кнопки узор', () => goTo('top')]);
