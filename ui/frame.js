'use strict';
// Формы элементов и обводка.

// Форма: скругление, вид углов (corner-shape) и, если углов мало, контур целиком. --k размер, его меняет ползунок.
const SHAPES = {
  round: ['Мягкая', 'calc(var(--k)*1.1)', 'round'], pill: ['Капсула', '99px', 'round'], squircle: ['Сквиркл', 'calc(var(--k)*2)', 'squircle'], leaf: ['Лист', 'calc(var(--k)*2) 3px calc(var(--k)*2) 3px', 'round'],
  drop: ['Капля', 'calc(var(--k)*2) calc(var(--k)*2) calc(var(--k)*2) 2px', 'round'], arch: ['Арка', '99px 99px 4px 4px', 'round'], lens: ['Линза', 'calc(var(--k)*2) / 50%', 'round'], spool: ['Катушка', 'var(--k) / 50%', 'scoop'],
  scoop: ['Билет', 'calc(var(--k)*1.1)', 'scoop'], notch: ['Пиксель', 'calc(var(--k)*.7)', 'notch'], step: ['Ступень', 'calc(var(--k)*1.1) 0 calc(var(--k)*1.1) 0', 'notch'], wing: ['Крыло', 'calc(var(--k)*1.7)', 'squircle bevel squircle bevel'],
  cut: ['Срез', 'var(--k) 0 var(--k) 0', 'bevel'], bevel: ['Кристалл', 'var(--k)', 'bevel'], hex: ['Клинок', 'var(--k) / 50%', 'bevel'], slant: ['Косая', 'var(--k) 0 var(--k) 0 / 100% 0 100% 0', 'bevel'],
  ribbon: ['Лента', '0', 'round', 'polygon(0 0,calc(100% - var(--k)) 0,100% 50%,calc(100% - var(--k)) 100%,0 100%,var(--k) 50%)'], crack: ['Разлом', '0', 'round', 'polygon(0 0,100% 0,calc(100% - var(--k)*.8) 38%,100% 52%,calc(100% - var(--k)*.5) 100%,0 100%,calc(var(--k)*.8) 62%,0 48%)'], square: ['Прямая', '2px', 'round']
};
// Окна и рамка страницы: множитель размера и вид выреза под сайт (те же числа понимает окно)
const PANELS = { round: [1, 0], squircle: [1.6, 4], leaf: [1.7, 5], scoop: [1, 3], notch: [.7, 6], wing: [1.5, 7], cut: [1, 1], bevel: [1, 2], square: [0, 0] };
const PANEL_R = { round: 'var(--k)', squircle: 'calc(var(--k)*1.6)', leaf: 'calc(var(--k)*1.7) 2px calc(var(--k)*1.7) 2px', scoop: 'var(--k)', notch: 'calc(var(--k)*.7)', wing: 'calc(var(--k)*1.5)', cut: 'var(--k) 0 var(--k) 0', bevel: 'var(--k)', square: '0' };
const SETS = [['Как в теме', null], ['Сквиркл', 'squircle squircle squircle squircle'], ['Листья', 'leaf leaf drop leaf'], ['Билеты', 'scoop scoop scoop scoop'], ['Пиксели', 'notch notch notch notch'], ['Кристалл', 'hex bevel hex bevel'], ['Гибрид', 'wing wing wing wing'], ['Арка', 'arch pill arch squircle'], ['Ретро', 'spool spool lens round'], ['Скорость', 'slant ribbon cut cut']];
const PARTS = ['Tab', 'Btn', 'Icon', 'Panel'];
const GROUPS = { Tab: '#mark,#tabs>.glide,.tab,#sideEnd>.glide', Btn: '.btn,.navs,#wins.capsule,.glide,.seg,.seg button,.chip,.mfoot,.mt,.mi,.add svg,.set nav button,.hrow,.ext,#hud button,#omni,.finder,.field,kbd,.sw', BtnG: '.search', Icon: '.ib,#sites .ib,.ideas button,.hrow .fav,.bcard .fav', Tile: '.tiles.v-icon .tile .fav,.tiles.v-plate .tile,.tiles.v-card .tile,.tiles.v-text .tile', Panel: '.float,.card,.theme i,.wbox,.bcard,.dcard,#hud,.wid.gl,.ltile i' };
const fKey = g => (game() ? 'f' : 'n') + g, fOf = g => SHAPES[S[fKey(g)]] ? S[fKey(g)] : 'auto';
const shapeCss = document.head.appendChild(document.createElement('style'));
let shapeSig = '-';
function shapes() {
  const tile = fOf('Tile') === 'auto' ? fOf('Icon') : fOf('Tile'), sig = [game(), ...PARTS.map(fOf), tile, S.bk].join(); document.body.classList.toggle('shaped', tile !== 'auto'); if (sig === shapeSig) return; shapeSig = sig;
  const root = game() ? '.game.game.game' : 'body:not(.game)', out = [];
  for (const [g, sel] of Object.entries(GROUPS)) {
    const id = g === 'Tile' ? tile : fOf(g === 'BtnG' ? 'Btn' : g); if (id === 'auto' || g === 'BtnG' && !game()) continue; const pn = g === 'Panel', [, r0, c, p] = SHAPES[id], r = pn ? PANEL_R[id] : r0, k = pn ? 'min(var(--radius),1.4rem)' : g === 'Icon' || g === 'Tile' ? Math.round(S.bk * .9) + 'px' : S.bk + 'px';
    const look = k1 => `{--k:${k1};--cut:${p || 'none'};border-radius:${r}!important;corner-shape:${c}!important${p ? `;clip-path:${p}!important` : ''}}`, all = sel.split(',').map(s => root + ' ' + s);
    out.push(all.join() + look(k)); if (game()) out.push(all.flatMap(s => [s + '::before', s + ' > .fr']).join() + look(k)); else if (g === 'Tab') out.push(root + '.tabfill .tab::before' + look(k));
    if (pn) out.push(['#stage::before', '#frame'].map(s => root + ' ' + s).join() + look('var(--radius)'), ['.page', '.wait'].map(s => root + ' ' + s).join() + look(['scoop', 'notch'].includes(id) ? 'var(--radius)' : 'max(0px,calc(var(--radius) - var(--edge)))'));
  }
  shapeCss.textContent = out.join('\n');
}
const panelKind = () => PANELS[fOf('Panel')]?.[1] ?? (game() ? 1 : 0), panelRadius = () => Math.max(0, S.radius - (['scoop', 'notch'].includes(fOf('Panel')) ? 0 : S.edge)) * (PANELS[fOf('Panel')]?.[0] ?? 1);
// Гладкий вырез под сайт. Интерфейс лежит поверх сайта и прозрачен внутри выреза; те же формы понимает окно (Round в TenseiM.cs).
function cornerPath(x, y, w, hh, rad, kind) {
  const f = n => n.toFixed(2); rad = Math.min(rad, w / 2, hh / 2); if (rad < .5) return `M${f(x)} ${f(y)}h${f(w)}v${f(hh)}h${f(-w)}z`; const pts = [];
  for (let i = 0; i < 4; i++) {
    const even = i % 2 === 0, s = ['round', even ? 'bevel' : 'none', 'bevel', 'scoop', 'squircle', even ? 'round' : 'none', 'notch', even ? 'squircle' : 'bevel'][kind], cx = i === 0 || i === 3 ? x : x + w, cy = i < 2 ? y : y + hh, sx = cx === x ? 1 : -1, sy = cy === y ? 1 : -1, c = [];
    if (s === 'none') { pts.push([cx, cy]); continue; }
    const n = s === 'bevel' ? 1 : s === 'notch' ? 2 : 24, e = s === 'squircle' ? .5 : 1;
    for (let k = 0; k <= n; k++) {
      const q = Math.PI / 2 * k / n, [u, v] = s === 'scoop' ? [Math.sin(q), Math.cos(q)] : s === 'notch' ? [k ? 1 : 0, k === 2 ? 0 : 1] : [1 - Math.max(0, Math.cos(q)) ** e, 1 - Math.max(0, Math.sin(q)) ** e];
      c.push([cx + sx * rad * u, cy + sy * rad * v]);
    }
    pts.push(...(even ? c : c.reverse()));
  }
  return 'M' + pts.map(p => f(p[0]) + ' ' + f(p[1])).join('L') + 'z';
}
let holeSig = '';
function holeDraw() {
  const t = cur(), b = document.body, on = booted && t && !internal(t) && !b.classList.contains('sliding'), // пока панель едет, край не пересчитываем: так плавнее
    st = $('stage');
  if (!on) { if (holeSig) { holeSig = ''; b.classList.remove('site'); $('glass').style.clipPath = ''; } return; }
  const r = st.getBoundingClientRect(), d = devicePixelRatio, e = S.edge, px = v => Math.round(v * d) / d, L = px(r.left + e), Y = px(r.top + e), W = innerWidth - px(innerWidth - r.right + e) - L, H = innerHeight - px(innerHeight - r.bottom + e) - Y, rad = panelRadius(), kind = panelKind();
  const g = px(GAP), k = T.pair?.on ? (splitDrag && splitK) || T.pair.k : 0, lw = px((W - g) * k), box = k ? [[L, lw], [L + lw + g, W - g - lw]] : [[L, W]];
  const sig = [L, Y, W, H, rad, kind, k, e, r.left, r.top, innerWidth, innerHeight, game()].join(); if (sig === holeSig) return; holeSig = sig;
  const holes = (dx, dy) => box.map(([x, w]) => cornerPath(x - dx, Y - dy, w, H, rad, kind)).join(''), path = s => `path(evenodd,"${s}")`;
  $('glass').style.clipPath = path(`M0 0H${innerWidth}V${innerHeight}H0z` + holes(0, 0));
  b.style.setProperty('--ring', path((game() ? cornerPath(0, 0, r.width, r.height, S.radius * (PANELS[fOf('Panel')]?.[0] ?? 1), kind) : `M-9 -9H${r.width + 9}V${r.height + 9}H-9z`) + holes(r.left, r.top)));
  b.style.setProperty('--ring2', path(`M-9 -9H${r.width + 9}V${r.height + 9}H-9z` + holes(r.left + e, r.top + e))); b.classList.add('site');
}
const panelPop = () => { const q = PANELS[fOf('Panel')]; return q ? Math.min(S.radius, 22.4 * S.scale / 100) * q[0] : game() ? 12 : 18; };
const shapeBox = (id, k = 10) => { const [, r, c, p] = SHAPES[id], i = h('i'); i.style.cssText = `--k:${k}px;border-radius:${r};corner-shape:${c};clip-path:${p || 'none'}`; return i; };
const shapePick = (g, name, list) => opt(name, '', h('div', { class: 'shapes' }, [...game() && g !== 'Tile' ? [] : ['auto'], ...list].map(id => { const on = S[fKey(g)] === id; return h('button', { type: 'button', class: on ? 'on' : '', 'aria-pressed': String(on), onclick: () => set(fKey(g), id) }, id === 'auto' ? h('i', { class: 'au' }) : shapeBox(id), h('span', {}, id === 'auto' ? 'Как в теме' : SHAPES[id][0])); })));
function formSect() {
  const now = PARTS.map(g => S[fKey(g)]).join(' '), std = game() ? 'cut cut cut cut' : 'auto auto auto auto', all = Object.keys(SHAPES);
  const card = ([name, val]) => {
    const a = (val || std).split(' '), on = a.join(' ') === now, f = (id, cls) => { const e = id === 'auto' ? h('i', { class: 'au' }) : shapeBox(id, cls === 'pn' ? 11 : 7); e.classList.add(cls); return e; };
    return h('button', { type: 'button', class: 'fset' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: () => { a.forEach((id, i) => { S[fKey(PARTS[i])] = id; }); set('bk', S.bk); } }, h('span', { class: 'fbox' }, f(a[3], 'pn'), h('span', { class: 'frow' }, f(a[0], 'tb'), f(a[2], 'ic'), f(a[2], 'ic')), f(a[1], 'bt')), h('span', {}, name));
  };
  return [h('p', { class: 'sub' }, 'Возьми готовый набор или собери свой ниже. У обычного режима и у Game формы свои.'), h('div', { class: 'fsets' }, SETS.map(card)),
    sub('Размеры'), rng('bk', 'Насколько заметна форма', 'Чем больше, тем сильнее срезаны или скруглены кнопки и вкладки.', 3, 18, 1, px), rng('radius', 'Углы страницы и окон', '', 0, 40, 1, px), sw('tabFill', 'Подложка у всех вкладок', 'Тогда форму видно у каждой вкладки, а не только у открытой.'),
    h('h3', { class: 'gap' }, 'Свой набор'), shapePick('Tab', 'Вкладки', all), shapePick('Btn', 'Кнопки и поля', all), shapePick('Icon', 'Значки', all.filter(x => !['ribbon', 'crack', 'slant'].includes(x))), shapePick('Panel', 'Окна и рамка страницы', Object.keys(PANELS)),
    rng('tabH', 'Высота вкладки', '', 28, 48, 2, px), rng('gap', 'Отступ вокруг страницы', '', 0, 24, 1, px)];
}

