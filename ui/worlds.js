'use strict';
// Миры, код темы, гайд поверх игры и связь с Crowtone.

const clone = o => JSON.parse(JSON.stringify(o));

// ---------- миры: у каждого свои вкладки, тема и обои ----------
let worldNow = 'main', worldBusy = false;
const LOOK = ['mode', 'nTheme', 'gTheme', 'custom', 'customDark', 'accent', 'pic', 'own', 'dim', 'looks', 'wallCols', 'veil', 'glass'], lookNow = () => clone(Object.fromEntries(LOOK.map(k => [k, S[k]])));
const WPICS = ['home', 'game', 'book', 'film', 'world', 'spark', 'sound', 'star', 'moon', 'code', 'chat', 'brush'];
const WSETS = [['Игры', 'game', { mode: 'game', gTheme: 'neon', pic: '', accent: '' }], ['Учёба', 'book', { mode: 'normal', nTheme: 'lake', pic: '', accent: '' }], ['Аниме', 'film', { mode: 'normal', nTheme: 'mage', pic: '', accent: '' }]];
const worldName = w => w.name || (w.id === 'main' ? 'Основной' : 'Без имени');
function worldList() { // главный мир есть всегда; мир, о котором помнят только вкладки, тоже показываем, чтобы они не потерялись
  const l = S.worlds.filter(w => w && typeof w.id === 'string' && /^[\w-]{1,40}$/.test(w.id)); if (!l.some(w => w.id === 'main')) l.unshift({ id: 'main', name: '', pic: 'home' });
  for (const id of [worldNow, ...Object.keys(T.worlds || {})]) if (!l.some(w => w.id === id)) l.push({ id, name: '', pic: 'world' }); return l;
}
const worldIcon = w => ICONS[w.pic] ? w.pic : 'world', lookOf = w => w.id === worldNow ? lookNow() : { ...lookNow(), ...(w.look || {}) };
const lookPic = l => l.pic || (l.mode === 'game' ? GAMES[l.gTheme]?.[5] || (THEMES[l.gTheme] ? l.gTheme : 'city') : THEMES[l.nTheme] ? l.nTheme : 'forest');
const lookUrl = l => { const id = lookPic(l); if (id !== 'own') return picUrl(id, '-s'); return `https://wall.tenseim.invalid/${encodeURIComponent(l.own)}`; };
const saveWorlds = l => set('worlds', l, true);
async function goWorld(id, ev) {
  if (id === worldNow || worldBusy) return; worldBusy = true; closePop();
  try {
    const l = clone(worldList()), from = l.find(w => w.id === worldNow), to = l.find(w => w.id === id); if (!to) return; from.look = lookNow(); const look = { ...lookNow(), ...(to.look || {}) };
    const p = lookPic(look); if (animeAsk(p)) toast((LIVE[p] ? 'Скачиваю видео «' : 'Скачиваю фон «') + THEMES[p][0] + '»'); await Promise.race([preload(p === 'own' ? lookUrl(look) : picUrl(p)), new Promise(r => setTimeout(r, 900))]);
    worldNow = id; S.worlds = l; send('world', { act: 'go', to: id });
    await morph('ink', () => { Object.assign(S, look); restyle(); drawWorld(); }, ev); toast(worldName(to)); if (cur()?.url === 'tensei:settings') drawSettings(false);
  } finally { worldBusy = false; }
}
function addWorld(name, pic, look, ev, go) {
  const l = clone(worldList()), id = 'w' + Date.now().toString(36); if (l.length >= 12) { toast('Больше двенадцати миров не поместится'); return; } l.push({ id, name, pic, look: { ...lookNow(), ...look } }); saveWorlds(l); if (go) goWorld(id, ev); else if (cur()?.url === 'tensei:settings') drawSettings(false);
}
function dropWorld(id) { // вкладки удалённого мира уходят в круг перерождений
  saveWorlds(worldList().filter(w => w.id !== id)); if (T.worlds) delete T.worlds[id]; send('world', { act: 'drop', to: id }); drawSettings(false); toast('Мир удалён, а его вкладки лежат в круге перерождений');
}
const bWorld = ib('world', 'Миры', () => worldPop(), { 'data-pop': 1, id: 'bWorld' }); bMode.after(bWorld);
function drawWorld() { const w = worldList().find(x => x.id === worldNow); bWorld.title = 'Мир: ' + worldName(w); bWorld.setAttribute('aria-label', bWorld.title); bWorld.hidden = !S.btnWorld; }
const worldTabs = id => plural(T.worlds?.[id] || 0, 'вкладка', 'вкладки', 'вкладок');
function worldPop() {
  const l = worldList(), free = WSETS.filter(([n]) => !l.some(w => w.name === n));
  const row1 = w => { const pic = h('i', { class: 'wpic' }, icon(worldIcon(w))); pic.style.backgroundImage = `linear-gradient(rgba(0,0,0,.3),rgba(0,0,0,.3)),url("${lookUrl(lookOf(w))}")`; return h('button', { type: 'button', class: 'wrow g' + (w.id === worldNow ? ' on' : ''), 'aria-pressed': String(w.id === worldNow), onclick: e => w.id === worldNow ? closePop() : goWorld(w.id, e) }, pic, h('span', {}, h('b', {}, worldName(w)), h('small', {}, w.id === worldNow ? 'Ты здесь' : worldTabs(w.id)))); };
  if (!openPop('world', under(bWorld, popW()), popW(), [h('div', { class: 'qh' }, h('b', {}, 'Миры')), h('div', { class: 'wlist' }, l.map(row1)), h('p', { class: 'sub wsay' }, 'У каждого мира свои вкладки, тема и обои.'),
    ...(free.length ? [h('div', { class: 'wnew' }, free.map(([n, p, look]) => h('button', { type: 'button', class: 'chip', onclick: e => { closePop(); addWorld(n, p, look, e, true); } }, icon(p), n)))] : []), item('plus', 'Новый мир с этой темой', () => addWorld('Мир ' + (l.length + 1), 'world', {}, null, true)), item('gear', 'Настроить миры', () => goTo('worlds'))], 'worlds')) return; bWorld.classList.add('on');
}
const worldSect = () => {
  const l = worldList(), edit = (id, o) => { const all = clone(worldList()); Object.assign(all.find(w => w.id === id), o); saveWorlds(all); drawWorld(); }, free = WSETS.filter(([n]) => !l.some(w => w.name === n));
  return [sub('Твои миры', 'world'), h('div', { class: 'wcards' }, l.map(w => {
    const pic = h('i', { class: 'wbig' }, icon(worldIcon(w))); pic.style.backgroundImage = `linear-gradient(rgba(0,0,0,.25),rgba(0,0,0,.45)),url("${lookUrl(lookOf(w))}")`;
    return h('article', { class: 'wcard' + (w.id === worldNow ? ' on' : '') }, pic, h('input', { class: 'field', type: 'text', maxLength: 24, value: w.name, placeholder: worldName({ ...w, name: '' }), 'aria-label': 'Название мира', onchange: e => edit(w.id, { name: e.target.value.trim() }) }),
      h('div', { class: 'wics', role: 'group', 'aria-label': 'Значок мира' }, WPICS.map(p => h('button', { type: 'button', class: 'ib' + (worldIcon(w) === p ? ' on' : ''), 'aria-pressed': String(worldIcon(w) === p), 'aria-label': 'Значок', onclick: () => { edit(w.id, { pic: p }); drawSettings(false); } }, icon(p)))),
      h('footer', {}, h('small', {}, w.id === worldNow ? 'Ты здесь' : worldTabs(w.id)), h('div', { class: 'btns' }, w.id === worldNow ? null : btn('Перейти', e => goWorld(w.id, e)), w.id === 'main' || w.id === worldNow ? null : twice('Удалить', () => dropWorld(w.id)))));
  })), sub('Новый мир', 'plus'), opt('Готовые', free.length ? 'Тему и значок потом можно поменять.' : 'Все готовые уже добавлены.', h('div', { class: 'btns' }, free.map(([n, p, look]) => btn(n, () => addWorld(n, p, look))))), opt('Свой', 'Начнётся с той темы, которая стоит сейчас.', btn('Добавить', () => addWorld('Мир ' + (l.length + 1), 'world', {}))),
  sub('Как это работает', 'info'), opt('Оформление запоминается само', 'Поменяй тему или обои внутри мира, и они останутся только в нём.', null), opt('Вкладки не теряются', 'Вкладки другого мира ждут и не занимают память. Музыка и приватные вкладки переходят вместе с тобой.', null), sw('btnWorld', 'Кнопка миров вверху', '')];
};
SECT.worlds = ['world', 'Миры', worldSect]; NAVS[1][1].splice(0, 0, 'worlds');
ON.world = m => { worldNow = m.id; drawWorld(); };

