'use strict';
// Свои сайты и закладки на боковой линии, щит блокировщика в адресной строке.

const sitesBox = h('div', { id: 'sites', class: 'gb', role: 'group', 'aria-label': 'Мои сайты' });
let sitesSig = '';
const fixUrl = s => { s = s.trim(); if (!s) return ''; if (!/^[a-z]+:\/\//i.test(s)) s = 'https://' + s; try { const u = new URL(s); return /^https?:$/.test(u.protocol) && (u.hostname.includes('.') || u.hostname === 'localhost') ? u.href : ''; } catch { return ''; } };
const openSite = u => { const t = T.list.find(t => t.url === u) || T.list.find(t => !t.priv && host(t.url) && host(t.url) === host(u)); t ? send('activate', { id: t.id }) : send('newTab', { url: u }); };
const saveSites = l => { set('sites', l, true); drawSites(true); };

function drawSites(force) {
  const top = S.tabsPos === 'top', home = top ? $('rail').firstChild : $('side');
  if (sitesBox.parentNode !== home) home.prepend(sitesBox);
  const own = new Set(S.sites.map(s => s.u)), mk = S.railMarks ? marks.filter(m => !own.has(m.u)).slice(0, 40) : [];
  const sig = JSON.stringify([S.sites, mk, [...favs].length]); if (!force && sig === sitesSig) return hereSites(); sitesSig = sig;
  const b = (o, mine) => {
    const e = h('button', { type: 'button', class: 'ib g site' + (mine ? ' own' : ''), title: (o.n || o.t || host(o.u)) + '\n' + host(o.u), 'aria-label': o.t || host(o.u), onclick: () => { if (!e.moved) openSite(o.u); }, onauxclick: m => { if (m.button === 1) send('newTab', { url: o.u, back: true }); },
      oncontextmenu: m => { closePop(); openPop('site' + o.u, { x: m.clientX, y: m.clientY }, 250, [item('open', 'Открыть в новой вкладке', () => send('newTab', { url: o.u })), mine ? item('brush', 'Изменить', () => siteForm(e, o)) : item('pin', 'Закрепить выше', () => saveSites([...S.sites, { u: o.u, t: o.t }])), sep(), mine ? item('x', 'Убрать с линии', () => saveSites(S.sites.filter(s => s !== o))) : item('x', 'Удалить закладку', () => unmark(o.u))]); } }, mine ? fav(o.u) : markIcon(o));
    e.o = o; if (mine) dragSite(e); return e;
  };
  const add = h('button', { type: 'button', class: 'ib g plus', title: 'Добавить сайт', 'aria-label': 'Добавить сайт', 'data-pop': 1, onclick: () => siteForm(add) }, icon('plus'));
  sitesBox.replaceChildren(...S.sites.map(o => b(o, true)), add, ...(mk.length ? [h('i', { class: 'line' })] : []), ...mk.map(o => b(o, false))); hereSites();
  // Значка ещё нет: две буквы и свой цвет, чтобы закладки не путались, а сам значок берём с сайта
  const none = [];
  for (const e of sitesBox.querySelectorAll('.site')) {
    const l = e.querySelector('.fav b:not(.own)'), k = host(e.o.u); if (!l || !k) continue; twoLetters(l, k); if (!favs.has(k)) none.push(e.o.u);
  }
  if (none.length) { clearTimeout(drawSites.ask); drawSites.ask = setTimeout(() => send('favLoad', { urls: none, auto: true }), 4000); }
}
function twoLetters(l, k) {
  const n = k.replace(/\.[^.]*$/, '').split('.').pop() || k; l.textContent = n.slice(0, 2); l.className = 'two';
  l.style.setProperty('--hue', ([...k].reduce((s, c) => Math.imul(s ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261) >>> 9) % 360);
}
function hereSites() { const c = host(cur()?.url || ''), open = new Set(T.list.map(t => host(t.url))); sitesBox.querySelectorAll('.site').forEach(e => { const k = host(e.o.u); e.classList.toggle('here', k === c); e.classList.toggle('open', open.has(k)); }); }
function dragSite(e) { // порядок меняется перетаскиванием
  e.onpointerdown = p => {
    if (p.button) return; e.moved = false; const x0 = p.clientX, y0 = p.clientY;
    const mv = q => { if (!(q.buttons & 1)) return up(); // кнопку уже отпустили
      if (!e.moved) { if (Math.hypot(q.clientX - x0, q.clientY - y0) < 6) return; e.moved = true; e.classList.add('drag'); e.setPointerCapture(p.pointerId); }
      const o = [...sitesBox.querySelectorAll('.own')].find(s => { const r = s.getBoundingClientRect(); return s !== e && q.clientX > r.left && q.clientX < r.right && q.clientY > r.top && q.clientY < r.bottom; });
      if (o) { const all = [...sitesBox.querySelectorAll('.own')]; all.indexOf(o) > all.indexOf(e) ? o.after(e) : o.before(e); }
    };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); e.classList.remove('drag'); if (e.moved) { const l = [...sitesBox.querySelectorAll('.own')].map(s => s.o); setTimeout(() => saveSites(l)); } };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  };
}
function siteForm(btnEl, edit) {
  const r = btnEl.getBoundingClientRect(), t = cur(), have = new Set(S.sites.map(s => host(s.u)));
  const u = h('input', { class: 'field', type: 'text', spellcheck: false, placeholder: 'Адрес, например youtube.com', 'aria-label': 'Адрес сайта', value: edit?.u || '' }), n = h('input', { class: 'field', type: 'text', maxLength: 40, placeholder: 'Название, можно не писать', 'aria-label': 'Название', value: edit?.t || '' }), err = h('p', { class: 'sub err', role: 'alert' });
  const put1 = (url, name) => { if (!edit && S.sites.some(s => s.u === url)) { err.textContent = 'Этот сайт уже есть на линии.'; return; } closePop(); saveSites(edit ? S.sites.map(s => s === edit ? { u: url, t: name } : s) : [...S.sites, { u: url, t: name }]); };
  const ok = () => { const url = fixUrl(u.value); if (!url) { err.textContent = 'С адресом что-то не так. Нужен такой: сайт.ru'; u.focus(); return; } put1(url, n.value.trim() || host(url)); };
  for (const i of [u, n]) i.onkeydown = e => { if (e.key === 'Enter') ok(); };
  const seen = new Set(), ideas = edit ? [] : [...marks, ...top8].filter(m => { const k = host(m.u); return k && !have.has(k) && !seen.has(k) && seen.add(k); }).slice(0, 6);
  const now = !edit && !internal(t) && !have.has(host(t.url)) ? h('button', { type: 'button', class: 'mi g', onclick: () => put1(t.url, host(t.url)) }, fav(t.url, t.fav), h('span', {}, 'Открытый сайт: ' + host(t.url))) : null;
  const p = openPop('siteForm', { x: S.tabsPos === 'right' ? r.left - 310 : r.right + 8, y: r.top - 8 }, 300, [h('div', { class: 'qh' }, h('b', {}, edit ? 'Изменить сайт' : 'Добавить сайт')), now, h('div', { class: 'sform' }, u, n, err, ideas.length ? h('div', { class: 'ideas' }, ideas.map(m => h('button', { type: 'button', title: host(m.u), 'aria-label': 'Добавить ' + host(m.u), onclick: () => put1(m.u, host(m.u)) }, fav(m.u)))) : null, btn(edit ? 'Сохранить' : 'Добавить', ok))].filter(Boolean), 'site-pop');
  if (p) setTimeout(() => u.focus());
}

// ---------- щит ----------
let shieldId = '';
let privOff = []; // исключения из приватных вкладок на диск не пишутся
const shieldSend = again => send('shieldOff', { off: S.shieldOff, priv: privOff, on: S.shield, again: !!again }); // again: обновить страницу, когда блокировщики примут список
const sameSite = (h1, d) => h1 === d || h1.endsWith('.' + d), offHere = h1 => S.shieldOff.some(d => sameSite(h1, d)) || cur()?.priv && privOff.some(d => sameSite(h1, d));
const bShield = h('button', { type: 'button', id: 'shield', 'data-pop': 1, 'aria-label': 'Блокировка рекламы', onclick: () => shieldPop() }, icon('shield'));
$('star').before(bShield);
function drawShield() { const t = cur(), inn = internal(t); bShield.hidden = inn; if (inn) return; const off = !S.shield || offHere(host(t.url)); bShield.classList.toggle('off', off); bShield.title = off ? 'Реклама здесь не блокируется' : 'Реклама здесь блокируется'; }
function shieldFor(h1, on, again) {
  if (on) { privOff = privOff.filter(d => !sameSite(h1, d)); if (S.shieldOff.some(d => sameSite(h1, d))) set('shieldOff', S.shieldOff.filter(d => !sameSite(h1, d)), true); }
  else if (cur()?.priv) privOff.push(h1); else set('shieldOff', [...S.shieldOff, h1], true);
  shieldSend(again); drawShield();
}
function shieldPop() {
  const t = cur(), h1 = host(t.url), on = S.shield && !offHere(h1), r = $('omni').getBoundingClientRect();
  openPop('shield', { x: r.right - 300, y: r.bottom + 6 }, 300, [h('div', { class: 'sform' }, h('b', {}, on ? 'Реклама блокируется' : 'Реклама не блокируется'), h('p', { class: 'sub' }, on ? `Если ${h1} ведёт себя странно, отключи блокировку только на нём.` : S.shield ? `На ${h1} блокировка отключена.` : 'Блокировщик выключен в настройках.'),
    btn(!S.shield ? 'Включить блокировщик' : on ? 'Отключить на этом сайте' : 'Включить на этом сайте', () => { closePop(); if (!S.shield) { set('shield', true, true); shieldSend(true); } else shieldFor(h1, !on, true); drawShield(); }))], 'site-pop');
}
const shieldList = () => S.shieldOff.length ? opt('Сайты без блокировки', 'Нажми на сайт, и реклама на нём снова будет блокироваться.', h('div', { class: 'chips' }, S.shieldOff.map(d => h('button', { type: 'button', class: 'chip', onclick: () => { shieldFor(d, true); drawSettings(false); } }, d, icon('x'))))) : null;