// ---------- обводка ----------
const lineKey = () => (game() ? 'g:' : 'n:') + themeId() + (S.wallCols && S.pic ? ':' + S.pic : '');
const RAIN = ['#ff6b7f', '#ffd36e', '#6fe3b4', '#6fb6ff', '#c58bff'];
const lineOwn = () => S.lineBy[lineKey()] || [], lineCols = () => { const c = palette().c, o = lineOwn(); return [o[0] || c[0], o[1] || c[1], o[2] || '']; };
const LINES = {
  auto: ['Как в теме', { line: 'auto' }], solid: ['Один цвет', { line: 'solid' }], grad: ['Градиент', { line: 'grad' }], flow: ['Перелив', { line: 'anim', lineStyle: 'flow', lineCount: 1 }], comet: ['Комета', { line: 'anim', lineStyle: 'comet', lineCount: 1, lineLen: 35, lineBase: 20 }],
  twin: ['Две кометы', { line: 'anim', lineStyle: 'comet', lineCount: 2, lineLen: 40, lineBase: 12 }], dash: ['Отрезки', { line: 'anim', lineStyle: 'dash', lineCount: 8, lineLen: 50, lineBase: 0 }], pulse: ['Дыхание', { line: 'anim', lineStyle: 'pulse', lineCount: 1 }], rain: ['Радуга', { line: 'anim', lineStyle: 'rain', lineCount: 1 }]
};
const DUOS = [['Огонь', '#ff5a4d', '#ffb347'], ['Лёд', '#8fe9ff', '#4d7cff'], ['Кислота', '#c4ff5e', '#17d1a0'], ['Лепесток', '#ffc2d8', '#ff5f9e'], ['Золото', '#ffe39a', '#d18b2c'], ['Фиалка', '#dcb8ff', '#6a4dff'], ['Серебро', '#ffffff', '#8d9ab3']];
function lineVars(b, p) {
  const [A, B, C] = lineCols(), on = S.line !== 'auto', base = mix(p.base, A, S.lineBase / 100), n = Math.max(2, S.lineLen), cw = S.lineDir === 'cw', rain = S.line === 'anim' && S.lineStyle === 'rain', put1 = (k, x) => { if (b.style.getPropertyValue(k) !== x) b.style.setProperty(k, x); };
  const ring = rain ? [...RAIN, RAIN[0]] : [A, B, C, A].filter(Boolean);
  if (on) put1('--frame', S.line === 'solid' ? `linear-gradient(${A},${A})` : `linear-gradient(${S.lineAng}deg,${rain ? ring : [A, B, C].filter(Boolean)})`); else b.style.removeProperty('--frame');
  // хвост кометы тянется против движения
  put1('--strip', S.lineStyle === 'comet' ? `linear-gradient(${cw ? 90 : 270}deg,${base} ${100 - n}%,${C ? C + ',' : ''}${B},${A} 99.5%,${base})` : S.lineStyle === 'dash' ? `linear-gradient(90deg,${A},${C || B} ${n}%,${base} ${n}%)` : `linear-gradient(90deg,${ring})`);
  put1('--ln', String(S.lineCount)); put1('--ldur', S.lineTime + 's'); put1('--ldir', cw ? 'reverse' : 'normal'); put1('--lease', S.lineEco ? `steps(${S.lineTime * 30})` : S.lineEase ? 'ease-in-out' : 'linear'); put1('--edge2', Math.max(1, Math.min(4, S.edge * .65)) + 'px');
  for (const [k, x] of Object.entries({ lined: on, lall: S.lineAll, lanim: S.line === 'anim', lpulse: S.line === 'anim' && S.lineStyle === 'pulse', tabfill: S.tabFill })) b.classList.toggle(k, x);
}
const frameRo = new ResizeObserver(l => l.forEach(({ target: e }) => frameSize(e)));
function frameSize(e) {
  const w = e.offsetWidth, hh = e.offsetHeight, key = [w, hh, S.edge, S.radius, shapeSig].join(); if (!w || !hh || e.sizeKey === key) return; e.sizeKey = key;
  const P = 2 * (w + hh), r = Math.min(64, parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0); e.style.setProperty('--p', P + 'px'); e.style.setProperty('--ft', Math.min(hh / 2, w / 2, r + S.edge + 5) + 'px');
  [...e.children].forEach((i, n) => { i.style.setProperty('--l', (n % 2 ? hh : w) + 'px'); i.style.setProperty('--s', -[0, w, w + hh, 2 * w + hh][n] + 'px'); });
}
const fourSides = e => e.append(...[0, 1, 2, 3].map(() => h('i', {}, h('b'))));
// Полоски двигает видеокарта, поэтому страница при этом не перерисовывается.
function decorate(el) {
  if (!el) return; const page = el.id === 'frame', small = !page && !el.matches('.card'), anim = S.line === 'anim';
  const want = page ? anim : S.line !== 'auto' && (!small || S.lineAll) && !el.matches('.bare') && (!game() || anim), have = page ? el : el.querySelector(':scope > .fr');
  if (page) { if (el.hidden === want) el.hidden = !want; if (want && !el.firstChild) { fourSides(el); frameRo.observe(el); } else if (!want && el.firstChild) { el.replaceChildren(); el.sizeKey = ''; frameRo.unobserve(el); } if (want) frameSize(el); return; }
  if (have && (!want || !!have.firstChild !== anim)) { frameRo.unobserve(have); have.remove(); } else if (have) { if (anim) frameSize(have); return; }
  if (!want) return; const f = h('span', { class: 'fr' }); if (anim) fourSides(f); el.append(f); if (anim) { frameSize(f); frameRo.observe(f); }
}
const frames = () => [$('frame'), $('omni'), ...document.querySelectorAll('.card,.float')].forEach(decorate);