// ---------- код темы ----------
// Порядок менять нельзя, новое дописывать в конец: по нему читаются уже отправленные коды. Рядом с каждой настройкой то, что в ней бывает.
const HEX6 = /^#[0-9a-f]{6}$/i, oneOf = o => Array.isArray(o) ? o : Object.keys(o), shp = () => ['auto', ...Object.keys(SHAPES)], pan = () => ['auto', ...Object.keys(PANELS)];
const SHARE = [['mode', ['normal', 'game']], ['nTheme', () => [...Object.keys(THEMES), 'custom']], ['gTheme', () => [...Object.keys(GAMES), ...Object.keys(THEMES), 'custom']], ['custom', v => Array.isArray(v) && v.length === 3 && v.every(x => HEX6.test(x))], ['customDark'], ['accent', v => v === '' || HEX6.test(v)],
  ['pic', () => ['', ...Object.keys(THEMES), ...Object.values(GAMES).map(g => g[5])]], ['dim', [0, 70]], ['veil', [20, 100]], ['glass', [10, 95]], ['edge', [0, 10]], ['radius', [0, 40]], ['font', FONTS], ['logo', ['line', 'bold', 'thin', 'none']], ['hover', ['glide', 'draw', 'simple']], ['card'], ['cardPos', ['left', 'center', 'right']], ['cardW', [380, 860]], ['duo'], ['barArt'], ['wins', ['capsule', 'lights', 'plain']], ['wallCols'],
  ...['fTab', 'fBtn', 'fIcon'].map(k => [k, shp]), ['fPanel', pan], ...['nTab', 'nBtn', 'nIcon'].map(k => [k, shp]), ['nPanel', pan], ['fTile', shp], ['nTile', shp], ['lineKind', LINES], ['line', ['auto', 'solid', 'grad', 'anim']], ['lineStyle', ['flow', 'comet', 'dash', 'pulse', 'rain']], ['lineAng', [0, 360]], ['lineTime', [3, 24]], ['lineDir', ['cw', 'ccw']], ['lineLen', [5, 90]], ['lineCount', [1, 12]], ['lineBase', [0, 80]], ['lineEase'], ['lineAll'],
  ['wid', () => [...Object.keys(WID), 'none']], ['widPos', WPOS], ['wid2', () => [...Object.keys(WID), 'none']], ['wid2Pos', WPOS], ['widSize', [70, 170]], ['widSkin', ['plain', 'glass', 'dark', 'line', 'glow']], ['widColor', ['theme', 'second', 'grad', 'white', 'own']], ['widOwn', v => HEX6.test(v)], ['widFont', () => ['theme', ...Object.keys(FONTS)]], ['widFx', FX],
  ['tileView', ['icon', 'plate', 'card', 'text']], ['tileTint', ['theme', 'many', 'own', 'none']], ['tileOwn', v => HEX6.test(v)], ['tileHover', ['ring', 'lift', 'fill', 'none']], ['tileSize', [60, 180]], ['tileIcon', [30, 100]], ['tileGap', [0, 32]], ['tileCols', [0, 10]]];
