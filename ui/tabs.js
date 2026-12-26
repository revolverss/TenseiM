'use strict';
// Свои вкладки: имя, значок и цвет, группы, вид открытой вкладки. Сами данные хранит браузер вместе с вкладкой (Tabs.cs).

const TAB_COLS = ['#ff6b7f', '#ff9f5a', '#ffd36e', '#7fd98a', '#4fd1c5', '#6fb6ff', '#8f8cff', '#c58bff', '#ff8fd0'], tabHost = t => /^https?:/.test(t.url) ? host(t.url) : '';
const lookClean = o => { const r = {}; if (!o || typeof o !== 'object') return r; if (typeof o.n === 'string' && o.n) r.n = o.n.slice(0, 60); if (HEX6.test(o.c)) r.c = o.c; if (tbIco(o)) { r.k = o.k; r.v = o.v; } return r; };
const siteLook = t => { const k = !t.priv && tabHost(t); return k && Object.hasOwn(S.siteLooks, k) ? lookClean(S.siteLooks[k]) : {}; };
const tabLook = t => ({ ...siteLook(t), ...lookClean(t.look) }), tabName = t => tabLook(t).n || nameOf(t);
function marking(k, v, back) { // значок: эмодзи, рисунок или картинка. Пропала картинка, вернётся обычный значок
  if (k === 'e') return h('span', { class: 'fav em' }, v); if (k === 'i') return h('span', { class: 'fav' }, icon(v));
  const s = h('span', { class: 'fav own' }), i = h('img', { alt: '', draggable: false, src: tbUrl(v) }); i.onerror = () => s.replaceWith(back()); s.append(i); return s;
}
const tabIcon = t => { const l = tabLook(t), usual = () => fav(t.url, t.fav); return l.k ? marking(l.k, l.v, usual) : usual(); };
const onCol = c => contrast('#ffffff', c) < 2.6 ? '#10141c' : '#ffffff';
function tabDress(e, t) { // классы вкладки и её цвета
  const c = tabLook(t).c, g = t.group; tbPut(e, '--tc', c || null); tbPut(e, '--tk', c ? onCol(c) : null); tbPut(e, '--gc', g ? g.c : null); e.dataset.g = g ? g.id : ''; const shut = g && g.shut && t.id !== T.active; e.inert = !!shut;
  return [c && 'dye', g && 'ing', shut && 'tuck'];
}

