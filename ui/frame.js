'use strict';
// Формы Game-режима и обводка: сплошная, градиент или бегущая по контуру.

const poly = s => `polygon(${s})`, K = 'var(--k)', N = 'calc(100% - var(--k))';
const SHAPES = {
  cut: ['Срез', poly(`${K} 0,100% 0,100% ${N},${N} 100%,0 100%,0 ${K}`)],
  cut4: ['Гранёная', poly(`${K} 0,${N} 0,100% ${K},100% ${N},${N} 100%,${K} 100%,0 ${N},0 ${K}`)],
  slant: ['Косая', poly(`${K} 0,100% 0,${N} 100%,0 100%`)],
  hex: ['Клинок', poly(`${K} 0,${N} 0,100% 50%,${N} 100%,${K} 100%,0 50%`)],
  round: ['Мягкая', `inset(0 round ${K})`], pill: ['Капсула', 'inset(0 round 99px)'], square: ['Прямая', 'inset(0)']
};
const PANELS = ['cut', 'cut4', 'round', 'square'];
const BTNS = '.btn,.navs,#wins.capsule,.glide,.seg,.seg button,.chip,.mfoot,.add svg,.set nav button,.ideas button,#sites .ib,#hud button,#omni,.finder,.field,.search,kbd,.sw', TABS = '#mark,#tabs > .glide,.tab,#sideEnd > .glide';
const shapeCss = document.head.appendChild(document.createElement('style'));
let shapeSig = '';
function shapes() {
  const get = (k, l) => SHAPES[l.includes(S[k]) ? S[k] : 'cut'][1], sig = !game() ? '' : [S.fPanel, S.fBtn, S.fTab, S.bk].join(); if (sig === shapeSig) return; shapeSig = sig;
  const on = (sel, x) => ['', '::before', '::after'].map(p => `.game.game.game ${sel}${p}`).join() + `{${x}}`, all = Object.keys(SHAPES);
  shapeCss.textContent = !sig ? '' : `.game.game,.game.game *,.game.game ::before,.game.game ::after{--cut:${get('fPanel', PANELS)}}` + on(`:is(${BTNS})`, `--cut:${get('fBtn', all)};--k:${S.bk}px`) + on(`:is(${TABS})`, `--cut:${get('fTab', all)};--k:${S.bk}px`);
}
const shapePick = (k, name, hint, list) => opt(name, hint, h('div', { class: 'shapes' }, list.map(id => { const i = h('i'); i.style.clipPath = SHAPES[id][1]; return h('button', { type: 'button', class: S[k] === id ? 'on' : '', title: SHAPES[id][0], 'aria-pressed': String(S[k] === id), onclick: () => set(k, id) }, i, h('span', {}, SHAPES[id][0])); })));
// как вырезать окно под сайт: 0 скругление, 1 срез двух углов, 2 срез четырёх
const panelKind = () => !game() ? 0 : S.fPanel === 'cut4' ? 2 : S.fPanel === 'round' || S.fPanel === 'square' ? 0 : 1;
const flat = () => game() && S.fPanel === 'square';