const LINE_AT = 99; // свои цвета обводки
function shareOk([k, o], v) {
  if (typeof DEF[k] === 'boolean') return typeof v === 'boolean'; if (typeof DEF[k] === 'number') return Number.isFinite(v) && v >= o[0] && v <= o[1];
  if (typeof o === 'function' && o.length) return o(v); return typeof v === 'string' && oneOf(typeof o === 'function' ? o() : o).includes(v);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const press = async (u, S1) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new S1('deflate-raw'))).arrayBuffer());
async function themeCode() {
  const other = game() ? ['nTheme', 'nTab', 'nBtn', 'nIcon', 'nPanel', 'nTile'] : ['gTheme', 'fTab', 'fBtn', 'fIcon', 'fPanel', 'fTile'], own = themeId() !== 'custom', rows = [];
  SHARE.forEach(([k, o], i) => { let v = S[k]; if (k === 'pic' && v === 'own') v = ''; if (other.includes(k) || own && ['custom', 'customDark'].includes(k) || same(v, DEF[k]) || !shareOk([k, o], v)) return; rows.push([i, v === true ? 1 : v === false ? 0 : v]); });
  if (lineOwn().some(Boolean)) rows.push([LINE_AT, lineOwn()]);
  const raw = new TextEncoder().encode(JSON.stringify(rows)), z = await press(raw, CompressionStream); return z.length < raw.length ? 'TM2' + b64(z) : 'TM1' + b64(raw);
}
async function readCode(s) { // чужой код проверяем по одному значению: что не подходит, просто пропускаем
  const m = /TM([12])([\w-]{2,4000})/.exec(s.replace(/\s+/g, '')); if (!m) return null;
  try {
    let u = un64(m[2]); if (m[1] === '2') { u = await press(u, DecompressionStream); if (u.length > 20000) return null; } const rows = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(u)), o = {}; if (!Array.isArray(rows)) return null; let line = null;
    for (const r of rows) { if (!Array.isArray(r)) return null; let [i, v] = r; if (i === LINE_AT) { if (Array.isArray(v) && v.length <= 3 && v.every(x => x === '' || HEX6.test(x))) line = v; continue; } const row2 = SHARE[i]; if (!row2) continue; if (typeof DEF[row2[0]] === 'boolean') v = v === 1; if (shareOk(row2, v)) o[row2[0]] = v; }
    return rows.length && !line && !Object.keys(o).length ? null : { o, line };
  } catch { return null; }
}
let codeWas = null, codeText = '';
async function useCode(s) {
  const c = await readCode(s); if (!c) { toast('Код не подошёл. Проверь, что он скопирован целиком'); return; }
  const was = {}; for (const [k] of SHARE) was[k] = clone(S[k]); was.lineBy = clone(S.lineBy); codeWas = was; const keep = { ...clone(S) }, next = {}, g = (c.o.mode || DEF.mode) === 'game'; for (const [k] of SHARE) next[k] = clone(k in c.o ? c.o[k] : DEF[k]);
  for (const k of g ? ['nTheme', 'nTab', 'nBtn', 'nIcon', 'nPanel', 'nTile'] : ['gTheme', 'fTab', 'fBtn', 'fIcon', 'fPanel', 'fTile']) next[k] = keep[k]; if (next[g ? 'gTheme' : 'nTheme'] !== 'custom') { next.custom = keep.custom; next.customDark = keep.customDark; }
  const id = lookPic({ ...next, own: '' }); animeAsk(id); await preload(picUrl(id));
  await morph('ink', () => { Object.assign(S, next); if (c.line) S.lineBy = { ...S.lineBy, [lineKey()]: c.line }; else if (S.lineBy[lineKey()]) { S.lineBy = { ...S.lineBy }; delete S.lineBy[lineKey()]; } restyle(); }); codeText = ''; if (cur()?.url === 'tensei:settings') drawSettings(false); toast('Оформление поменялось', 'Вернуть как было', codeBack);
}
function codeBack() { if (!codeWas) return; const w = codeWas; codeWas = null; morph('ink', () => { Object.assign(S, w); restyle(); }).then(() => { if (cur()?.url === 'tensei:settings') drawSettings(false); }); }
const codeRows = () => { const inp = h('input', { class: 'field code', type: 'text', spellcheck: false, value: codeText, placeholder: 'TM…', 'aria-label': 'Код темы', oninput: e => { codeText = e.target.value; }, onkeydown: e => { if (e.key === 'Enter' && codeText.trim()) useCode(codeText); } });
  return [sub('Код темы', 'copy'), opt('Поделиться своим видом', 'Тема, цвета, формы, обводка и виджеты одной строкой. Отправь её другу. Своя картинка на обоях в код не войдёт.', btn('Скопировать код', async () => { if (await copyText(await themeCode()) !== false) toast('Код скопирован. Отправь его другу'); })), opt('Поставить чужой', 'Вставь код. Закладки, сайты и всё остальное не изменится.', h('div', { class: 'btns codes' }, inp, btn('Поставить', () => codeText.trim() ? useCode(codeText) : inp.focus()))), codeWas ? opt('Вернуть, как было до кода', '', btn('Вернуть', codeBack)) : null]; };
{ const was = SECT.themes[2]; SECT.themes[2] = () => [...was(), ...codeRows()]; }

