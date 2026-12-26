'use strict';
// Внешний вид TenseiM: темы, обои, режимы, эффекты наведения, стартовая страница и настройки.

const LANG = document.documentElement.lang; // ru, uk или en: перевод подставляет сборка
const DEF = {
  v: 8, mode: 'normal', nTheme: 'forest', gTheme: 'neon', custom: ['#8ff0d0', '#2b6cff', '#141a4a'], customDark: true, accent: '',
  pic: '', own: '', dim: 0, veil: 62, glass: 46, edge: 2, tabsPos: 'left', sideW: 232, tabH: 36, compact: false, tabIcons: false, gap: 8, radius: 16, scale: 100, font: 'bahn',
  btnMode: true, btnDl: true, btnPerf: true, hud: true,
  anim: 'full', speed: 100, hover: 'glide', redraw: true, fx: true, liveSmooth: true, liveSnd: false, liveVol: 40, barArt: true, snd: true, sndVol: 30, pipAuto: true, gameGuard: true, corner: true, cornerTab: 'free', btnDock: true, dockPin: false, dockW: 420, dockLast: '', dockApps: [{ u: 'https://web.telegram.org/a/', t: 'Telegram' }, { u: 'https://discord.com/app', t: 'Discord' }, LANG === 'ru' ? { u: 'https://music.yandex.ru/', t: 'Яндекс Музыка' } : { u: 'https://open.spotify.com/', t: 'Spotify' }],
  card: true, cardPos: 'center', cardW: 560, clock: 'none', greet: '', logo: 'line', wins: 'capsule', duo: true, rail: true, sites: [{ u: 'https://aethron.fun/', t: 'AETHRON' }], homeSite: true, railMarks: true, shieldOff: [],
  wid: 'slab', widPos: 'bl', wid2: 'none', wid2Pos: 'tr', widSize: 100, widSkin: 'plain', widColor: 'theme', widOwn: '#ffd36e', widFont: 'theme', widFx: 'roll', widLive: true, widSec: true, widDate: true, note: '', focusMin: 25, tiles: true, tileSize: 100, tileView: 'icon', tileName: 'site', tileLines: 1, tileTint: 'theme', tileOwn: '#3f86e0', tileHover: 'ring', tileIcon: 48, tileGap: 0, tileCols: 0, tileMax: 12, tileOften: false, tileAdd: true, tileHide: [], engine: 'google', startup: 'restore',
  saver: 'max', memLimit: 512, warm: true, shield: true, vpnBtn: true, httpsOnly: true, tracking: 'balanced', popups: true, popOk: [], askPw: true, fillPw: true, trOk: false, lang: LANG, autofill: true, scheme: 'dark', base: '#0d2031',
  wallCols: true, lineKind: 'auto', lineBy: {}, line: 'auto', lineAng: 118, lineStyle: 'flow', lineTime: 12, lineDir: 'cw', lineLen: 30, lineCount: 1, lineBase: 20, lineEco: false, lineEase: false, lineAll: true,
  fTab: 'cut', fBtn: 'cut', fIcon: 'cut', fPanel: 'cut', nTab: 'auto', nBtn: 'auto', nIcon: 'auto', nPanel: 'auto', fTile: 'auto', nTile: 'auto', bk: 8, tabFill: false, splash: 'on', splashSpeed: 100, splashHold: 500, hello: '', lives: 0, seen: 0, updates: true, tray: true,
  ring: true, ringDays: 30, ringPics: true, series: true, rune: 'auto', rankSeen: -1, worlds: [], btnWorld: true, guideKey: 'ctrl', crow: true, crowCols: false, accentNow: '', bar: {}, barG: {}, barSplit: false, barLooks: [], tabOn: 'auto', tabOnCol: '', tabPic: 'gold', wx: null, tabTint: 'fill', siteLooks: {},
  year: 'auto', yearGar: true, yearCol: 'mix', yearGo: true, yearSnow: true, yearHat: true, yearBang: true, yearSeen: 0, yearSaid: 0
};
// id: название, три цвета, фон панелей, тёмные панели?, светлая карточка?, живые детали
const THEMES = {
  forest: ['Олений лес', '#8cc4f5', '#2f78bd', '#0f2a40', '#0d2031', 1, 1, 'fly'], lake: ['Изумрудное озеро', '#a5f0cc', '#1f9a82', '#06363f', '#05282a', 1, 1, 'fly'],
  sunset: ['Сумерки', '#ffb59c', '#a964a8', '#2a2152', '#1c173a', 1, 0, 'fly'], fuji: ['Сакура', '#ffd9e4', '#f2a9c0', '#7a5466', '#fff5f7', 0, 1, 'petal'],
  moon: ['Полночь', '#8fc2ff', '#2f66c4', '#0d2152', '#0a1738', 1, 0, 'fly'], autumn: ['Осенний лес', '#ffc05c', '#e2622a', '#35130f', '#2a100c', 1, 1, 'leaf'],
  winter: ['Зимняя тишина', '#cfe5f6', '#4f8fd0', '#1f4469', '#eef6fd', 0, 1, 'snow'], dunes: ['Дюны', '#ffb873', '#e2574f', '#5b2a5e', '#3a1532', 1, 0, 'fly'],
  bamboo: ['Бамбук', '#cfe59a', '#4f9a45', '#143f28', '#f1f7dc', 0, 1, 'leaf'], lighthouse: ['Маяк', '#8fe0d4', '#17849b', '#07283f', '#062233', 1, 0, 'snow'],
  ghoul: ['Токийский гуль', '#ff7078', '#c0303a', '#1b0a10', '#14080c', 1, 0, 'leaf'], mage: ['Реинкарнация безработного', '#9cd0ff', '#3f7fc6', '#14304e', '#0e2036', 1, 0, 'fly'],
  blades: ['Мастер меча онлайн', '#ffc4a8', '#9a70c0', '#17285a', '#161a3e', 1, 0, 'fly'], aegis: ['Герой щита', '#9cf0b4', '#2f9a68', '#0e2c2a', '#0a2220', 1, 0, 'fly'],
  slime: ['Перерождение в слизь', '#8fdcff', '#2b86dc', '#0f3a66', '#0c2c50', 1, 1, 'fly'], frost: ['Re:Zero', '#d4bcff', '#8a6ad0', '#241a50', '#191238', 1, 0, 'snow'],
  titan: ['Атака титанов', '#ff9a68', '#b0432c', '#2c120c', '#1a0d09', 1, 0, 'fly'], demon: ['Клинок, рассекающий демонов', '#ffb0dc', '#b070d4', '#38224f', '#231636', 1, 0, 'petal'],
  curse: ['Магическая битва', '#86e2f2', '#4884a0', '#14303a', '#0c1b22', 1, 0, 'snow'], solo: ['Поднятие уровня в одиночку', '#b3a4ff', '#5c5ae0', '#161a40', '#0e1130', 1, 0, 'fly'],
  elf: ['Фрирен', '#a4ecc8', '#2f94c8', '#0e3344', '#0a2632', 1, 0, 'petal'], ninja: ['Наруто', '#ff9a62', '#c8322c', '#2c0a0c', '#180608', 1, 0, 'leaf'],
  unravel: ['Канеки: 1000 − 7', '#ff6b78', '#c4202e', '#22080e', '#12060a', 1, 0, 'ember'], gojo: ['Годжо: Сибуя', '#8fc4ff', '#3a62d8', '#0e1838', '#0a1024', 1, 0, 'snow'],
  sukuna: ['Сукуна: храм', '#ff7a6e', '#b8262a', '#24090b', '#130608', 1, 0, 'ember'], skylove: ['Твоё имя: небо', '#9ed6ff', '#3f86dc', '#10315c', '#0c2344', 1, 0, 'petal'],
  dabi: ['Даби', '#7fe2f4', '#3a7fc8', '#0e2438', '#0a1826', 1, 0, 'ember'],
  himeno: ['Человек-бензопила: Химено', '#ffb0b8', '#a8627c', '#2c1826', '#1c1019', 1, 0, 'petal'], denji: ['Человек-бензопила: Дэндзи', '#ff9a5c', '#d4482c', '#2c120a', '#1a0b07', 1, 0, 'ember'],
  kira: ['Тетрадь смерти', '#f0cf9a', '#a8793c', '#251a0e', '#151009', 1, 0, 'ember'],
  arima: ['Арима: Белый жнец', '#d2defa', '#7286b4', '#1a2030', '#10141e', 1, 0, 'snow'], clover: ['Чёрный клевер', '#d49cff', '#8a3cc8', '#221036', '#150a22', 1, 0, 'leaf'],
  genos: ['Ванпанчмен: Генос', '#ffe070', '#c89028', '#2a210c', '#191408', 1, 0, 'ember'], sekiro: ['Секиро', '#f0b48c', '#a8582e', '#26170f', '#16100a', 1, 0, 'leaf'],
  kaiju: ['Кайдзю № 8', '#8ff0d0', '#6a4cc0', '#1c1338', '#110c22', 1, 0, 'fly'], rasengan: ['Наруто: Расенган', '#ffb870', '#3f8fd0', '#2a180c', '#170e08', 1, 0, 'leaf']
};
// Темы с видео вместо картинки: страница ролика и секунда, кадр с которой стоит в списках. Номера те же, что в LiveSrc в Plus.cs
const LIVE = Object.fromEntries(Object.entries({ unravel: ['7721854411630300438', 0], gojo: ['7721337441491143939', 5.5], sukuna: ['7722302597960338710', 1.2], skylove: ['7719561261054315798', 17], himeno: ['7700628119924919555', 21.7], dabi: ['7721645126296128790', 14.1], denji: ['7721424374888189206', 3.3], kira: ['7721029599840259350', 22.5],
  arima: ['7713281470768401686', 12.4], clover: ['7718550559980014870', 16.8], genos: ['7711358447505165590', 4.1], sekiro: ['7716663158152203542', 16.6], kaiju: ['7710736723839438102', 0.8], rasengan: ['7711668072955874582', 0] })
  .map(([id, [n, sec]]) => [id, ['@rusazbs_1', 'https://www.tiktok.com/@rusazbs_1/video/' + n, sec]]));