// ---------- обводка ----------
const lineCols = () => { const c = palette().c; return [S.lineA || c[0], S.lineB || c[1], S.lineC]; };
function lineVars(b, p) {
  const [A, B, C] = lineCols(), on = S.line !== 'auto', st = b.style, base = mix(p.base, A, S.lineBase / 100), n = Math.max(2, S.lineLen), cw = S.lineDir === 'cw';
  if (on) st.setProperty('--frame', S.line === 'solid' ? `linear-gradient(${A},${A})` : `linear-gradient(${S.lineAng}deg,${[A, B, C].filter(Boolean)})`); else st.removeProperty('--frame');
  // хвост кометы тянется против движения
  const strip = S.lineStyle === 'comet' ? `linear-gradient(${cw ? 90 : 270}deg,${base} ${100 - n}%,${C ? C + ',' : ''}${B},${A} 99.5%,${base})` : S.lineStyle === 'dash' ? `linear-gradient(90deg,${A},${C || B} ${n}%,${base} ${n}%)` : `linear-gradient(90deg,${[A, B, C, A].filter(Boolean)})`;
  st.setProperty('--strip', strip); st.setProperty('--ln', S.lineCount); st.setProperty('--ldur', S.lineTime + 's'); st.setProperty('--ldir', cw ? 'reverse' : 'normal'); st.setProperty('--lease', lineEasing()); st.setProperty('--edge2', S.edge2 + 'px');
  b.classList.toggle('lined', on); b.classList.toggle('lall', S.lineAll); b.classList.toggle('lanim', S.line === 'anim'); b.classList.toggle('tabfill', S.tabFill);
}
// Процессор тратит силы на каждый кадр, поэтому движение идёт ступеньками: 30 кадров в секунду вместо частоты экрана.
function lineEasing() {
  const n = Math.round(S.lineTime * S.lineFps); if (!n) return S.lineEase ? 'ease-in-out' : 'linear'; if (!S.lineEase) return `steps(${n})`;
  const o = []; for (let i = 0; i < n; i++) { const x = i / n, y = (1 - Math.cos(Math.PI * x)) / 2; o.push(`{y} ${(x * 100).toFixed(2)}% ${((i + 1) / n * 100).toFixed(2)}%`.replace('{y}', y.toFixed(4))); } return `linear(${o},1)`;
}
const lineSync = () => requestAnimationFrame(() => document.getAnimations().forEach(a => { if (a.animationName === 'lrun' && a.playState === 'running') a.startTime = 0; })); // общие кадры у всех полосок
const frameRo = new ResizeObserver(l => l.forEach(({ target: e }) => frameSize(e)));
function frameSize(e) {
  const w = e.offsetWidth, hh = e.offsetHeight; if (!w || !hh) return; const P = 2 * (w + hh), r = parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0, k = parseFloat(getComputedStyle(e).getPropertyValue('--k')) || 0;
  for (const [n, v] of [['p', P], ['ft', Math.min(hh / 2, w / 2, Math.max(r, game() ? k : 0, S.edge) + 5)]]) e.style.setProperty('--' + n, v + 'px');
  [...e.children].forEach((i, n) => { const s = [0, w, w + hh, 2 * w + hh][n]; i.style.setProperty('--l', (n % 2 ? hh : w) + 'px'); i.style.setProperty('--s', -s + 'px'); });
}
const fourSides = e => e.append(...[0, 1, 2, 3].map(() => h('i', {}, h('b'))));
// Полоски двигает видеокарта, поэтому страница при этом не перерисовывается.
function decorate(el) {
  if (!el) return; const page = el.id === 'frame', small = !page && !el.matches('.card'), anim = S.line === 'anim';
  const want = page ? anim : S.line !== 'auto' && (!small || S.lineAll) && !el.matches('.bare') && (!game() || anim), have = page ? el : el.querySelector(':scope > .fr');
  if (page) { el.hidden = !want; if (want && !el.firstChild) { fourSides(el); frameRo.observe(el); } else if (!want && el.firstChild) { el.replaceChildren(); frameRo.unobserve(el); } if (want) frameSize(el); return; }
  if (have && (!want || !!have.firstChild !== anim)) { frameRo.unobserve(have); have.remove(); } else if (have) return frameSize(have);
  if (!want) return; const f = h('span', { class: 'fr' }); if (anim) fourSides(f); el.append(f); if (anim) { frameSize(f); frameRo.observe(f); }
}
const frames = () => [$('frame'), $('omni'), ...document.querySelectorAll('.card,.float')].forEach(decorate);
addEventListener('animationstart', e => { if (e.animationName === 'lrun') { cancelAnimationFrame(lineSync.id); lineSync.id = lineSync(); } });