// ---------- гайд поверх игры ----------
let guideOn = false, guideShown = false; const GKEYS = { ctrl: 'Ctrl+Shift+G', alt: 'Alt+G', f8: 'F8', ins: 'Insert' };
ON.guide = m => { guideOn = m.on; guideShown = m.shown; redrawTab('tools'); };
const guideGo = () => { if (guideOn && internal(cur())) return send('guide', { act: 'turn' }); send('guide', { act: 'open' }); if (!internal(cur()) && !cur().priv) toast('Гайд открыт поверх окон. Спрятать и вернуть: ' + GKEYS[S.guideKey]); };
{ const was = SECT.tools[2]; SECT.tools[2] = () => [...was(), sub('Гайд поверх игры', 'book'), opt('Сайт в маленьком окне', 'Открой сайт или видео и нажми «Гайд поверх игры» в меню. Окно ляжет поверх всего, его можно двигать, растягивать и делать прозрачнее. Игре нужен режим «в окне без рамки»: в настоящем полноэкранном окно может быть не видно.', guideOn ? h('div', { class: 'btns' }, btn(guideShown ? 'Спрятать' : 'Показать', () => send('guide', { act: 'turn' })), btn('Закрыть', () => send('guide', { act: 'close' }))) : null),
  opt('Клавиша гайда', 'Прячет и возвращает окно прямо в игре. Работает, только пока гайд открыт.', h('div', { class: 'seg gb' }, Object.entries(GKEYS).map(([k, n]) => h('button', { type: 'button', class: 'g' + (S.guideKey === k ? ' on' : ''), 'aria-pressed': String(S.guideKey === k), onclick: () => { set('guideKey', k); setTimeout(() => send('guide', { act: 'key' }), 400); } }, n)))),
  sub('Плеер Crowtone', 'sound'), sw('crow', 'Показывать, что играет', 'Обложка, название и кнопки прямо под вкладками. Появляются, когда в Crowtone включена музыка.'), sw('crowCols', 'Цвета под трек', 'Панели и кнопки браузера берут цвета с обложки. Когда музыка кончится, вернутся цвета темы.')]; }