// ---------- группы ----------
const grpEls = new Map(), grpTabs = id => T.list.filter(t => t.group && t.group.id === id), grpAll = () => [...new Map(T.list.filter(t => t.group).map(t => [t.group.id, t.group])).values()];
const grpName = g => g.n || 'Группа', grpEdit1 = g => { T.list.forEach(t => { if (t.group && t.group.id === g.id) t.group = g; }); drawTabs(); redrawTab('tabs'); send('group', { act: 'edit', g }); };
const grpNew = (ids, o = {}) => { const used = grpAll().map(g => g.c), g = { id: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), n: '', e: '', c: TAB_COLS.find(c => !used.includes(c)) || TAB_COLS[used.length % TAB_COLS.length], shut: false, ...o }; send('group', { act: 'put', g, tabs: ids }); return g; };
function grpClean() { const now = new Set(grpAll().map(g => g.id)); for (const [id, e] of grpEls) if (!now.has(id)) { e.remove(); grpEls.delete(id); } }
function grpHead(g) {
  let e = grpEls.get(g.id); const fresh = !e;
  if (fresh) {
    e = h('button', { type: 'button', class: 'tgrp', 'data-g': g.id }); grpEls.set(g.id, e); const now = () => grpAll().find(x => x.id === g.id);
    e.onclick = () => { if (e.moved) { e.moved = false; return; } const x = now(); if (x) grpEdit1({ ...x, shut: !x.shut }); };
    e.oncontextmenu = m => { const x = now(); if (x) grpMenu(x, m.clientX, m.clientY); };
    e.onpointerdown = p => { if (p.button) return; e.moved = false; tabDrag(p, e, [e, ...grpTabs(g.id).map(t => els.get(t.id)).filter(x => x && x.offsetWidth)]); };
  }
  e.fresh = fresh; const n = grpTabs(g.id).length, sig = JSON.stringify([g, n]); if (e.sig === sig) return e; e.sig = sig;
  e.style.setProperty('--gc', g.c); e.style.setProperty('--go', onCol(g.c)); e.classList.toggle('shut', g.shut); e.classList.toggle('noname', !g.n); e.title = grpName(g) + ': ' + plural(n, 'вкладка', 'вкладки', 'вкладок') + '\n' + (g.shut ? 'Нажми, чтобы раскрыть' : 'Нажми, чтобы свернуть'); e.setAttribute('aria-expanded', String(!g.shut)); e.setAttribute('aria-label', grpName(g));
  e.replaceChildren(g.e ? h('b', {}, g.e) : h('i', { class: 'dot' }), h('span', {}, grpName(g)), h('small', {}, String(n)), icon('fwd')); return e;
}
function grpMenu(g, x, y) {
  closePop(); openPop('grp' + g.id, { x, y }, 250, [item('pen', 'Изменить группу', () => grpForm(g.id, x, y)), item('plus', 'Новая вкладка в группе', () => send('group', { act: 'new', gid: g.id })), item(g.shut ? 'fwd' : 'side', g.shut ? 'Раскрыть' : 'Свернуть', () => grpEdit1({ ...g, shut: !g.shut })), sep(),
    item('back', 'Разгруппировать', () => send('group', { act: 'drop', gid: g.id })), item('x', 'Закрыть всю группу', () => { const n = grpTabs(g.id).filter(t => !t.priv && tabHost(t)).length; send('group', { act: 'close', gid: g.id }); toast(n ? 'Группа закрыта. Вкладки ждут в круге перерождений: ' + n : 'Группа закрыта'); })]);
}
const swatches = (now, fn, none) => { const box = h('div', { class: 'sws' }), own = h('input', { type: 'color', value: now || '#6fb6ff', 'aria-label': 'Свой цвет', title: 'Свой цвет', oninput: e => pick(e.target.value) }); const see = c => [...box.querySelectorAll('button')].forEach(b => b.setAttribute('aria-pressed', String((b.dataset.c || '') === (c || '')))), pick = c => { see(c); fn(c); };
  box.append(...(none ? [h('button', { type: 'button', class: 'no', 'data-c': '', 'aria-label': 'Без цвета', title: 'Без цвета', onclick: () => pick('') })] : []), ...TAB_COLS.map(c => h('button', { type: 'button', 'data-c': c, style: 'background:' + c, 'aria-label': 'Цвет', onclick: () => pick(c) })), own); see(now); return box; };
const emoPick = (now, fn) => { const f = h('input', { class: 'field emo', type: 'text', spellcheck: false, value: now, placeholder: '☺', 'aria-label': 'Эмодзи' }), row = h('div', { class: 'temo' }, tEmoji.slice(0, 32).map(x => h('button', { type: 'button', onclick: () => { go(f.value === x ? '' : x); } }, x))), go = v => { f.value = v; [...row.children].forEach(b => b.classList.toggle('on', b.textContent === v)); fn(v); };
  f.oninput = () => { const v = tbGlyphs(f.value).at(-1) || ''; if (v || !f.value) go(v); }; [...row.children].forEach(b => b.classList.toggle('on', b.textContent === now)); return h('div', { class: 'epick' }, f, row); };