const ANIME = ['ghoul', 'mage', 'blades', 'aegis', 'slime', 'frost', 'titan', 'demon', 'curse', 'solo', 'elf', 'ninja'], CALM = Object.keys(THEMES).filter(id => !ANIME.includes(id) && !LIVE[id]);
const DRAWN = new Set(ANIME.slice(0, 6)); let animePics = new Map(); const animeWait = new Set(); // у первых шести есть рисованная замена, пока фон не скачан
const GAMES = {
  neon: ['Неон-сити', '#ff7ab4', '#9b86ff', '#2a1040', '#0e0916', 'city', 'ember'], inferno: ['Инферно', '#ff6a52', '#ffb868', '#3a0d0b', '#120808', 'volcano', 'ember'],
  synth: ['Синтвейв', '#ff86c4', '#8a78ff', '#2a1060', '#0d0819', 'synth', 'ember'], toxic: ['Чаща', '#7df0cc', '#2fae90', '#07292a', '#061516', 'toxic', 'fly'],
  storm: ['Шторм', '#7fd2ff', '#6f8cff', '#0f2547', '#070c16', 'storm', 'rain'], orbit: ['Орбита', '#ffd589', '#ff9468', '#3a2408', '#0f0b08', 'orbit', 'snow']
};
const FONTS = { bahn: ['Bahnschrift', 'Bahnschrift'], segoe: ['Segoe', '"Segoe UI Variable Display", "Segoe UI"'], sitka: ['Sitka', '"Sitka Heading", "Sitka Text", Georgia'], georgia: ['Georgia', 'Georgia'], impact: ['Impact', 'Impact'], mono: ['Consolas', 'Consolas'] };
const game = () => S.mode === 'game';
const themeId = () => game() ? S.gTheme : S.nTheme;
const picOf = id => GAMES[id] ? GAMES[id][5] : THEMES[id] ? id : game() ? 'city' : 'forest';
const picId = () => S.pic || picOf(themeId());
const picUrl = (id, k = '') => id === 'own' ? `https://wall.tenseim.invalid/${encodeURIComponent(S.own)}` : animePics.has(id) ? `https://wall.tenseim.invalid/anime/${animePics.get(id)}${k}.jpg` : (ANIME.includes(id) || LIVE[id]) && !DRAWN.has(id) ? stub(id) : `walls/${id}${k}.webp`;
const stub = id => { const [, a, b, c] = THEMES[id]; return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><defs><linearGradient id="g" x2=".6" y2="1"><stop stop-color="${c}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient></defs><rect width="1600" height="900" fill="url(#g)"/></svg>`); };
const picName = id => THEMES[id]?.[0] || Object.values(GAMES).find(g => g[5] === id)?.[0] || id;

// ---------- цвета ----------
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const hex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, k) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * k));
for (const id of [...ANIME, ...Object.keys(LIVE)]) { const t = THEMES[id]; GAMES[id] = [t[0], t[1], t[5] ? t[2] : mix(t[2], '#ffffff', .15), t[3], mix(t[3], '#07070b', .72), id, t[7]]; } // те же темы в стиле Game
const PLAY = Object.keys(GAMES).filter(id => !ANIME.includes(id) && !LIVE[id]);
const lum = c => { const [r, g, b] = rgb(c).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
function shade(c, d) { // светлее или темнее, но без потери сочности
  const [r, g, b] = rgb(c).map(v => v / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), k = M - m; let l = (M + m) / 2, H = 0, s = 0;
  if (k) { s = k / (1 - Math.abs(2 * l - 1)); H = M === r ? ((g - b) / k + 6) % 6 : M === g ? (b - r) / k + 2 : (r - g) / k + 4; if (d < 0) s = Math.min(s, .72); }
  l = Math.max(0, Math.min(1, l + d)); const C = (1 - Math.abs(2 * l - 1)) * s, f = n => { const q = (n + H * 2) % 12; return l - C / 2 * Math.max(-1, Math.min(q - 3, 9 - q, 1)); };
  return hex([f(0), f(8), f(4)].map(v => v * 255));
}
const fit = (c, bg) => { const d = lum(bg) < .3 ? .035 : -.035; for (let i = 0; i < 26 && contrast(c, bg) < 4.8; i++) c = shade(c, d); return c; };
function palette() {
  const id = themeId(), g = game(), alt = S.wallCols && S.pic && S.pic !== picOf(id) ? THEMES[S.pic] || Object.values(GAMES).find(x => x[5] === S.pic) : null, own = g ? GAMES[id] : THEMES[id];
  if (alt) { const c = alt.slice(1, 4), n = alt === THEMES[S.pic], dark = g || !n || !!alt[5], base = g && n ? mix(c[2], '#07070b', .88) : !g && !n ? mix(alt[4], c[2], .35) : alt[4]; return { c, dark, base, light: !g && n && !!alt[6], accent: fit(S.accent || (dark ? c[0] : c[1]), base) }; }
  const t = own;
  const c = t ? t.slice(1, 4) : S.custom, dark = g || (t ? !!t[5] : S.customDark);
  const base = t ? t[4] : dark ? mix(c[2], '#07070b', g ? .88 : .55) : mix(c[0], '#ffffff', .75);
  return { c, dark, base, light: !g && (t ? !!t[6] : !S.customDark), accent: fit(S.accent || (g || dark ? c[0] : c[1]), base) };
}
// Тёмный текст для светлой темы. Если в своей теме и третий цвет светлый, затемняем, пока не станет легко читать
const deep = (c, k, bg) => { const a = mix(c, '#000000', k), b = fit(a, bg); return a === b ? a : shade(b, -.14); };
const inkVars = (v, ink) => { v('ink', `rgb(${ink})`); v('ink2', `rgba(${ink},.72)`); v('line', `rgba(${ink},.15)`); v('fill', `rgba(${ink},.08)`); v('fill2', `rgba(${ink},.16)`); };
// Меняем только то, что действительно изменилось: каждая лишняя переменная заставляет браузер пересчитать весь интерфейс.
const varSeen = new Map(), v = (k, x) => { x = String(x); if (varSeen.get(k) !== x) { varSeen.set(k, x); document.documentElement.style.setProperty('--' + k, x); } };
let applyT = 0, again = ''; // again: взять картинки обоев заново
let applyAt = 0; // ползунок: не чаще 60 раз в секунду, даже на быстром мониторе
const applyTick = now => { if (now - applyAt < 15) { applyT = requestAnimationFrame(applyTick); return; } applyAt = now; apply(); }, applySoon = () => { applyT ||= requestAnimationFrame(applyTick); };
function apply() {
  cancelAnimationFrame(applyT); applyT = 0;
  const p = palette(), root = document.documentElement.style, b = document.body;
  p.c.forEach((x, i) => v('c' + (i + 1), x));
  v('base', p.base); v('accent', p.accent); v('on', lum(p.accent) > .3 ? '#0c0c10' : '#fff'); inkVars(v, p.dark ? '255,255,255' : rgb(deep(p.c[2], .35, p.base)));
  const soft = !p.dark && lum(p.c[1]) > .4 ? p.c[1] : p.accent; v('af', soft); v('onf', lum(soft) > .3 ? mix(p.c[2], '#000000', .6) : '#fff');
  const ci = p.light ? deep(p.c[2], .25, p.base) : '#ffffff', ca = p.light ? fit(p.c[1], '#dfe9f2') : p.accent;
  v('ci', ci); v('ci2', `rgba(${rgb(ci)},.74)`); v('cl', `rgba(${rgb(ci)},.2)`); v('cf', `rgba(${rgb(ci)},.1)`); v('ca', ca); v('cb', p.light ? ci : p.accent); v('cbt', p.light ? '#fff' : lum(p.accent) > .3 ? '#0c0c10' : '#fff');
  v('tint', `rgba(${rgb(p.base)},${S.veil / 100})`); v('cardtint', p.light ? `rgba(255,255,255,${S.glass / 100})` : `rgba(${rgb(p.base)},${(g => g ? Math.min(.96, S.glass / 100 + .32) : S.glass / 100)(game())})`); v('frame', p.dark ? 'rgba(255,255,255,.34)' : 'rgba(255,255,255,.85)');
  v('gap', S.gap + 'px'); v('radius', S.radius + 'px'); v('edge', S.edge + 'px'); v('t', S.speed / 100); v('tabh', S.tabH / 16 + 'rem'); v('cardw', S.cardW / 16 + 'rem'); v('tile', S.tileSize / 100); v('dim', S.dim / 100); v('display', FONTS[S.font][1] + ', "Segoe UI", sans-serif');
  const fs = 16 * S.scale / 100 + 'px', cs = p.dark ? 'dark' : 'light'; if (root.fontSize !== fs) root.fontSize = fs; if (root.colorScheme !== cs) root.colorScheme = cs;
  const id = picId(), own = id === 'own'; document.body.classList.toggle('photo', animePics.has(id));
  const pu = k => { const s = picUrl(id, k); return `url("${s}${s.startsWith('data:') ? '' : again}")`; }; v('wall', pu('')); v('blur', own ? 'none' : pu('-b')); barArt(p);
  if (S.compact) b.style.removeProperty('--side'); else b.style.setProperty('--side', S.sideW / 16 + 'rem');
  b.style.setProperty('--rail', S.rail && S.tabsPos === 'top' ? '3.5rem' : '0px'); $('wins').className = 'group gb ' + S.wins;
  for (const [k, on] of Object.entries({ game: game(), mono: !S.duo, railon: S.rail && S.tabsPos === 'top', compact: S.tabsPos === 'top' ? S.tabIcons : S.compact, pright: S.tabsPos === 'right', ptop: S.tabsPos === 'top', calm: S.anim === 'calm', off: S.anim === 'off', redraw: S.redraw && S.anim === 'full', hdraw: S.hover === 'draw', hsimple: S.hover === 'simple' || S.anim === 'off', nohud: !S.hud })) b.classList.toggle(k, on);
  bMode.hidden = !S.btnMode; bDl.hidden = !S.btnDl; bPerf.hidden = !S.btnPerf; bDock.hidden = !S.btnDock; bMode.classList.toggle('gm', game()); b.classList.toggle('pale', !p.dark);
  lineVars(b, p); shapes(); frames();
  if (booted) { drawSites(); drawShield(); }
  S.base = p.base; S.boot = bootColor(); hudRun(); fx(); mark(); sendLayout();
}

// Смена темы: новая картинка заливает окно от места клика. Смена режима: диагональный разрез.
let vtBusy = false;
async function morph(kind, change, ev) {
  if (S.anim !== 'full' || vtBusy || !document.startViewTransition) return change();
  const el = document.documentElement; vtBusy = true;
  el.style.setProperty('--vx', (ev?.clientX || innerWidth / 2) + 'px'); el.style.setProperty('--vy', (ev?.clientY || innerHeight / 2) + 'px'); el.dataset.vt = kind;
  try { await document.startViewTransition(change).finished; } catch { } finally { delete el.dataset.vt; vtBusy = false; }
}
async function preload(src) { const i = new Image(); i.src = src; try { await i.decode(); } catch { } }
async function pickTheme(id, ev) {
  if (animeAsk(id)) toast((LIVE[id] ? 'Скачиваю видео «' : 'Скачиваю фон «') + THEMES[id][0] + '»');
  if (THEMES[id] || GAMES[id]) await preload(picUrl(picOf(id)));
  morph('ink', () => { S[game() ? 'gTheme' : 'nTheme'] = id; S.pic = ''; S.accent = ''; restyle(); }, ev); // цвета обводки хранятся у каждой темы свои
}
async function pickWall(id, ev) { animeAsk(id); await preload(picUrl(id)); morph('ink', () => { S.pic = id === picOf(themeId()) ? '' : id; if (S.wallCols) S.accent = ''; restyle(); }, ev); }
async function setMode(m, ev) {
  if (m === S.mode) return; closePop();
  const was = S.mode, back = (S.looks || {})[m] || {}; // у каждого режима свои обои и цвет, при возврате они на месте
  await preload(picUrl(back.pic || picOf(m === 'game' ? S.gTheme : S.nTheme)));
  morph('slash', () => { S.looks = { ...S.looks, [was]: { pic: S.pic, accent: S.accent } }; S.mode = m; S.pic = back.pic || ''; S.accent = back.accent || ''; restyle(); }, ev);
}
function restyle() { set('mode', S.mode); if (cur()?.url === '') { shown = ''; drawStage(); } }

// ---------- наведение: одна подсветка перетекает от кнопки к кнопке ----------
let gBox = null;
document.addEventListener('pointerover', e => {
  if (S.hover !== 'glide' || S.anim === 'off') return;
  const it = e.target.closest?.('.g'), box = it?.closest('.gb');
  if (gBox && gBox.parentNode !== box) { gBox.style.opacity = 0; gBox = null; }
  if (!box || it.classList.contains('on') && it.matches('.tab') || it.disabled) { const l = box?.querySelector(':scope > .glide'); if (l) l.style.opacity = 0; return; }
  let l = box.querySelector(':scope > .glide'); const fresh = !l || l.style.opacity === '0';
  if (!l) { l = document.createElement('i'); l.className = 'glide'; box.prepend(l); }
  let x = 0, y = 0; for (let n = it; n && n !== box; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
  const w = it.offsetWidth, hh = it.offsetHeight;
  if (fresh) { // появляется с той стороны, откуда пришёл курсор
    const r = it.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5, side = Math.abs(px) > Math.abs(py);
    l.style.transition = 'none'; l.style.transform = `translate(${x + (side && px > 0 ? w : 0)}px,${y + (!side && py > 0 ? hh : 0)}px)`; l.style.width = (side ? 0 : w) + 'px'; l.style.height = (side ? hh : 0) + 'px'; l.offsetWidth; l.style.transition = '';
  }
  l.style.opacity = 1; l.style.width = w + 'px'; l.style.height = hh + 'px'; l.style.transform = `translate(${x}px,${y}px)`; gBox = l;
});
document.addEventListener('pointerleave', () => { if (gBox) { gBox.style.opacity = 0; gBox = null; } });
// Карточки обоев: картинка внутри смотрит вслед за курсором, как в окно
document.addEventListener('pointermove', e => { const w = e.target.closest?.('.win'); if (!w || S.anim !== 'full') return; const r = w.getBoundingClientRect(); w.style.setProperty('--px', (e.clientX - r.left) / r.width * 100 + '%'); w.style.setProperty('--py', (e.clientY - r.top) / r.height * 100 + '%'); }, { passive: true });
document.addEventListener('pointerout', e => { const w = e.target.closest?.('.win'); if (w && !w.contains(e.relatedTarget)) { w.style.removeProperty('--px'); w.style.removeProperty('--py'); } });

// ---------- датчики в панели вкладок ----------
let hudT = 0;
function hudRun() {
  const show = game() && S.hud && S.tabsPos !== 'top' && !S.compact, on = show && focused; $('hud').hidden = !show;
  if (on && !hudT) { send('perf'); hudT = setInterval(() => send('perf'), 4000); } else if (!on && hudT) { clearInterval(hudT); hudT = 0; }
}
function hudShow(m) { $('hudCpu').style.setProperty('--v', Math.min(1, m.cpu / 50)); $('hudRam').style.setProperty('--v', Math.min(1, m.mem / (S.memLimit || 4096))); $('hudCpuT').textContent = m.cpu + '%'; $('hudRamT').textContent = gb(m.mem); $('hudZ').textContent = m.asleep + ' из ' + m.total; }

// ---------- быстрый выбор темы ----------
function themeTile(id, small) {
  const t = GAMES[id] || THEMES[id], name = t ? t[0] : 'Своя', on = themeId() === id;
  const b = h('button', { type: 'button', class: 'theme win' + (on ? ' on' : ''), 'aria-pressed': String(on), title: name, onclick: e => { pickTheme(id, e); } }, h('i'), h('span', {}, name));
  b.firstChild.style.backgroundImage = t ? `url("${picUrl(picOf(id), '-s')}")` : `linear-gradient(135deg, ${S.custom})`; return b;
}
const modeSeg = () => h('div', { class: 'seg gb' }, [['normal', 'Обычный'], ['game', 'Game']].map(([m, n]) => h('button', { type: 'button', class: 'g' + (S.mode === m ? ' on' : ''), 'aria-pressed': String(S.mode === m), onclick: e => setMode(m, e) }, n)));
function quick(btn) {
  const r = btn.getBoundingClientRect();
  openPop('quick', { x: r.right - 440, y: r.bottom + 8 }, 440, [h('div', { class: 'qh' }, h('b', {}, 'Оформление'), modeSeg()), h('div', { class: 'themes q' }, Object.keys(game() ? GAMES : THEMES).map(id => themeTile(id))), LIVE[themeId()] ? item('sound', S.liveSnd ? 'Выключить звук видео' : 'Включить звук видео', () => { set('liveSnd', !S.liveSnd); }) : null, item('gear', 'Все настройки оформления', () => { tab = 'themes'; send('open', { page: 'settings' }); shown = ''; })], 'quick');
}

// ---------- стартовая страница ----------
function homePage(t) {
  const input = h('input', { type: 'text', spellcheck: false, placeholder: 'Адрес или запрос', 'aria-label': 'Поиск или адрес' }), box = h('div', { class: 'search' }, input, icon('search'));
  const notch = h('button', { type: 'button', class: 'notch', title: 'Сменить оформление', 'aria-label': 'Сменить оформление', 'data-pop': 1, onclick: () => quick(notch) }, icon('brush'));
  const card = h('div', { class: 'card' + (S.card ? '' : ' bare') }, notch); if (S.logo !== 'none') card.append(logo());
  if (S.greet) card.append(h('div', { class: 'greet' }, S.greet));
  if (S.clock !== 'none') {
    const clk = h('div', { class: 'clock ' + S.clock }), tm = h('time'), dt = h('small'), sec = h('div', { class: 'sec' }); let arc = null;
    if (S.clock === 'ring') { clk.innerHTML = '<svg viewBox="0 0 200 200"><circle class="track" cx="100" cy="100" r="94"/><circle class="arc" cx="100" cy="100" r="94" pathLength="60" stroke-dasharray="60 60"/></svg>'; arc = clk.querySelector('.arc'); }
    clk.append(h('div', {}, tm, dt)); if (!arc) clk.append(sec);
    const tick = d => { const s = d.getSeconds(); if (arc) arc.style.strokeDashoffset = 60 - Math.max(.6, s); else sec.style.setProperty('--s', s + 1); if (!s || !tm.textContent) { tm.textContent = d.toLocaleTimeString(LANG, { hour: '2-digit', minute: '2-digit' }); dt.textContent = d.toLocaleDateString(LANG, { weekday: 'long', day: 'numeric', month: 'long' }); } };
    ticks.push(tick); card.append(clk);
  }
  card.append(box);
  if (t.priv) card.append(h('p', { class: 'note' }, 'Приватная вкладка. История и cookie исчезнут, когда закроешь последнюю из приватных. Реклама здесь тоже блокируется.'));
  else if (S.tiles) card.append(h('div', { class: 'tiles', id: 'tiles' })); if (!t.priv) card.append(filmsBox()); if (!t.priv && S.corner) card.append(cornerBox());
  sugHome = suggestBox(input, box);
  setTimeout(() => { fillTiles(); if ($('corner')) { fillCorner(); send('news'); } if (document.activeElement !== addr) input.focus(); });
  decorate(card); return h('div', { class: 'page hero ' + S.cardPos }, card);
}

// ---------- настройки ----------
let tab = 'themes';
const opt = (name, hint, ctl) => h('div', { class: 'opt' }, h('div', {}, name, hint ? h('div', { class: 'sub' }, hint) : null), ctl);
// Тонкие настройки нужны редко: пока их не меняли, они лежат в конце раздела под кнопкой «Точная настройка»
const RARE = new Set('clock redraw duo warm tabFill tabH gap tileLines tileHover tileIcon tileGap tileCols tileAdd widLive splashSpeed splashHold'.split(' ')), touched = new Set(), fineOpen = new Set();
const usual = k => { const p = k.startsWith('tile') ? TILE_SETS.find(([, o]) => ['tileView', 'tileTint'].every(x => o[x] === S[x]))?.[1] : null; return p && k in p ? p[k] : DEF[k]; };
const rare = (k, row) => { if (RARE.has(k)) { if (S[k] !== usual(k) && !fineOpen.has(tab)) touched.add(k); row.fine = !touched.has(k); } return row; };
const sw = (k, name, hint) => rare(k, opt(name, hint, h('button', { class: 'sw', type: 'button', role: 'switch', 'aria-checked': String(S[k]), 'aria-label': name, onclick: e => { const b = e.currentTarget; set(k, !S[k], true); b.setAttribute('aria-checked', S[k]); } })));
const seg = (k, name, hint, o, again) => rare(k, opt(name, hint, h('div', { class: 'seg gb' }, Object.entries(o).map(([v, l]) => h('button', { type: 'button', class: 'g' + (String(S[k]) === v ? ' on' : ''), 'aria-pressed': String(String(S[k]) === v), onclick: e => { const me = e.currentTarget; set(k, typeof DEF[k] === 'number' ? +v : v, true); if (again) return drawSettings(false); me.parentNode.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b === me); b.setAttribute('aria-pressed', b === me); }); } }, l)))));
const rng = (k, name, hint, min, max, step, f) => { const out = h('output', {}, f(S[k])); return rare(k, opt(name, hint, h('div', { class: 'rng' }, h('input', { type: 'range', min, max, step, value: S[k], 'aria-label': name, oninput: e => { out.textContent = f(+e.target.value); if (k !== 'scale') set(k, +e.target.value, true); }, onchange: e => set(k, +e.target.value, true) }), out))); };
const btn = (t, fn) => h('button', { class: 'btn', type: 'button', onclick: fn }, t);
const px = v => v + ' px', pc = v => v + '%';
const wallCard = id => { const on = picId() === id, b = h('button', { type: 'button', class: 'theme win' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: e => pickWall(id, e) }, h('i'), h('span', {}, picName(id))); b.firstChild.style.backgroundImage = `url("${picUrl(id, '-s')}")`; return b; };
const animeAsk = id => { if ((ANIME.includes(id) || LIVE[id]) && !animePics.has(id) && !animeWait.has(id)) { animeWait.add(id); send('animePic', { name: id, hevc: !!document.createElement('video').canPlayType('video/mp4; codecs="hvc1.1.6.L123.B0"') }); return true; } };
// Ролики качаются по одному: так сеть и TikTok не перегружены, а оборвать можно в любой момент
let liveQueue = [];
const liveNext = () => { while (liveQueue.length) if (animeAsk(liveQueue.shift())) return; };
function liveLoad() {
  const all = Object.keys(LIVE), left = all.filter(id => !animePics.has(id)); if (!left.length) return null;
  return opt('Скачано ' + (all.length - left.length) + ' из ' + all.length, liveQueue.length || left.some(id => animeWait.has(id)) ? 'Скачиваю…' : 'Остальные скачаются, когда выберешь тему. Или забери все сразу, это около ' + left.length * 5 + ' МБ.', liveQueue.length ? btn('Остановить', () => { liveQueue = []; drawSettings(false); }) : btn('Скачать все', () => { liveQueue = left; liveNext(); drawSettings(false); }));
}
function animeLoad() {
  const left = ANIME.filter(id => !animePics.has(id)); if (!left.length) return opt('Фоны аниме-тем', 'Все уже у тебя на компьютере. Картинки взяты с wallhaven.cc, права на них у авторов.');
  return opt('Фоны аниме-тем', animeWait.size ? `Скачиваю, осталось: ${animeWait.size}` : `Фон скачается с wallhaven.cc, когда выберешь тему. Осталось скачать: ${left.length}.`, animeWait.size ? null : btn('Скачать все', () => { left.forEach(animeAsk); drawSettings(false); }));
}
const sub = (t, ic) => h('h3', {}, ic ? icon(ic) : null, t); // подзаголовок внутри раздела
const SECT = {
  themes: ['brush', 'Режим и темы', () => [
    opt('Режим', game() ? 'Тёмный и дерзкий: срезанные углы, обводка с переливом, датчики.' : 'Спокойный, с нарисованными пейзажами.', modeSeg()),
    h('div', { class: 'themes' }, [...(game() ? PLAY : CALM), 'custom'].map(id => themeTile(id))), sub('Аниме', 'spark'), h('div', { class: 'themes' }, ANIME.map(id => themeTile(id))), animeLoad(), sub('Цвета', 'brush'),
    opt('Цвета своей темы', 'Выбери три цвета, и тема сразу их подхватит.', h('div', { class: 'cols' }, [0, 1, 2].map(i => h('input', { type: 'color', value: S.custom[i], 'aria-label': 'Цвет ' + (i + 1), oninput: e => { S.custom[i] = e.target.value; S[game() ? 'gTheme' : 'nTheme'] = 'custom'; set('custom', S.custom, true); }, onchange: () => drawSettings(false) })))),
    game() ? null : sw('customDark', 'Своя тема тёмная', 'Выключи, если цвета светлые, иначе текст будет плохо видно.'),
    opt('Акцентный цвет', S.accent ? 'Свой, не из темы.' : 'Сейчас такой же, как в теме.', h('div', { class: 'cols' }, h('input', { type: 'color', value: S.accent || palette().accent, 'aria-label': 'Акцентный цвет', oninput: e => set('accent', e.target.value, true), onchange: () => drawSettings(false) }), S.accent ? btn('Как в теме', () => set('accent', '')) : null)),
    seg('scheme', 'Тема сайтов', 'Для сайтов, у которых есть и тёмный, и светлый вид.', { dark: 'Тёмная', light: 'Светлая', auto: 'Как в Windows' })]],
  live: ['play', 'Анимированные темы', () => [
    h('p', { class: 'sub' }, 'Вместо картинки играет видео. Оно идёт только на новой вкладке и останавливается, когда ты в другом окне или в игре. В роликах бывают яркие вспышки. Если мешают, прибавь затемнение обоев.'),
    h('div', { class: 'themes' }, Object.keys(LIVE).map(id => themeTile(id))),
    liveLoad(), (([id, l]) => withPic('tiktok', opt(LIVE[themeId()] ? THEMES[id][0] : 'Автор роликов', LIVE[themeId()] ? `Видео: ${l[0]}, TikTok. ` + (animePics.has(id) ? 'Уже у тебя на компьютере.' : animeWait.has(id) ? 'Скачиваю…' : 'Ещё не скачано.') : `${l[0]}, TikTok. Ролик скачается, когда выберешь тему.`, btn('Открыть у автора', () => send('newTab', { url: LIVE[themeId()] ? l[1] : l[1].split('/video/')[0] })))))(LIVE[themeId()] ? [themeId(), LIVE[themeId()]] : Object.entries(LIVE)[0]),
    sw('liveSnd', 'Звук видео', 'Музыка из ролика. Играет только вместе с видео и замолкает, если звук пошёл в другой вкладке.'), rng('liveVol', 'Громкость видео', '', 5, 100, 5, pc),
    S.anim === 'off' ? opt('Анимации выключены', 'Поэтому вместо видео просто кадр из него.', btn('К анимациям', () => { tab = 'motion'; drawSettings(true); })) : sw('fx', 'Живые обои', 'Если выключить, вместо видео будет просто кадр из него.'), sw('liveSmooth', 'Плавность до частоты монитора', 'В ролике 60 кадров в секунду. Если монитор быстрее, видеокарта дорисует недостающие, например до 144. А если не потянет, пойдёт обычное видео.'), rng('dim', 'Затемнение обоев', '', 0, 70, 5, pc)]],
  walls: ['image', 'Обои', () => [
    opt('Своя картинка', S.pic === 'own' ? 'Сейчас стоит твоя картинка.' : 'JPG, PNG, WEBP или GIF.', h('div', { class: 'btns' }, btn('Выбрать файл', () => send('wall')), S.pic === 'own' ? btn('Вернуть обои темы', e => pickWall(picOf(themeId()), e)) : S.own ? btn('Вернуть мою', e => pickWall('own', e)) : null)), rng('dim', 'Затемнение обоев', '', 0, 70, 5, pc),
    sw('wallCols', 'Цвета под обои', 'Панели, кнопки и обводка подстроятся под твою картинку. Выключи, если хочешь оставить цвета темы.'),
    sub('Рисованные', 'brush'), h('div', { class: 'themes' }, CALM.map(wallCard)), sub('Аниме', 'spark'), h('div', { class: 'themes' }, ANIME.map(wallCard)), sub('Анимированные', 'play'), h('div', { class: 'themes' }, Object.keys(LIVE).map(wallCard)), sub('Игровые', 'game'), h('div', { class: 'themes' }, PLAY.map(id => wallCard(GAMES[id][5])))]],
  look: ['layout', 'Панели', () => [
    sub('Вкладки', 'side'), seg('tabsPos', 'Где стоят вкладки', '', { left: 'Слева', right: 'Справа', top: 'Сверху' }, true), sw(S.tabsPos === 'top' ? 'tabIcons' : 'compact', 'Только значки вкладок', 'Название и крестик появятся, если навести мышь. Закрыть можно и двойным щелчком.'),
    S.tabsPos === 'top' ? null : rng('sideW', 'Ширина панели вкладок', '', 170, 340, 2, px), sw('railMarks', 'Закладки на боковой линии', 'Значки закладок встанут под твоими сайтами.'),
    sub('Размер и вид', 'type'), rng('scale', 'Размер интерфейса', '', 85, 130, 5, pc), seg('font', 'Шрифт заголовков и часов', '', Object.fromEntries(Object.entries(FONTS).map(([k, f]) => [k, f[0]]))),
    rng('veil', 'Плотность панелей', 'Чем меньше, тем лучше видно обои.', 20, 100, 2, pc), sw('duo', 'Двухцветные значки', 'Одна линия обычная, вторая в цвет темы.'),
    sub('Кнопки и датчики', 'gauge'), opt('Верхняя панель', 'Фон, узор, кнопки и адресная строка теперь в своём разделе.', btn('Настроить', () => goTo('top'))), sw('btnMode', 'Кнопка режима вверху', ''), sw('btnPerf', 'Кнопка нагрузки вверху', ''), sw('btnDl', 'Кнопка загрузок вверху', ''), sw('hud', 'Датчики в Game-режиме', 'Процессор и память прямо под списком вкладок.')]],
  forms: ['shape', 'Формы', () => formSect()], line: ['frame', 'Обводка', () => lineSect()],
  motion: ['spark', 'Анимации', () => [
    seg('anim', 'Анимации', '', { full: 'Полные', calm: 'Спокойные', off: 'Выключены' }), rng('speed', 'Скорость', '', 50, 200, 10, pc),
    seg('hover', 'При наведении', 'При перетекании подсветка плавно скользит от кнопки к кнопке.', { glide: 'Перетекание', draw: 'Обводка', simple: 'Простая' }), sw('redraw', 'Значки рисуются заново', 'Наводишь мышь, и значок прорисовывается, как кистью.'),
    sw('fx', 'Живые обои', 'Падают лепестки, качается вода, крутится луч маяка: у каждой картинки что-то своё. Когда ты в другом окне, всё замирает.')]],
  home: ['home', 'Стартовая', () => [
    sub('Запуск и поиск', 'search'), seg('startup', 'При запуске', '', { restore: 'Прошлые вкладки', new: 'Новая вкладка' }), seg('engine', 'Поиск', '', picNames({ google: 'google', yandex: 'yandex', duck: 'duck', bing: 'bing' }, ENGINES)),
    sub('Логотип и карточка', 'home'), seg('logo', 'Логотип TenseiM', '', { line: 'Линии', bold: 'Плотный', thin: 'Тонкий', none: 'Без логотипа' }), seg('clock', 'Часы в карточке', 'К виджетам в углах не относятся.', { digits: 'Цифры', ring: 'Кольцо', none: 'Без часов' }), opt('Своя надпись', 'Ник или любая фраза под логотипом.', h('input', { class: 'field short', type: 'text', maxLength: 40, value: S.greet, placeholder: 'Пусто', 'aria-label': 'Своя надпись', oninput: e => set('greet', e.target.value, true) })),
    sw('card', 'Стеклянная карточка', 'Без неё часы и поиск лежат прямо на обоях.'), rng('glass', 'Плотность карточки', '', 10, 95, 5, pc), seg('cardPos', 'Положение', '', { left: 'Слева', center: 'По центру', right: 'Справа' }), rng('cardW', 'Ширина карточки', '', 380, 860, 20, px),
    sub('Игры', 'game'), withPic(['epic', 'steam'], sw('corner', 'Игровой уголок', 'Раздачи, скидки и новинки под плитками. Обновляются раз в три часа, данные берём у Epic Games, Steam и GamerPower. Цены для страны из настроек Windows.')), ...splashSect()]],
  widget: ['clock', 'Виджеты', () => widSect()],
  speed: ['gauge', 'Скорость', () => [
    sub('Память', 'gauge'), seg('saver', 'Экономия памяти', 'Сильная: фоновая вкладка засыпает через полминуты, а через 3 минуты уходит из памяти. Две последние остаются наготове. Обычная: засыпает через 3 минуты, уходит через 15. Пока ты в другой программе, память отдают и открытая страница, и видео на обоях. Место на странице не потеряется, а вкладки со звуком, недописанным текстом и закреплённые из памяти не уйдут.', { max: 'Сильная', mid: 'Обычная', off: 'Выключена' }),
    seg('memLimit', 'Лимит памяти', 'Сколько памяти можно браузеру вместе со всеми вкладками. Когда она заканчивается, первыми уходят вкладки, которые давно не открывались. Но один очень тяжёлый сайт может занять и больше.', { 512: '512 МБ', 768: '768 МБ', 1024: '1 ГБ', 2048: '2 ГБ', 4096: '4 ГБ', 0: 'Нет' }),
    sub('Игры', 'game'), sw('gameGuard', 'Не мешать играм', 'Когда игра открыта на весь экран, фоновые вкладки уходят из памяти, а процессор достаётся ей. Музыка и видео поверх окон играют дальше.'),
    sw('warm', 'Быстрое открытие вкладок', 'Одна пустая вкладка всегда ждёт наготове. Памяти берёт немного.'),
    opt('Перед игрой', 'Сразу убирает фоновые вкладки из памяти. Закреплённые, приватные и с недописанным текстом просто уснут, а те, где играет звук, продолжат работать.', btn('Освободить память', () => send('sleepAll')))]],
  priv: ['shield', 'Приватность', () => [
    sub('Реклама и слежка', 'shield'), sw('shield', 'Блокировать рекламу и счётчики', 'Работают сразу двое: свой блокировщик и uBlock Origin Lite. Убирают рекламу на сайтах и в видео YouTube, баннеры и записи с пометкой «Реклама». Если какой-то сайт из-за этого сломался, отключи блокировку на нём щитом в адресной строке.'), shieldList(), seg('tracking', 'Защита от слежки', 'Строгая иногда ломает сайты.', { basic: 'Базовая', balanced: 'Обычная', strict: 'Строгая' }),
    sw('popups', 'Блокировать всплывающие окна', ''), S.popups && S.popOk.length ? opt('Сайты, которым окна разрешены', 'Нажми на сайт, и его окна снова будут блокироваться.', h('div', { class: 'chips' }, S.popOk.map(d => h('button', { type: 'button', class: 'chip', onclick: () => set('popOk', S.popOk.filter(x => x !== d)) }, d, icon('x'))))) : null,
    sub('Соединение', 'lock'), sw('httpsOnly', 'Только защищённое соединение', 'Если сайт не умеет шифровать, TenseiM сначала спросит. Роутер и домашняя сеть открываются как обычно.'),
    withPic('tor', sw('vpnBtn', 'Кнопка VPN', 'Бесплатный, через сеть Tor. Нажимаешь одну кнопку и выбираешь страну. Работает для всех вкладок, а остальные программы выходят в интернет как раньше.')),
    sub('Пароли и формы', 'key'), opt('Сохранённые пароли', 'Посмотреть, найти, добавить или перенести из другого браузера.', btn('Открыть', () => passGo())), sw('autofill', 'Запоминать данные форм', 'Имена, адреса и всё такое.'),
    sub('Очистка', 'trash'), opt('Очистить', 'Вернуть удалённое нельзя. Вместе с историей пропадут список загрузок, круг перерождений и карточки серий, но сами файлы останутся. Если очистить cookie, на сайтах придётся войти заново. ' + wipeEcho(), h('div', { class: 'btns' }, wipe('Историю', { history: true }), wipe('Кэш', { cache: true }), wipe('Cookie', { cookies: true }))),
    opt('Удалить сохранённое', 'Пароли от сайтов и то, что браузер подставлял в поля: имена, адреса, почту.', h('div', { class: 'btns' }, wipe('Пароли', { words: true }), wipe('Данные форм', { forms: true }))),
    opt('Разрешения сайтов', 'Камера, микрофон, уведомления и то, где ты находишься. После сброса сайты спросят снова.', wipe('Сбросить', { perms: true }))]],
  ext: ['puzzle', 'Расширения', () => extSect()],
  import: ['copy', 'Перенос данных', () => importSect()],
  keys: ['keys', 'Клавиши', () => [['Вкладки', [['Ctrl+T', 'Новая вкладка'], ['Ctrl+Shift+N', 'Приватная вкладка'], ['Ctrl+W', 'Закрыть вкладку'], ['Ctrl+Shift+T', 'Вернуть закрытую вкладку'], ['Ctrl+Shift+H', 'Круг перерождений'], ['Ctrl+Tab', 'Следующая вкладка'], ['Ctrl+1 … 9', 'Вкладка по номеру'], ['Ctrl+Shift+B', 'Свернуть панель вкладок']], 'side'],
    ['Поиск и страница', [['Ctrl+L', 'Адресная строка'], ['Ctrl+K', 'Поиск по всему'], ['Ctrl+F', 'Найти на странице'], ['Ctrl+D', 'Добавить в закладки'], ['Ctrl+Shift+S', 'Снимок части страницы']], 'search'],
    ['Окна', [['Ctrl+Shift+E', 'Два сайта рядом'], ['Ctrl+Shift+M', 'Боковое окно'], ['F11', 'На весь экран'], ['Esc', 'Выйти из полного экрана']], 'split'],
    ['Разделы и данные', [['Ctrl+H', 'История'], ['Ctrl+J', 'Загрузки'], ['Ctrl+,', 'Настройки'], ['Ctrl+Shift+Delete', 'Очистить данные']], 'folder']].flatMap(([t, l, ic]) => [sub(t, ic), ...l.map(([k, n]) => opt(n, '', keyCaps(k)))])],
  about: ['info', 'О браузере', () => aboutSect(opt('Сбросить настройки', 'Темы, вид, поисковик, запуск, экономия памяти и приватность станут как в первый день. Закладки, история, пароли, твои сайты, миры, заметка и боковые приложения никуда не денутся.', h('div', {}, twice('Сбросить', () => { const keep = {}; for (const k of ['own', 'lives', 'seen', 'sites', 'note', 'dockApps', 'dockLast', 'shieldOff', 'hello', 'worlds', 'rankSeen']) if (k in S) keep[k] = S[k]; S = { ...DEF, custom: [...DEF.custom], ...keep }; restyle(); }))))]
};
function twice(t, fn) { let armed = 0; const b = btn(t, () => { if (armed) { clearTimeout(armed); armed = 0; delete b.dataset.armed; b.textContent = t; fn(); } else { b.textContent = 'Точно?'; b.dataset.armed = 1; armed = setTimeout(() => { armed = 0; delete b.dataset.armed; b.textContent = t; }, 3000); } }); return b; }
// Раздел рисуется заново, а клавиатура остаётся на том же месте
const FOCUSABLE = 'button,input,select,textarea,[tabindex]';
function keepFocus(box, draw) {
  const a = document.activeElement, inside = a && a !== box && box.contains(a), all = inside ? [...box.querySelectorAll(FOCUSABLE)] : [], i = all.indexOf(a), name = e => e.id || e.getAttribute('aria-label') || e.textContent; draw(); if (!inside) return;
  const now = [...box.querySelectorAll(FOCUSABLE)], want = name(a), same = now.map((e, n) => [e, Math.abs(n - i)]).filter(([e]) => e.tagName === a.tagName && name(e) === want).sort((x, y) => x[1] - y[1])[0]; (same ? same[0] : now[Math.min(i, now.length - 1)])?.focus({ preventScroll: true });
}
const wipeEcho = () => syn.on && syn.hist ? 'Синхронизация включена, поэтому история пропадёт на всех твоих компьютерах.' : '';
function wipe(t, o) { if (o.perms) return twice(t, () => { send('clear', o); if (S.popOk.length) set('popOk', []); }); return twice(t, () => { send('clear', o); if (o.history) { top8 = []; wipeFavs(); } }); }
let fineWas = ''; // точная настройка уже раскрыта: второй раз не выезжает
// Страница и меню разделов остаются на месте, меняется только содержимое. Иначе сквозь новую страницу мелькают обои.
const NAVS = [['Оформление', ['themes', 'live', 'walls', 'look', 'forms', 'line', 'motion']], ['Главный экран', ['home', 'tiles', 'widget']], ['Работа браузера', ['lang', 'speed', 'tools', 'ext', 'sound', 'keys']], ['Приватность и данные', ['priv', 'pass', 'who', 'import']], ['', ['about']]];
function drawSettings(fresh) {
  const [ic, name, make] = SECT[tab] || SECT.themes, all = make().filter(Boolean), say = TAB_SAY[tab] || (all[0]?.matches('p.sub') ? all.shift().textContent : ''), fine = all.filter(e => e.fine), open = fineOpen.has(tab), kids = all.filter(e => !e.fine); let page = document.querySelector('.page.set');
  const cards = setCards(kids, fresh); if (fine.length) cards.push(h('div', { class: 'fine' }, h('button', { type: 'button', class: 'more', 'aria-expanded': String(open), onclick: () => { open ? fineOpen.delete(tab) : fineOpen.add(tab); drawSettings(false); } }, icon('gear'), open ? 'Скрыть точную настройку' : 'Точная настройка'), open ? h('section', { class: 'grp wide' + (fineWas === tab ? ' calm' : '') }, fine) : null)); fineWas = open ? tab : '';
  if (!page) {
    page = h('div', { class: 'page sheet set' }, h('nav', { class: 'gb', 'aria-label': 'Разделы настроек' }, h('div', { class: 'nhead' }, brandPic('tenseim'), h('h1', {}, 'Настройки')), setFinder(), NAVS.flatMap(([t, l]) => [h('div', { class: 'ngroup' }, h('span', {}, t)), ...l.map(k => { const [ic, n] = SECT[k]; return h('button', { type: 'button', class: 'g', 'data-k': k, title: n, onclick: () => { if (tab === k) return; tab = k; drawSettings(true); } }, icon(ic), h('span', {}, n)); })])), h('div', { class: 'body' }));
    $('stage').replaceChildren(page);
  }
  page.querySelectorAll('nav [data-k]').forEach(b => { const on = b.dataset.k === tab; b.classList.toggle('on', on); if (on && fresh !== undefined) b.scrollIntoView({ block: 'nearest' }); });
  const body = page.lastChild, y = body.scrollTop; keepFocus(body, () => body.replaceChildren(setHero(page, ic, name, say), ...cards)); body.scrollTop = fresh ? 0 : y; goFlash();
  if (fresh && S.anim === 'full') cards.flatMap(c => c.matches('.cols2') ? [...c.children].flatMap(x => [...x.children]) : c).slice(0, 8).forEach((k, i) => k.animate([{ transform: 'translateY(8px)' }, { transform: 'none' }], { duration: 220, delay: i * 10, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
}