// ---------- Crowtone ----------
let crow = { on: false }, crowPal = null, crowT = 0, crowSeen = '';
const crowBox = h('section', { id: 'crow', 'aria-label': 'Плеер Crowtone', hidden: true }), bCrow = ib('sound', 'Плеер Crowtone', () => crowPop(bCrow), { 'data-pop': 1, id: 'bCrow', hidden: true });
$('hud').before(crowBox); bMode.before(bCrow);
const crowBtn = (ic, name, act) => ib(ic, name, e => { e.stopPropagation(); send('crow', { act }); });
const crowPic = () => crow.pic ? h('img', { src: crow.pic, alt: '', draggable: false }) : h('span', { class: 'nocov' }, brand('crowtone'));
const crowAt = () => crow.play ? Math.min(crow.all, crow.at + (Date.now() - crow.got) / 1000) : crow.at;
function crowBar() { const k = crow.all ? crowAt() / crow.all : 0; document.querySelectorAll('.cbar b').forEach(b => { b.style.width = k * 100 + '%'; }); document.querySelectorAll('.ctime').forEach(e => { put(e, mmssLong(crowAt()) + ' / ' + mmssLong(crow.all)); }); }
function crowRun() { clearInterval(crowT); crowT = 0; if (crow.on && crow.play && focused) crowT = setInterval(crowBar, 1000); crowBar(); }
function crowDraw() {
  const top = S.tabsPos === 'top'; crowBox.hidden = !crow.on || top; bCrow.hidden = !crow.on || !top; if (!crow.on) { if (popKey === 'crow') closePop(); crowRun(); return; }
  const sig = [crow.title, crow.artist, crow.play, (crow.pic || '').length, (crow.pic || '').slice(-24), top].join('|');
  if (sig !== crowSeen) {
    crowSeen = sig; bCrow.replaceChildren(crowPic()); bCrow.title = crow.title + (crow.artist ? ' · ' + crow.artist : '');
    crowBox.replaceChildren(h('button', { type: 'button', class: 'ccov', title: crow.title + (crow.artist ? '\n' + crow.artist : ''), 'aria-label': 'Плеер Crowtone', 'data-pop': 1, onclick: e => crowPop(e.currentTarget) }, crowPic()), h('div', { class: 'ctxt' }, h('b', { title: crow.title }, crow.title), h('small', {}, crow.artist)), h('div', { class: 'cbtn' }, crowBtn('prev', 'Предыдущий трек', 'prev'), crowBtn(crow.play ? 'pause' : 'play', crow.play ? 'Пауза' : 'Играть', 'play'), crowBtn('next', 'Следующий трек', 'next')), h('i', { class: 'cbar' }, h('b')));
    if (popKey === 'crow') crowFill(pop);
  }
  for (const e of [crowBox, bCrow]) (crowPal || palette().c).slice(0, 2).forEach((c, i) => e.style.setProperty('--p' + (i + 1), c)); crowRun();
}
function crowFill(all) {
  const p = all.querySelector('.cpop'); p.replaceChildren(h('div', { class: 'cbig' }, crowPic()), h('div', { class: 'cinfo' }, h('b', {}, crow.title), h('small', {}, crow.artist)), h('i', { class: 'cbar' }, h('b')), h('small', { class: 'ctime' }), h('div', { class: 'cbtn' }, crowBtn('prev', 'Предыдущий трек', 'prev'), crowBtn(crow.play ? 'pause' : 'play', crow.play ? 'Пауза' : 'Играть', 'play'), crowBtn('next', 'Следующий трек', 'next')),
    opt('Цвета под трек', '', h('button', { class: 'sw', type: 'button', role: 'switch', 'aria-checked': String(S.crowCols), 'aria-label': 'Цвета под трек', onclick: e => { set('crowCols', !S.crowCols, true); e.currentTarget.setAttribute('aria-checked', S.crowCols); } })));
  (crowPal || palette().c).slice(0, 2).forEach((c, i) => p.style.setProperty('--p' + (i + 1), c)); crowBar();
}
function crowPop(at) { let r = at.getBoundingClientRect(); if (!r.width) r = bMenu.getBoundingClientRect(); const box = h('div', { class: 'cpop' }); const p = openPop('crow', S.tabsPos === 'top' ? { x: r.right - 260, y: r.bottom + 6 } : { x: S.tabsPos === 'right' ? r.right - 260 : r.left, y: r.top - 420 }, 260, [box], 'crowpop'); if (!p) return; crowFill(p); p.style.top = (S.tabsPos === 'top' ? r.bottom + 6 : Math.max(8, r.top - p.offsetHeight - 8)) + 'px'; decorate(p); sendLayout(); }
// Три цвета с обложки: самый заметный светлый, второй по силе и тёмный фон
async function coverCols(src) {
  const i = new Image(); i.src = src; await i.decode(); const n = 40, c = h('canvas', { width: n, height: n }), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data, box = Array.from({ length: 12 }, () => [0, 0, 0, 0]);
  for (let p = 0; p < d.length; p += 4) { const [r, gg, b] = [d[p], d[p + 1], d[p + 2]], hi = Math.max(r, gg, b), lo = Math.min(r, gg, b), s = hi - lo; if (s < 24) continue; const H = hi === r ? ((gg - b) / s + 6) % 6 : hi === gg ? (b - r) / s + 2 : (r - gg) / s + 4, w = s * Math.min(hi, 220) / 255, x = box[Math.floor(H * 2) % 12]; x[0] += r * w; x[1] += gg * w; x[2] += b * w; x[3] += w; }
  const l = box.filter(x => x[3] > 40).sort((a, b) => b[3] - a[3]).map(x => hex(x.slice(0, 3).map(v => v / x[3]))); if (!l.length) return ['#e6e9f0', '#8a93a6', '#1a1d26'];
  const to = (c1, L) => { for (let k = 0; k < 30 && lum(c1) < L; k++) c1 = shade(c1, .03); for (let k = 0; k < 30 && lum(c1) > L * 1.7; k++) c1 = shade(c1, -.03); return c1; }; return [to(l[0], .42), to(l[1] || l[0], .16), mix(l[0], '#05060a', .8)];
}
ON.crow = async m => {
  const was = crowPal; if (m.on && m.pic == null) m.pic = m.title === crow.title && m.artist === crow.artist ? crow.pic : ''; const fresh = m.on && m.pic !== crow.pic; crow = { ...m, got: Date.now() }; if (!m.on) crowPal = null;
  if (fresh) { const src = m.pic; try { const c = src ? await coverCols(src) : null; if (crow.pic !== src) return; crowPal = c; } catch { crowPal = null; } }
  crowDraw(); if (S.crowCols && !same(was, crowPal)) apply();
};
{ const was = palette; palette = () => { const c = S.crowCols && crowPal; if (!c) return was(); const base = mix(c[2], '#07070b', game() ? .55 : .15); return { c, dark: true, base, light: false, accent: fit(c[0], base) }; }; } // eslint-disable-line no-func-assign
{ const was = ON.focus; ON.focus = m => { was(m); crowRun(); }; }
{ const was = apply; apply = () => { was(); S.accentNow = palette().accent; drawWorld(); if (crow.on) crowDraw(); }; } // eslint-disable-line no-func-assign

// ---------- меню и поиск ----------
DEEDS.push(['world', 'Миры', 'сменить мир вкладки игры учёба аниме', () => goTo('worlds')], ['book', 'Гайд поверх игры', 'оверлей окно поверх игры', () => guideGo()], ['copy', 'Скопировать код темы', 'поделиться оформление', async () => { if (await copyText(await themeCode()) !== false) toast('Код скопирован. Отправь его другу'); }]);
Object.assign(TAB_SAY, { worlds: 'Одна кнопка меняет всё сразу: вкладки, тему и обои.' }); Object.assign(HINTS, { worlds: 'пространства вкладки игры учёба аниме группы', tools: HINTS.tools + ' гайд оверлей crowtone музыка плеер серия аниме закрытые' });