const later = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
function grpForm(id, x, y) {
  const g0 = grpAll().find(q => q.id === id); if (!g0) return; const put = o => { const g = grpAll().find(q => q.id === id); if (g) grpEdit1({ ...g, ...o }); }, name = h('input', { class: 'field', type: 'text', maxLength: 30, value: g0.n, placeholder: 'Название группы', 'aria-label': 'Название группы', oninput: later(() => put({ n: name.value.trim() })), onkeydown: e => { if (e.key === 'Enter') { put({ n: name.value.trim() }); closePop(); } } });
  if (openPop('grpForm' + id, { x, y }, 330, [h('div', { class: 'qh' }, h('b', {}, 'Группа вкладок')), h('div', { class: 'tform' }, name, swatches(g0.c, c => put({ c })), emoPick(g0.e, e => put({ e })))])) setTimeout(() => name.focus({ preventScroll: true }));
}
function grpInto(t, x, y) { // в какую группу положить вкладку
  closePop(); const make = o => { const g = grpNew([t.id], o); setTimeout(() => grpForm(g.id, x, y), 180); };
  openPop('into', { x, y }, 250, [h('div', { class: 'qh' }, h('b', {}, 'В какую группу')), ...grpAll().filter(g => !t.group || g.id !== t.group.id).map(g => h('button', { type: 'button', class: 'mi g', onclick: () => { closePop(); send('group', { act: 'put', g, tabs: [t.id] }); } }, h('i', { class: 'gdot', style: '--gc:' + g.c }, g.e), h('span', {}, grpName(g)), h('small', {}, String(grpTabs(g.id).length)))), item('plus', 'Новая группа', () => make())]);
}
const tabItems = (t, x, y) => [item('pen', 'Имя, значок и цвет', () => tabForm(t.id, x, y)), t.pinned ? null : item('folder', t.group ? 'В другую группу' : 'В группу', () => grpInto(t, x, y)), t.group ? item('back', 'Убрать из группы', () => send('group', { act: 'out', tabs: [t.id] })) : null];
function grpBySite() { // вкладки одного сайта собираем вместе
  const by = {}; T.list.forEach(t => { const k = tabHost(t); if (k && !t.pinned && !t.group) (by[k] ||= []).push(t); }); const l = Object.entries(by).filter(([, v]) => v.length > 1), used = grpAll().length;
  l.forEach(([k, v], i) => grpNew(v.map(t => t.id), { n: k.replace(/\.[^.]+$/, '').slice(0, 30), c: TAB_COLS[(used + i * 2) % TAB_COLS.length] })); toast(l.length ? 'Собрано групп: ' + l.length : 'Нет сайтов, у которых открыто больше одной вкладки');
}

// ---------- окошко вкладки ----------
let tabWide = false; // правка для всего сайта, а не для одной вкладки
function lookPut(t, o) {
  const k = tabHost(t), clean = l => { const r = { ...l, ...o }; for (const q of Object.keys(r)) if (!r[q]) delete r[q]; return lookClean(r); };
  if (tabWide && k && !t.priv) { // то же самое у самой вкладки больше не нужно: пусть слушает сайт
    const all = { ...S.siteLooks }, l = clean(all[k] || {}), own = { ...lookClean(t.look) }; for (const q of Object.keys(o)) delete own[q]; if (Object.keys(l).length) all[k] = l; else delete all[k];
    const keys = Object.keys(all); if (keys.length > 200) delete all[keys[0]]; set('siteLooks', all, true); if (t.look) { t.look = own; send('tabLook', { id: t.id, look: own }); }
  } else { t.look = clean(t.look || {}); send('tabLook', { id: t.id, look: t.look }); }
  drawTabs(); redrawTab('tabs');
}
function tabForm(id, x, y) {
  const now = () => T.list.find(q => q.id === id), t = now(); if (!t) return; const k = !t.priv && tabHost(t); if (!k) tabWide = false; const l = tabWide ? siteLook(t) : tabLook(t), put = o => { const q = now(); if (q) lookPut(q, o); }, again = () => { closePop(); tabForm(id, x, y); };
  const name = h('input', { class: 'field', type: 'text', maxLength: 60, value: l.n || '', placeholder: nameOf(t), 'aria-label': 'Имя вкладки', oninput: later(() => put({ n: name.value.trim() })), onkeydown: e => { if (e.key === 'Enter') { put({ n: name.value.trim() }); closePop(); } } });
  const wide = k ? h('div', { class: 'seg gb' }, [[false, 'Эта вкладка'], [true, 'Весь сайт']].map(([v, n]) => h('button', { type: 'button', class: 'g' + (tabWide === v ? ' on' : ''), 'aria-pressed': String(tabWide === v), onclick: () => { tabWide = v; again(); } }, n))) : null;
  const pics = h('details', {}, h('summary', {}, 'Рисунки'), tbPicks('', l, v => { put({ k: 'i', v }); again(); }));
  if (openPop('tabForm' + id, { x, y }, 350, [h('div', { class: 'qh' }, h('b', {}, 'Вкладка'), l.n || l.k || l.c ? btn('Сбросить', () => { put({ n: '', k: '', v: '', c: '' }); again(); }) : null), h('div', { class: 'tform' }, wide, name, swatches(l.c, c => put({ c }), true), emoPick(l.k === 'e' ? l.v : '', v => put(v ? { k: 'e', v } : { k: '', v: '' })), pics, btn('Своя картинка', () => { closePop(); tbPick(tabWide ? 'site' : 'tab', String(id)); }))])) setTimeout(() => name.focus({ preventScroll: true }));
}
function lookPicked(m, name) { const t = T.list.find(q => String(q.id) === m.key); if (!t) return; tabWide = m.to === 'site'; lookPut(t, { k: 'p', v: name }); }