const colorOpt = (k, name, i, hint) => opt(name, hint, h('div', { class: 'cols' }, h('input', { type: 'color', value: S[k] || lineCols()[i] || lineCols()[0], 'aria-label': name, oninput: e => set(k, e.target.value, true), onchange: () => drawSettings(false) }), S[k] ? btn(k === 'lineC' ? 'Убрать' : 'Как в теме', () => set(k, '')) : null));
function lineSect() {
  const g = S.line === 'grad', a = S.line === 'anim';
  return [seg('line', 'Обводка', { auto: 'Обычная обводка темы.', solid: 'Один цвет по всему контуру.', grad: 'Плавный переход цветов.', anim: 'Цвет движется по контуру. Замирает, когда окно браузера не активно.' }[S.line], { auto: 'Как в теме', solid: 'Цвет', grad: 'Градиент', anim: 'Движение' }, true),
    rng('edge', 'Толщина вокруг страницы', '', 0, 10, 1, px), rng('edge2', 'Толщина у меню и строки адреса', game() || S.line !== 'auto' ? '' : 'Работает, когда обводка не «Как в теме», и в Game-режиме.', .5, 4, .5, px),
    ...S.line === 'auto' ? [] : [colorOpt('lineA', S.line === 'solid' ? 'Цвет' : 'Первый цвет', 0), ...S.line === 'solid' ? [] : [colorOpt('lineB', 'Второй цвет', 1), colorOpt('lineC', 'Третий цвет', 2, S.lineC ? '' : 'По желанию. Сейчас не используется.')],
      g ? rng('lineAng', 'Угол градиента', '', 0, 360, 5, v => v + '°') : null, sw('lineAll', 'Обводить меню и строку адреса', 'Если выключить, обводка останется у страницы и карточки.')],
    ...!a ? [] : [h('h3', { class: 'gap' }, 'Движение'), seg('lineStyle', 'Рисунок', '', { flow: 'Перелив', comet: 'Комета', dash: 'Отрезки' }, true), rng('lineTime', 'Время одного круга', 'Меньше секунд, быстрее движение.', 2, 40, 1, v => v + ' с'), seg('lineDir', 'Направление', '', { cw: 'По часовой', ccw: 'Против часовой' }), rng('lineCount', 'Сколько на контуре', 'Число комет, отрезков или волн.', 1, 8, 1, v => v),
      ...S.lineStyle === 'flow' ? [] : [rng('lineLen', S.lineStyle === 'comet' ? 'Длина хвоста' : 'Длина отрезка', '', 5, 90, 5, pc), rng('lineBase', 'Яркость остальной линии', '', 0, 80, 5, pc)], seg('lineFps', 'Плавность', { 30: 'Обводка почти не нагружает процессор.', 60: 'Заметно плавнее, нагрузка выше.', 0: 'Частота экрана. Для мощных компьютеров.' }[S.lineFps], { 30: 'Экономная', 60: 'Плавная', 0: 'Максимум' }, true), sw('lineEase', 'Разгон и торможение', 'Каждый круг начинается и заканчивается плавно.')]];
}
function formSect() {
  const all = Object.keys(SHAPES);
  return [...game() ? [shapePick('fTab', 'Вкладки', '', all), shapePick('fBtn', 'Кнопки и поля', '', all), shapePick('fPanel', 'Окна и рамка страницы', '', PANELS), rng('bk', 'Размер среза у кнопок и вкладок', '', 2, 16, 1, px)] : [opt('Срезы, клинки и капсулы', 'Эти формы есть в Game-режиме. Здесь настраивается скругление.', btn('Включить Game', e => setMode('game', e)))],
    rng('radius', game() ? 'Размер среза у рамки страницы' : 'Скругление', '', 0, 32, 1, px), sw('tabFill', 'Подложка у всех вкладок', 'Форма видна у каждой вкладки, а не только у открытой.'), rng('tabH', 'Высота вкладки', '', 28, 48, 2, px), rng('gap', 'Отступ вокруг страницы', '', 0, 24, 1, px)];
}
