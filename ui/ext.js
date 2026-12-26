'use strict';
// Расширения Chrome: кнопка наверху, окошко расширения и раздел настроек. Ставит и проверяет их сам браузер, здесь только показ.
let extS = { list: [], ask: null, busy: false, say: '' }, extText = '', extNow = '', extSize = null, extMore = '';
const extGet = id => extS.list.find(x => x.id === id);
const extIcon = x => { const f = h('span', { class: 'fav' }), l = () => h('b', {}, x.name[0]); f.append(x.icon ? h('img', { src: `https://fav.tenseim.invalid/x-${x.id}.png?${x.ver}`, alt: '', draggable: false, onerror: e => e.target.replaceWith(l()) }) : l()); return f; };
const extInStore = () => { const t = cur(), m = /^https:\/\/chromewebstore\.google\.com\/(?:[^?#]*\/)?([a-p]{32})(?:[/?#]|$)/.exec(t && !t.priv ? t.url : ''); return m && !extGet(m[1]) ? t.url : ''; };
const bExt = ib('puzzle', 'Расширения', () => extTap(), { 'data-pop': 1, id: 'bExt' }); bVpn.before(bExt);
function drawExt() { const s = !!extInStore(); bExt.hidden = !s && !extS.list.length; bExt.classList.toggle('lit', s); }
const extOpenSet = () => { tab = 'ext'; send('open', { page: 'settings' }); redrawTab('ext'); };
const extTake = url => { extText = url; send('extFind', { text: url }); extOpenSet(); };

function extTap() {
  const add = extInStore(), on = extS.list.filter(x => x.on), row = x => {
    const b = h('button', { type: 'button', class: 'mi g', onclick: () => x.wait ? toast('Спит, пока включён встроенный VPN') : x.popup ? extShow(x.id) : x.side ? (closePop(), extSide(x)) : x.options ? (closePop(), send('extPage', { ext: x.id })) : toast('Оно работает само, открывать тут нечего') }, extIcon(x), h('span', {}, x.name)); return b;
  };
  if (openPop('exts', under(bExt, popW()), popW(), [add ? item('plus', 'Добавить это расширение', () => extTake(add)) : null, ...on.map(row), !on.length && !add ? h('p', { class: 'sub extnone' }, 'Все расширения выключены.') : null, sep(), item('gear', 'Управлять расширениями', extOpenSet)].filter(Boolean), 'extlist')) bExt.classList.add('on');
}

// Боковая панель расширения открывается в боковом окне
const extSide = x => { const u = `chrome-extension://${x.id}/${x.side}`; if (!dockBox.hidden && dockUrl === u) dockHide(); else dockOpen(u, x.name); };

// ---------- окошко: рамка своя, внутри вырез, под которым лежит страница расширения ----------
function extShow(id) {
  const x = extGet(id); if (!x) return; closePop(); extSize = null; const w = 340;
  const p = openPop('ext', under(bExt, w), 0, [h('div', { class: 'exthead' }, extIcon(x), h('b', {}, x.name), x.options ? ib('gear', 'Настройки расширения', () => { closePop(); send('extPage', { ext: id }); }) : null, ib('x', 'Закрыть', closePop)), h('div', { class: 'exthole' }, h('div', { class: 'wait' }, h('i')))], 'extpop');
  if (!p) return; extNow = id; bExt.classList.add('on'); p.lastElementChild.style.cssText = `width:${w}px;height:120px`; extPut(); send('extPop', { ext: id });
}
function extPut() { const at = under(bExt, pop.offsetWidth); pop.style.left = Math.round(Math.max(8, Math.min(innerWidth - pop.offsetWidth - 8, at.x))) + 'px'; pop.style.top = Math.round(at.y) + 'px'; }
const extGone = () => { if (extNow) { extNow = ''; extSize = null; send('extShut'); } };
function extRect() { const e = extNow && extSize && pop?.querySelector('.exthole'); if (!e) return null; const r = pop, x = r.offsetLeft + r.clientLeft + e.offsetLeft, y = r.offsetTop + r.clientTop + e.offsetTop; return { x, y, w: e.offsetWidth, h: e.offsetHeight }; }
ON.extSize = m => {
  if (extNow !== m.id || popKey !== 'ext') return; const e = pop.querySelector('.exthole'); extSize = m; e.replaceChildren();
  e.style.width = Math.min(m.w, innerWidth - 40) + 'px'; e.style.height = Math.min(m.h, innerHeight - pop.offsetTop - e.offsetTop - 20) + 'px'; extPut(); decorate(pop); sendLayout();
};
ON.extClose = m => { if (extNow === m.id && popKey === 'ext') closePop(); };

// ---------- раздел настроек ----------
const extCan = x => [x.all ? 'Видеть и менять всё на любых сайтах: тексты, переписку, пароли, которые ты вводишь' : x.sites.length ? 'Видеть и менять всё на сайтах: ' + x.sites.join(', ') : '', ...x.can].filter(Boolean);
const extRights = x => { const l = extCan(x); return l.length ? h('ul', { class: 'extcan' }, l.map(t => h('li', {}, t))) : h('p', { class: 'sub' }, 'Особых прав не просит.'); };
function extCard(x) {
  const more = extMore === x.id;
  return h('div', { class: 'extcard' }, extIcon(x), h('div', { class: 'extmid' }, h('b', {}, x.name), h('small', {}, x.ver), h('p', { class: 'sub' }, x.about), x.wait ? h('p', { class: 'extwarn' }, 'Сейчас спит: два VPN сразу работать не могут. Проснётся, когда выключишь встроенный.') : null, x.warn ? h('p', { class: 'extwarn' }, x.warn) : null, more ? extRights(x) : null,
    h('div', { class: 'extacts' }, btn(more ? 'Скрыть права' : 'Что ему можно', () => { extMore = more ? '' : x.id; drawSettings(false); }), x.side && x.on && !x.wait ? btn('Открыть сбоку', () => extSide(x)) : null, x.options && x.on ? btn('Настройки', () => send('extPage', { ext: x.id })) : null, twice('Удалить', () => send('extDrop', { ext: x.id })))),
    h('button', { class: 'sw', type: 'button', role: 'switch', 'aria-checked': String(x.on), 'aria-label': x.name, onclick: () => send('extOn', { ext: x.id, on: !x.on }) }));
}
function extAsk(x) {
  return h('div', { class: 'extask' }, h('div', { class: 'exthead' }, extIcon(x), h('b', {}, x.update ? `Новая версия «${x.name}» просит новые права` : `Установить «${x.name}»?`)), h('p', { class: 'sub' }, x.about), x.warn ? h('p', { class: 'extwarn' }, x.warn) : null, h('h3', {}, 'Сможет'), extRights(x),
    h('p', { class: 'sub' }, 'Подпись автора на месте, файл никто не подменял. Но расширения пишут посторонние люди, так что ставь только те, которым доверяешь.'),
    h('div', { class: 'btns' }, btn(x.update ? 'Оставить старую' : 'Не надо', () => { extText = ''; send('extNo'); }), (b => (b.classList.add('main'), b))(btn(x.update ? 'Обновить' : 'Установить', () => { extText = ''; send('extYes', { ext: x.id }); }))));
}
function extSect() {
  const f = h('input', { class: 'field', type: 'text', id: 'extUrl', spellcheck: false, placeholder: 'https://chromewebstore.google.com/detail/…', 'aria-label': 'Ссылка на расширение', value: extText, oninput: e => { extText = e.target.value; }, onkeydown: e => { if (e.key === 'Enter') go(); } }), go = () => { if (extText.trim()) send('extFind', { text: extText }); };
  const b = btn('Проверить', go); b.disabled = extS.busy;
  return [withPic('chrome', opt('Магазин Chrome', 'Открой расширение в магазине и нажми на пазл наверху. Или просто вставь ссылку сюда.', btn('Открыть магазин', () => send('newTab', { url: 'https://chromewebstore.google.com/?hl=ru' })))),
    h('div', { class: 'extadd' }, f, b), h('p', { class: 'sub extsay', id: 'extSay', role: 'status' }, extS.say), extS.ask ? extAsk(extS.ask) : null, ...extS.list.map(extCard),
    extS.list.length ? opt('Обновления расширений', 'Если новой версии нужны новые права, TenseiM сначала спросит тебя.', btnStop(btn('Проверить обновления', () => send('extUpd')), extS.busy)) : null,
    extS.list.length ? sw('extAuto', 'Обновлять автоматически', 'Раз в неделю, тихо. Версии с новыми правами без тебя не поставятся.') : null,
    h('p', { class: 'sub extnote' }, 'Ставить можно любые расширения из магазина, даже VPN. В приватных вкладках они не работают, и чужой VPN их не защитит. Пока включён встроенный VPN, чужие VPN и прокси спят: вместе они не уживаются. Обновления и значки сайтов браузер в любом случае качает в обход чужого VPN.')];
}
ON.exts = m => {
  const key = x => JSON.stringify({ ...x, say: '' }), same = key(extS) === key(m); extS = m; drawExt();
  if (extNow && !extGet(extNow)?.on && popKey === 'ext') closePop();
  if (same && $('extSay')) { $('extSay').textContent = m.say; return; }
  const at = document.activeElement?.id === 'extUrl' ? document.activeElement.selectionStart : -1; redrawTab('ext'); if (at >= 0 && $('extUrl')) { $('extUrl').focus(); $('extUrl').setSelectionRange(at, at); }
};
addEventListener('error', e => { if (e.message) send('uiErr', { text: `${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})` }); }); // попадёт в отчёт для поддержки
const extTabs = ON.tabs; ON.tabs = m => { extTabs(m); drawExt(); };
drawExt();