// ---------- перетаскивание: одна вкладка или группа целиком ----------
function tabDrag(p, e, block) {
  const hor = S.tabsPos === 'top', pos = x => hor ? x.offsetLeft : x.offsetTop, len = x => hor ? x.offsetWidth : x.offsetHeight, tr = v => hor ? `translateX(${v}px)` : `translateY(${v}px)`, start = hor ? p.clientX : p.clientY;
  const units = [...tabsBox.children].filter(x => x.matches('.tab:not(.ghost),.tgrp') && x.offsetWidth), rest = units.filter(x => !block.includes(x)), from = units.indexOf(block[0]), end = block[block.length - 1], base = pos(block[0]), size = pos(end) + len(end) - base, whole = e.matches('.tgrp'), gid = x => x ? x.dataset.g : '';
  if (from < 0) return; let to = from; stopDrag?.(); const last = units[units.length - 1], lo = pos(units[0]) - base, hi = pos(last) + len(last) - base - size; // дальше края полосы вкладка не уезжает, иначе её не видно
  const mv = q => {
    if (!(q.buttons & 1)) return up(); // кнопку отпустили, а событие до нас не дошло
    const raw = (hor ? q.clientX : q.clientY) - start, d = Math.max(lo, Math.min(hi, raw));
    if (!drag) { if (Math.abs(raw) < 6) return; drag = e; e.moved = true; block.forEach(b => b.classList.add('drag')); e.setPointerCapture(p.pointerId); $('mark').style.opacity = 0; }
    block.forEach(b => { b.style.transform = tr(d); });
    to = rest.filter((o, i) => pos(o) + len(o) / 2 <= (i < from ? base + d : base + size + d)).length; // решает передний край: высокую группу иначе не дотянуть до самого верха
    if (whole) while (to < rest.length && gid(rest[to]) && gid(rest[to - 1]) === gid(rest[to])) to++; // группа в группу не вкладывается
    rest.forEach((o, i) => { const s = i >= from && i < to ? -1 : i < from && i >= to ? 1 : 0; o.style.transition = 'transform .2s'; o.style.transform = s ? tr(s * (size + 3)) : ''; });
  };
  const up = () => {
    removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (stopDrag === up) stopDrag = null;
    if (!drag) return; drag = null; units.forEach(o => { o.style.transition = ''; o.style.transform = ''; o.classList.remove('drag'); }); $('mark').style.opacity = ''; setTimeout(() => { e.moved = false; });
    if (to !== from) {
      const a = rest[to - 1], b = rest[to], byEl = new Map([...els].map(([id, x]) => [x, id])), ids = [], add = id => { if (!ids.includes(id)) ids.push(id); }, near = gid(a) && (a.matches('.tgrp:not(.shut)') || gid(b) === gid(a) || gid(a) === gid(e)) ? gid(a) : '';
      for (const u of [...rest.slice(0, to), ...block, ...rest.slice(to)]) if (u.matches('.tgrp')) { if (u.classList.contains('shut')) grpTabs(gid(u)).forEach(t => add(t.id)); } else add(byEl.get(u));
      const t = whole ? null : T.list.find(q => q.id === byEl.get(e)); if (t && !t.pinned) t.group = near ? grpAll().find(g => g.id === near) : null;
      const at = id => ids.indexOf(id); T.list.sort((x, y) => (x.pinned ? 0 : 1) - (y.pinned ? 0 : 1) || at(x.id) - at(y.id)); send('order', { ids, tab: t ? t.id : -1, g: t ? t.group : null }); late = true;
    }
    if (late) { late = false; drawTabs(); }
  };
  stopDrag = up; addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}

// ---------- вид открытой вкладки ----------
const TAB_ON = { auto: 'Как в теме', fill: 'Заливка', grad: 'Градиент', line: 'Полоска', out: 'Обводка', glow: 'Сияние', pic: 'Рамка-картинка' };
function tabsLook() {
  const b = document.body, on = Object.hasOwn(TAB_ON, S.tabOn) && S.tabOn !== 'auto' ? S.tabOn : '', p = palette(), c = HEX6.test(S.tabOnCol) ? S.tabOnCol : p.accent; if (on) b.dataset.ton = on; else delete b.dataset.ton; b.dataset.dye = S.tabTint === 'line' ? 'line' : 'fill';
  tbPut(b, '--ton', on ? c : null); tbPut(b, '--ton2', on === 'grad' ? mix(c, p.c[1], .7) : null); tbPut(b, '--tonk', on === 'fill' ? onCol(c) : on === 'grad' ? onCol(mix(c, p.c[1], .35)) : null);
}
{ const was = apply; apply = () => { was(); tabsLook(); }; } // eslint-disable-line no-func-assign
LOOK.push('tabOn', 'tabPic', 'tabOnCol', 'tabTint');