let lineMore = false;
function lineSect() {
  const [A, B, C] = lineCols(), own = lineOwn(), any = own.some(Boolean), a = S.line === 'anim', pair = S.line !== 'solid', plain = S.lineKind === 'rain', c = palette().c;
  const setCols = (l, silent) => { S.lineBy = { ...S.lineBy }; if (l) S.lineBy[lineKey()] = l; else delete S.lineBy[lineKey()]; set('lineKind', S.lineKind, silent); };
  const tile = ([k, [name, o]]) => { const on = S.lineKind === k, i = h('i', { class: 'lp ' + k }, h('b')); i.style.setProperty('--la', A); i.style.setProperty('--lb', k === 'solid' ? A : B); return h('button', { type: 'button', class: 'ltile' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: () => { Object.assign(S, o); if (o.line !== 'auto' && S.edge < 2) S.edge = 3; set('lineKind', k); } }, i, h('span', {}, name)); };
  const pick = (i, name) => h('input', { type: 'color', value: [A, B, C || B][i], title: name, 'aria-label': name, oninput: e => { const l = [A, B, C]; l[i] = e.target.value; setCols(l, true); }, onchange: () => drawSettings(false) });
  const duo = (name, x, y, on, fn) => { const e = h('button', { type: 'button', class: 'duo' + (on ? ' on' : ''), title: name, 'aria-label': name, 'aria-pressed': String(on), onclick: fn }); e.style.background = `linear-gradient(135deg,${x},${y})`; return e; };
  return [h('div', { class: 'ltiles' }, Object.entries(LINES).map(tile)),
    rng('edge', 'Толщина', 'В меню и адресной строке линия всё равно тоньше.', 0, 10, 1, px),
    ...S.line === 'auto' || plain ? [] : [opt('Цвета', any ? 'Эти цвета только для этой темы. У другой будут свои.' : 'Сейчас цвета идут от темы и меняются вместе с ней.', h('div', { class: 'cols duos' }, duo('Как в теме', c[0], c[1], !any, () => setCols(null)), DUOS.map(([n, x, y]) => duo(n, x, y, own[0] === x && own[1] === y, () => setCols([x, y, '']))), pick(0, 'Свой первый цвет'), pair ? pick(1, 'Свой второй цвет') : null))],
    a ? seg('lineTime', 'Скорость', '', { 24: 'Медленно', 12: 'Обычно', 6: 'Быстро', 3: 'Вихрь' }) : null,
    S.line === 'auto' ? null : h('button', { type: 'button', class: 'more', 'aria-expanded': String(lineMore), onclick: () => { lineMore = !lineMore; drawSettings(false); } }, icon('gear'), lineMore ? 'Скрыть точную настройку' : 'Точная настройка'),
    ...!lineMore || S.line === 'auto' ? [] : [sw('lineAll', 'Обводить меню и строку адреса', ''), pair && !plain ? opt('Третий цвет', C ? '' : 'Пока не нужен.', h('div', { class: 'cols' }, pick(2, 'Третий цвет'), C ? btn('Убрать', () => setCols([A, B, ''])) : null)) : null, S.line === 'grad' ? rng('lineAng', 'Угол градиента', '', 0, 360, 5, x => x + '°') : null,
      ...!a || S.lineStyle === 'pulse' ? [] : [seg('lineDir', 'Направление', '', { cw: 'По часовой', ccw: 'Против часовой' }), rng('lineCount', 'Сколько штук на линии', '', 1, 12, 1, x => x), ...['comet', 'dash'].includes(S.lineStyle) ? [rng('lineLen', 'Длина', '', 5, 90, 5, pc), rng('lineBase', 'Яркость остальной линии', '', 0, 80, 5, pc)] : [], sw('lineEase', 'Разгон и торможение', 'Каждый круг мягко начинается и мягко заканчивается.')],
      a ? sw('lineEco', 'Экономный режим', 'Линия движется чуть менее плавно, зато компьютеру в разы легче.') : null]].filter(Boolean);
}