// ---------- раздел настроек ----------
function tabsSect() {
  const g = grpAll(), sites = Object.entries(S.siteLooks).filter(([, l]) => Object.keys(lookClean(l)).length), spot = e => { const r = e.currentTarget.getBoundingClientRect(); return [r.left, r.bottom + 6]; };
  return [
    sub('Открытая вкладка', 'side'), seg('tabOn', 'Как её выделять', '', TAB_ON, true), S.tabOn === 'pic' ? picRow() : null, S.tabOn !== 'auto' ? opt('Цвет', S.tabOnCol ? '' : S.tabOn === 'pic' ? 'Сейчас у каждой рамки свой.' : 'Сейчас взят из темы.', h('div', { class: 'cols' }, h('input', { type: 'color', value: S.tabOnCol || palette().accent, 'aria-label': 'Цвет', oninput: e => set('tabOnCol', e.target.value, true), onchange: () => redrawTab('tabs') }), S.tabOnCol ? btn('Из темы', () => { set('tabOnCol', ''); }) : null)) : null,
    sub('Имена, значки и цвета', 'brush'), h('p', { class: 'sub' }, 'Нажми на вкладку, чтобы её поменять. То же самое есть в меню правой кнопки.'), h('div', { class: 'chips tnow' }, T.list.map(t => h('button', { type: 'button', class: 'chip', 'data-pop': 1, onclick: e => tabForm(t.id, ...spot(e)) }, tabIcon(t), h('span', {}, tabName(t))))), seg('tabTint', 'Свой цвет вкладки', '', { fill: 'Вся вкладка', line: 'Только полоска' }, true),
    sites.length ? opt('Для целых сайтов', 'Любая вкладка этих сайтов сразу выглядит так.', h('div', { class: 'chips' }, sites.map(([k, l]) => h('span', { class: 'chip', style: l.c ? '--tc:' + l.c : '' }, l.k ? marking(l.k, l.v, () => fav('https://' + k)) : fav('https://' + k), l.n || k, twiceIcon('x', 'Забыть', () => { const a = { ...S.siteLooks }; delete a[k]; set('siteLooks', a); }))))) : null,
    sub('Группы', 'folder'), g.length ? h('div', { class: 'chips' }, g.map(x => h('button', { type: 'button', class: 'chip', 'data-pop': 1, onclick: e => grpForm(x.id, ...spot(e)) }, h('i', { class: 'gdot', style: '--gc:' + x.c }, x.e), grpName(x), h('small', {}, String(grpTabs(x.id).length))))) : h('p', { class: 'sub' }, 'Групп пока нет. Нажми на вкладку правой кнопкой и выбери «Добавить в группу».'),
    opt('Собрать по сайтам', 'Вкладки одного сайта встанут вместе, если их больше одной.', btn('Собрать', () => { grpBySite(); setTimeout(() => redrawTab('tabs'), 300); })), g.length ? opt('Убрать все группы', 'Сами вкладки останутся.', btn('Разгруппировать', () => { g.forEach(x => send('group', { act: 'drop', gid: x.id })); setTimeout(() => redrawTab('tabs'), 300); })) : null,
    sub('Место и форма', 'shape'), opt('Слева, справа или сверху', '', btn('К панелям', () => goTo('look'))), opt('Углы и срезы вкладок', '', btn('К формам', () => goTo('forms')))
  ];
}
SECT.tabs = ['side', 'Вкладки', tabsSect]; { const l = NAVS[0][1]; l.splice(l.indexOf('top') + 1, 0, 'tabs'); }
Object.assign(TAB_SAY, { tabs: 'Имена, эмодзи, свои картинки, цвета и группы.' }); Object.assign(HINTS, { tabs: 'группа переименовать вкладку эмодзи цвет значок закрепить папка' });
DEEDS.push(['folder', 'Собрать вкладки в группы по сайтам', 'группировать порядок', () => grpBySite()]);
