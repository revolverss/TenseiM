'use strict';
// Профили, синхронизация и вход по почте. Данные и ключи держит браузер, здесь только показ.
let who = { me: 'main', list: [] }, syn = { on: false, devs: [], exts: [], clouds: [] }, acc = { step: 'form', mail: '' };
let whoPage = 'main', whoDev = '', whoForm = null, synPick = 0, synJoin = false, synText = '', synSay = '', synAnew = false, synMine = null, synShow = '', accReg = true, whoT = 0, whoAsk = false;
const HUES = ['Голубой', 'Оранжевый', 'Мятный', 'Розовый', 'Сиреневый', 'Жёлтый', 'Красный', 'Бирюзовый'], FACES = ['', 'game', 'spark', 'moon', 'brush', 'star', 'mask', 'sound', 'home', 'code'], FACE_N = { game: 'Геймпад', spark: 'Искра', moon: 'Луна', brush: 'Кисть', star: 'Звезда', mask: 'Маска', sound: 'Звук', home: 'Дом', code: 'Код' };
const meNow = () => who.list.find(x => x.id === who.me) || { id: 'main', name: 'Основной', hue: 0, pic: 'spark' };
const face = (o, cls = '') => h('i', { class: 'ava ' + cls, 'data-h': o.hue, 'aria-hidden': 'true' }, o.pic === 'photo' && o.img ? h('img', { src: o.img, alt: '', draggable: false }) : o.pic && o.pic !== 'photo' ? icon(o.pic) : (o.name.trim()[0] || '?').toUpperCase());
const ago = at => { const s = Math.max(0, Math.round((Date.now() - at) / 1000)); return !at ? 'ещё не было' : s < 10 ? 'только что' : s < 60 ? plural(s, 'секунду', 'секунды', 'секунд') + ' назад' : s < 3600 ? plural(Math.round(s / 60), 'минуту', 'минуты', 'минут') + ' назад' : s < 86400 ? plural(Math.round(s / 3600), 'час', 'часа', 'часов') + ' назад' : s < 86400 * 30 ? plural(Math.round(s / 86400), 'день', 'дня', 'дней') + ' назад' : new Date(at).toLocaleDateString(LANG, { day: 'numeric', month: 'long', year: 'numeric' }); };
const agoEl = at => h('time', { class: 'ago', 'data-at': at || 0 }, ago(at));
const sayIt = s => s ? s[0].toUpperCase() + s.slice(1).replace(/\.$/, '') + '.' : '';
const main = b => (b.classList.add('main'), b);
const whoSet = () => { tab = 'who'; send('open', { page: 'settings' }); redrawTab('who'); };
const accOpen = reg => { if (reg !== undefined) accReg = reg; send('open', { page: 'account' }); };

const bWho = h('button', { type: 'button', class: 'ib g', id: 'bWho', 'data-pop': 1, onclick: () => whoTap() }); bMenu.before(bWho);
function drawWho() { const o = meNow(), bad = syn.on && syn.error; bWho.replaceChildren(face(o, 'sm'), ...(syn.on ? [h('b', { class: 'dot' + (bad ? ' bad' : syn.busy ? ' run' : '') })] : [])); bWho.title = `Профиль «${o.name}»` + (syn.on ? bad ? ', синхронизация остановилась' : ', синхронизация включена' : ''); bWho.setAttribute('aria-label', bWho.title); }

// ---------- меню профиля ----------
function whoTap() {
  whoPage = 'main'; send('who'); send('sync'); const w = Math.min(innerWidth - 16, Math.round(340 * S.scale / 100));
  if (openPop('who', under(bWho, w), w, [h('div', { id: 'whoBox' })], 'who-pop')) { bWho.classList.add('on'); whoFill(); clearInterval(whoT); whoT = setInterval(() => { if (popKey !== 'who') return clearInterval(whoT); document.querySelectorAll('.ago').forEach(e => { const t = ago(+e.dataset.at); if (e.textContent !== t) e.textContent = t; }); }, 1000); }
}
const row = (pic, name, sub, fn, end) => h('button', { type: 'button', class: 'who-row g', onclick: fn }, pic, h('span', {}, h('b', {}, name), sub ? h('small', {}, sub) : null), end || null);
const whoGo = p => { whoPage = p; whoFill(); };
function whoFill() {
  const b = $('whoBox'); if (!b) return; const o = meNow();
  const head = (t, back) => h('div', { class: 'vpn-head' }, ib('back', 'Назад', back || (() => whoGo('main'))), h('b', {}, t));
  if (whoPage === 'new' || whoPage === 'edit') b.replaceChildren(head(whoPage === 'new' ? 'Новый профиль' : 'Мой профиль'), whoFormEl(whoPage === 'new', () => { if (whoPage === 'new') closePop(); else whoGo('main'); }));
  else if (whoPage === 'dev') {
    const d = syn.devs.find(x => x.id === whoDev); if (!d) return whoGo('main');
    b.replaceChildren(head(d.name), h('p', { class: 'sub who-note' }, 'Был на связи ', agoEl(d.at)), h('div', { class: 'who-list' }, d.tabs.length ? d.tabs.map(t => row(fav(t.u), t.t || host(t.u), host(t.u), () => { closePop(); send('newTab', { url: t.u }); })) : h('p', { class: 'sub who-note' }, 'Открытых сайтов нет.')));
  } else {
    const others = who.list.filter(x => x.id !== who.me);
    b.replaceChildren(...[
      h('div', { class: 'who-me' }, face(o, 'big'), h('div', {}, h('b', {}, o.name), h('small', {}, acc.mail || 'Профиль на этом компьютере')), ib('brush', 'Имя и аватарка', () => { whoForm = { ...o }; whoGo('edit'); })),
      syn.mailOn && !acc.mail ? row(icon('user'), 'Войти или создать аккаунт', 'По почте и паролю', () => { closePop(); accOpen(); }) : null,
      syn.on ? row(icon('cloud'), syn.busy ? 'Синхронизация…' : syn.error ? 'Синхронизация остановилась' : 'Синхронизация включена', syn.error ? sayIt(syn.error) : agoEl(syn.at), () => send('syncNow'), icon('reload')) : row(icon('cloud'), 'Включить синхронизацию', 'Закладки и темы на всех компьютерах', () => { closePop(); whoSet(); }),
      ...(syn.on && syn.devs.length ? [h('h4', {}, 'Другие устройства'), ...syn.devs.slice(0, 6).map(d => row(icon('layout'), d.name, h('span', {}, syn.tabs ? plural(d.tabs.length, 'вкладка', 'вкладки', 'вкладок') + ', ' : '', agoEl(d.at)), () => { whoDev = d.id; whoGo('dev'); }, icon('fwd')))] : []),
      h('h4', {}, 'Профили'), h('div', { class: 'who-list' }, others.map(x => row(face(x), x.name, x.open ? 'Окно открыто' : '', () => { closePop(); send('whoOpen', { who: x.id }); }))),
      row(icon('plus'), 'Создать профиль', '', () => { whoForm = { name: '', hue: who.list.length % 8, pic: '' }; whoGo('new'); }),
      sep(), item('copy', 'Перенести из другого браузера', () => { tab = 'import'; send('open', { page: 'settings' }); redrawTab('import'); }), item('gear', 'Профили и синхронизация', whoSet)].filter(Boolean));
  }
  const p = pop; p.style.top = Math.round(Math.max(8, Math.min(innerHeight - p.offsetHeight - 8, under(bWho, 0).y))) + 'px'; decorate(p); sendLayout();
}
// Своя картинка: сдвигается пальцем или мышью прямо в кружке, наружу уходит готовый квадрат 256×256
const FACE = 256;
function askPhoto(got) {
  const i = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif' }), end = () => { setTimeout(() => { whoAsk = false; }, 300); };
  i.onchange = async () => {
    end(); const f = i.files[0]; if (!f) return;
    try {
      if (f.size > 60e6) throw 0; const b = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(b.width, b.height)); if (b.width < 8 || b.height < 8) throw 0;
      const c = h('canvas', { width: Math.max(1, Math.round(b.width * k)), height: Math.max(1, Math.round(b.height * k)) }), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, c.width, c.height); b.close(); got(c);
    } catch { toast('Эта картинка не открылась. Подойдут PNG, JPG, WEBP и GIF.'); }
  };
  i.oncancel = end; whoAsk = true; i.click();
}
function cropper(src, hue) {
  const cv = h('canvas', { width: FACE, height: FACE, class: 'ava big', 'data-h': hue, tabIndex: 0, role: 'img', 'aria-label': 'Аватарка. Стрелки сдвигают картинку' }), g = cv.getContext('2d'), base = FACE / Math.min(src.width, src.height); let zoom = 1, x = (FACE - src.width * base) / 2, y = (FACE - src.height * base) / 2;
  const draw = () => { const w = src.width * base * zoom, t = src.height * base * zoom; x = Math.min(0, Math.max(FACE - w, x)); y = Math.min(0, Math.max(FACE - t, y)); g.clearRect(0, 0, FACE, FACE); g.imageSmoothingQuality = 'high'; g.drawImage(src, x, y, w, t); };
  const to = z => { const k = z / zoom, m = FACE / 2; x = m - (m - x) * k; y = m - (m - y) * k; zoom = z; draw(); };
  const rng = h('input', { type: 'range', min: 100, max: 400, step: 1, value: 100, 'aria-label': 'Масштаб', oninput: () => to(rng.value / 100) });
  cv.onpointerdown = e => { if (e.button) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); cv.focus(); let px = e.clientX, py = e.clientY; cv.onpointermove = m => { const k = FACE / cv.getBoundingClientRect().width; x += (m.clientX - px) * k; y += (m.clientY - py) * k; px = m.clientX; py = m.clientY; draw(); }; };
  cv.onpointerup = cv.onpointercancel = () => { cv.onpointermove = null; };
  cv.onwheel = e => { e.preventDefault(); rng.value = +rng.value - Math.sign(e.deltaY) * 12; to(rng.value / 100); };
  cv.onkeydown = e => { const d = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key]; if (d) { e.preventDefault(); x += d[0]; y += d[1]; draw(); } };
  draw(); return { cv, rng, out: () => cv.toDataURL('image/webp', .9) };
}
function whoFormEl(fresh, done) {
  const f = whoForm, prev = h('div', { class: 'who-prev' }), own = h('div', { class: 'who-own' }); let crop = null;
  const see = () => { const on = f.pic === 'photo'; if (on && crop) { crop.cv.dataset.h = f.hue; if (crop.cv.parentNode !== prev) prev.replaceChildren(crop.cv); } else prev.replaceChildren(face({ ...f, name: f.name || 'П' }, 'big')); };
  const load = () => askPhoto(c => { crop = cropper(c, f.hue); f.pic = 'photo'; f.img = ''; faces.redo(); see(); ownFill(); });
  const ownFill = () => {
    const on = f.pic === 'photo', b = (t, pic, fn) => h('button', { type: 'button', class: 'g', onclick: fn }, icon(pic), t);
    own.replaceChildren(...(on ? [crop ? h('label', {}, 'Масштаб', crop.rng) : null, crop ? h('p', { class: 'sub' }, 'Потяни картинку в кружке, чтобы выбрать, что будет видно.') : null, h('div', {}, b('Другая', 'image', load), b('Убрать', 'trash', () => { crop = null; f.img = ''; f.pic = ''; faces.redo(); see(); ownFill(); }))] : [h('div', {}, b('Своя картинка', 'image', () => { if (crop || f.img) { f.pic = 'photo'; faces.redo(); see(); ownFill(); } else load(); }))]).filter(Boolean));
    if (pop && own.isConnected) { pop.style.top = Math.round(Math.max(8, Math.min(innerHeight - pop.offsetHeight - 8, under(bWho, 0).y))) + 'px'; decorate(pop); sendLayout(); }
  };
  const pick = (cls, list, get, put, make) => { const box = h('div', { class: cls, role: 'group' }); const fill = () => box.replaceChildren(...list.map((x, i) => { const b = make(x, i), on = get() === (cls === 'hues' ? i : x); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.onclick = () => { put(cls === 'hues' ? i : x); fill(); see(); ownFill(); }; return b; })); fill(); box.redo = fill; return box; };
  const inp = h('input', { class: 'field', type: 'text', maxLength: 30, placeholder: fresh ? 'Например, Учёба' : 'Имя профиля', 'aria-label': 'Имя профиля', value: f.name, oninput: e => { f.name = e.target.value; see(); }, onkeydown: e => { if (e.key === 'Enter') go(); } });
  const go = () => { send(fresh ? 'whoNew' : 'whoSet', { name: f.name, hue: f.hue, pic: f.pic, img: f.pic === 'photo' ? crop ? crop.out() : f.img : '' }); done(); };
  const faces = pick('faces', FACES, () => f.pic, v => { f.pic = v; }, x => h('button', { type: 'button', class: 'g', 'aria-label': FACE_N[x] || 'Первая буква имени', title: FACE_N[x] || 'Первая буква имени' }, x ? icon(x) : 'Аа')); see(); ownFill(); setTimeout(() => inp.focus());
  return h('div', { class: 'who-form' }, prev, inp, pick('hues', HUES, () => f.hue, v => { f.hue = v; }, (n, i) => h('button', { type: 'button', 'data-h': i, class: 'ava', title: n, 'aria-label': n })), faces, own,
    fresh ? h('p', { class: 'sub' }, 'Откроется в новом окне. Закладки, история, входы на сайты и тема там будут свои.') : null, main(btn(fresh ? 'Создать' : 'Сохранить', go)));
}

// ---------- настройки ----------
const toggle = (k, name, hint) => opt(name, hint, h('button', { class: 'sw', type: 'button', role: 'switch', 'aria-checked': String(!!syn[k]), 'aria-label': name, onclick: () => send('syncOpt', { k, on: !syn[k] }) }));
const copyText = async t => { try { await navigator.clipboard.writeText(t); } catch { const a = h('textarea', { value: t }); document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); } toast('Скопировано'); };
const cloudRows = () => h('div', { class: 'clouds', role: 'group', 'aria-label': 'Папка' }, syn.clouds.map((c, i) => h('button', { type: 'button', class: 'g' + (i === synPick ? ' on' : ''), 'aria-pressed': String(i === synPick), onclick: () => { synPick = i; synRedraw(); } }, cloudPic(c.name), h('span', {}, h('b', {}, c.name), h('small', {}, c.path)), i === synPick ? icon('tick') : null)),
  !syn.clouds.length ? h('p', { class: 'sub' }, 'Не нашёл папку облака. Поставь Google Диск, OneDrive или Яндекс Диск на оба компьютера. Или выбери папку сам.') : null, btn(syn.clouds.length ? 'Другая папка' : 'Выбрать папку', () => send('syncPick')));
const synRedraw = () => { redrawTab('who'); if (cur()?.url === 'tensei:account') accDraw(); };
function whoSect() {
  return [h('p', { class: 'sub' }, 'В каждом профиле свои закладки, история, входы на сайты, расширения и тема. Открывается он отдельным окном.'),
    h('div', { class: 'who-cards' }, who.list.map(x => h('div', { class: 'who-card' }, face(x, 'big'), h('div', {}, h('b', {}, x.name), h('small', {}, x.id === who.me ? 'Это окно' : x.open ? 'Окно открыто' : 'Закрыт')), h('div', { class: 'btns' }, x.id === who.me ? btn('Изменить', () => { whoForm = { ...x }; whoTap(); whoGo('edit'); }) : btn(x.open ? 'Показать' : 'Открыть', () => send('whoOpen', { who: x.id })), x.id === who.me || x.id === 'main' ? null : dropBtn(x)))),
      h('button', { type: 'button', class: 'who-card who-new', onclick: () => { whoForm = { name: '', hue: who.list.length % 8, pic: '' }; whoTap(); whoGo('new'); } }, icon('plus'), h('b', {}, 'Создать профиль'))),
    syn.mailOn ? sub('Аккаунт', 'user') : null, syn.mailOn ? acc.mail ? opt(acc.mail, syn.on && !syn.acc ? 'Синхронизация пока держится на секретной фразе, а не на аккаунте.' : 'Синхронизация зашифрована паролем от этого аккаунта.', h('div', { class: 'btns' }, syn.acc ? null : btn(syn.on ? 'Перевести на аккаунт' : 'Выбрать папку', () => { send('accFolder'); accOpen(); }), btn('Выйти', () => accOpen()))) : opt('Вход по почте', 'Тогда на втором компьютере хватит почты и пароля, фраза не понадобится.', h('div', { class: 'btns' }, btn('Войти', () => accOpen(false)), main(btn('Регистрация', () => accOpen(true))))) : null,
    sub('Синхронизация', 'cloud'), ...(syn.on ? synOn() : synOff())];
}
const dropBtn = x => { const b = twice('Удалить', () => send('whoDrop', { who: x.id })); b.title = 'Закладки, история и входы этого профиля пропадут навсегда'; b.addEventListener('click', () => { if (b.textContent === 'Точно?') toast(`Закладки, история и входы профиля «${x.name}» пропадут навсегда`); }); return b; };
// Что победит, если в папке уже есть общие настройки. По умолчанию у нового компьютера общие, у знакомого свои.
const mineNow = () => synMine ?? !!syn.had;
const mineRow = () => opt('Темы и настройки', mineNow() ? 'Остальные компьютеры станут выглядеть как этот.' : 'Этот компьютер станет выглядеть как остальные.', h('div', { class: 'seg gb' }, [[false, 'Общие'], [true, 'Отсюда']].map(([v, n]) => h('button', { type: 'button', class: 'g' + (mineNow() === v ? ' on' : ''), 'aria-pressed': String(mineNow() === v), onclick: () => { synMine = v; synRedraw(); } }, n))));
function synGo(o) { if (!syn.clouds[synPick]) { toast('Сначала выбери папку'); return; } synSay = ''; synAnew = false; send('syncStart', { cloud: synPick, mine: mineNow(), ...o }); }
const anewBtn = o => synAnew ? twice('Начать отсюда', () => synGo({ ...o(), anew: true })) : null;
function synOff() {
  const inp = h('input', { class: 'field', id: 'synPhrase', type: 'text', spellcheck: false, autocomplete: 'off', placeholder: 'XXXX-XXXX-XXXX-XXXX-XXXX', 'aria-label': 'Секретная фраза', value: synText, oninput: e => { synText = e.target.value; } });
  const go = main(btn(syn.busy ? 'Подключаю…' : 'Включить', () => synGo({ phrase: synText, join: synJoin }))); go.disabled = !!syn.busy;
  if (!synJoin && !synText) send('syncPhrase');
  return [h('p', { class: 'sub' }, 'TenseiM кладёт зашифрованный файл в папку твоего облака, а облако само переносит его на другие компьютеры. Без секретной фразы файл никто не прочитает, даже само облако.'),
    h('div', { class: 'seg gb wide' }, [[false, 'Это первый компьютер'], [true, 'Уже включена на другом']].map(([v, n]) => h('button', { type: 'button', class: 'g' + (synJoin === v ? ' on' : ''), 'aria-pressed': String(synJoin === v), onclick: () => { if (synJoin === v) return; synJoin = v; synText = ''; synSay = ''; synAnew = false; redrawTab('who'); } }, n))),
    h('h4', {}, synJoin ? 'Та же папка облака' : 'Папка облака'), cloudRows(), h('h4', {}, 'Секретная фраза'),
    h('p', { class: 'sub' }, synJoin ? 'Открой TenseiM на первом компьютере: «Профили и синхронизация», потом «Показать фразу».' : 'Запиши её, на втором компьютере она понадобится. Если забудешь, восстановить не получится. Можно придумать свою: минимум 12 букв и цифр.'),
    h('div', { class: 'extadd' }, inp, synJoin ? null : btn('Скопировать', () => copyText(synText))), synJoin ? h('p', { class: 'sub' }, 'Закладки и история с разных компьютеров сложатся вместе.') : null, synJoin || syn.had ? mineRow() : null,
    synSay || syn.error ? h('p', { class: 'extwarn', role: 'alert' }, sayIt(synSay || syn.error)) : null, h('div', { class: 'btns synbtn' }, anewBtn(() => ({ phrase: synText, join: synJoin })), go)];
}
function synOn() {
  const name = h('input', { class: 'field', type: 'text', maxLength: 40, value: syn.name, 'aria-label': 'Имя этого компьютера', onchange: e => send('syncName', { name: e.target.value }) });
  return [opt(syn.error ? 'Остановилась' : syn.busy ? 'Обновляю…' : 'Работает', syn.error ? sayIt(syn.error) : h('span', {}, 'Последний раз: ', agoEl(syn.at), '. Папка: ' + syn.folder), btn('Обновить сейчас', () => send('syncNow'))), opt('Имя этого компьютера', 'Так он называется на других твоих устройствах.', name),
    syn.acc ? null : opt('Секретная фраза', synShow ? h('b', { class: 'phrase' }, synShow) : 'Понадобится, чтобы подключить ещё один компьютер.', synShow ? h('div', { class: 'btns' }, btn('Скопировать', () => copyText(synShow)), btn('Скрыть', () => { synShow = ''; redrawTab('who'); })) : btn('Показать фразу', () => send('syncPhrase'))),
    sub('Что синхронизировать', 'copy'), toggle('marks', 'Закладки', 'Вместе с порядком, значками и цветами.'), toggle('hist', 'История', 'Очистишь её здесь, и она пропадёт на всех устройствах.'), toggle('set', 'Темы и настройки', 'Своя картинка на обоях, размеры панелей и память у каждого компьютера остаются свои.'), toggle('tabs', 'Открытые вкладки', 'Их список видно в меню профиля на других устройствах. Приватные вкладки никуда не попадают.'), toggle('ext', 'Список расширений', 'На другой компьютер их нужно поставить самому.'),
    h('p', { class: 'sub gap' }, 'Пароли и входы на сайты не передаются. На втором компьютере придётся один раз войти на каждый сайт.'),
    sub('Другие устройства', 'layout'), ...(syn.devs.length ? syn.devs.map(d => opt(d.name, h('span', {}, 'Был на связи ', agoEl(d.at)), twice('Убрать', () => send('syncDrop', { dev: d.id })))) : [h('p', { class: 'sub' }, 'Пока здесь только этот компьютер. На втором включи синхронизацию с той же папкой' + (syn.acc ? ', почтой и паролем.' : ' и фразой.'))]),
    opt('Выключить синхронизацию', 'На этом компьютере всё останется. Зашифрованную копию можно сразу убрать из облака.', h('div', { class: 'btns' }, twice('Выключить', () => send('syncOff')), twice('Выключить и убрать копию', () => send('syncOff', { wipe: true }))))];
}
SECT.who = ['user', 'Профили и синхронизация', whoSect]; { const e = SECT.import, a = SECT.keys, b = SECT.about; delete SECT.import; delete SECT.keys; delete SECT.about; Object.assign(SECT, { import: e, keys: a, about: b }); }

// Расширения с других устройств: только предложение, установка обычная, с показом прав
const extSectWas = SECT.ext[2]; SECT.ext[2] = () => [...extSectWas(), ...(syn.on && syn.exts.length ? [sub('На других устройствах', 'cloud'), ...syn.exts.map(x => opt(x.name, '', btn('Поставить здесь', () => extTake('https://chromewebstore.google.com/detail/' + x.id))))] : [])];

// ---------- вход по почте ----------
let accT = 0, accMailText = '', accLast = '';
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function accPage() { accLast = ''; clearInterval(accT); const c = h('div', { class: 'card acc', id: 'accCard' }); setTimeout(() => { send('sync'); accDraw(); }); return h('div', { class: 'page hero left' }, c); }
function accDraw() {
  const c = $('accCard'); if (!c) return; clearInterval(accT);
  const say = acc.error || (acc.step === 'form' || acc.step === 'code' ? '' : synSay), warn = h('p', { class: 'extwarn', role: 'alert' }, sayIt(say)), field = (id, name, props) => [h('label', { for: id }, name), h('input', { class: 'field', id, ...props })]; let kids, foc = '';
  if (acc.step === 'code') {
    const cells = h('span', { class: 'cells', 'aria-hidden': 'true' }, Array.from({ length: 6 }, () => h('i'))), left = h('span', {}), again = btn('', () => send('accAgain'));
    const inp = h('input', { id: 'accCode', inputMode: 'numeric', autocomplete: 'one-time-code', maxLength: 12, 'aria-label': 'Код из письма, шесть цифр', disabled: acc.busy || acc.dead, oninput: () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 6); fill(); if (inp.value.length === 6) send('accCode', { code: inp.value }); }, onfocus: () => fill(), onblur: () => fill() });
    const fill = () => [...cells.children].forEach((e, i) => { e.textContent = inp.value[i] || ''; e.classList.toggle('at', document.activeElement === inp && i === Math.min(5, inp.value.length)); });
    const box = h('div', { class: 'codebox' + (acc.busy ? ' busy' : acc.dead ? ' dead' : '') }, cells, inp); if (acc.busy) inp.value = c.dataset.code || ''; else if (acc.error && S.anim !== 'off') box.classList.add('no'); inp.addEventListener('input', () => { c.dataset.code = inp.value; });
    const tick = () => { const t = acc.until - Date.now(), a = acc.again - Date.now(); left.textContent = acc.dead || t <= 0 ? 'Код больше не действует' : 'Код действует ещё ' + mmss(t); again.disabled = a > 0 || !!acc.busy; again.textContent = a > 0 ? 'Отправить ещё раз через ' + mmss(a) : 'Отправить ещё раз'; }; tick(); accT = setInterval(() => $('accCard') && acc.step === 'code' ? tick() : clearInterval(accT), 1000);
    kids = [h('h1', {}, 'Код из письма'), h('p', {}, 'Отправили шесть цифр на ', h('b', {}, acc.mail), '. Не видишь письма? Загляни в «Спам».'), box, h('p', { class: 'left' }, left, h('br'), 'Никому не говори код, даже поддержке.'), warn, h('div', { class: 'btns' }, btn('Назад', () => send('accCancel')), again)]; setTimeout(fill); foc = 'accCode';
  } else if (acc.step === 'folder') {
    const pass = !acc.reg && synSay && !synAnew ? field('accPass', 'Пароль ещё раз', { type: 'password', autocomplete: 'current-password', maxLength: 128 }) : [];
    const go = main(btn(syn.busy ? 'Подключаю…' : 'Включить синхронизацию', () => { if (syn.clouds[synPick] && $('accPass')?.value) send('accPass', { password: $('accPass').value }); synGo({ acc: true }); })); go.disabled = !!syn.busy;
    const move = syn.on && !syn.acc;
    kids = [h('h1', {}, acc.reg ? 'Аккаунт создан' : 'Почта подтверждена'), h('p', {}, acc.reg ? 'Осталось выбрать папку облака. Там будет лежать зашифрованная копия, и открыть её можно только твоим паролем.' : 'Выбери ту же папку облака, что и на первом компьютере.'), move ? h('p', { class: 'sub' }, 'Вместо секретной фразы синхронизация будет работать через аккаунт. На других компьютерах войди с той же почтой и паролем: по фразе они этот больше не увидят.') : null, cloudRows(), !acc.reg || syn.had ? mineRow() : null, ...pass, warn, h('div', { class: 'btns' }, btn('Позже', () => send('accLater')), anewBtn(() => ({ acc: true })), go)].filter(Boolean);
  } else if (acc.step === 'in') kids = [h('h1', {}, 'Ты в аккаунте'), h('p', {}, h('b', {}, acc.mail)), h('p', {}, syn.acc ? 'Синхронизация включена.' : syn.on ? 'Синхронизация пока держится на секретной фразе, а не на аккаунте.' : 'Синхронизация ещё не включена: сначала выбери папку облака.'), h('div', { class: 'btns' }, main(syn.acc ? btn('Профили и синхронизация', whoSet) : btn(syn.on ? 'Перевести на аккаунт' : 'Выбрать папку', () => send('accFolder')))),
    h('p', { class: 'left' }, 'Если выйти, закладки и история останутся в этом профиле, и их увидит тот, кто войдёт здесь следующим. Можешь сразу их стереть: на других компьютерах и в облаке всё сохранится.'), h('div', { class: 'btns' }, twice('Выйти', () => send('accOut')), twice('Выйти и стереть здесь', () => send('accOut', { wipe: true })))];
  else {
    const f = h('form', { onsubmit: e => { e.preventDefault(); accMailText = $('accMail').value; send('accStart', { mail: accMailText, password: $('accWord').value, reg: accReg }); } }, ...field('accMail', 'Почта', { type: 'email', autocomplete: 'username', required: true, maxLength: 254, placeholder: 'name@example.com', value: accMailText }), ...field('accWord', 'Пароль', { type: 'password', autocomplete: accReg ? 'new-password' : 'current-password', required: true, maxLength: 128, minLength: accReg ? 10 : 1, placeholder: accReg ? 'От 10 знаков' : '' }),
      h('p', { class: 'left' }, accReg ? 'Пароль остаётся только на этом компьютере, восстановить его мы не сможем. Лучше запиши.' : 'Те же почта и пароль, что на первом компьютере.'), warn, main(h('button', { type: 'submit', class: 'btn', disabled: acc.busy }, acc.busy ? 'Отправляю письмо…' : 'Получить код')));
    kids = [h('h1', {}, accReg ? 'Регистрация' : 'Вход'), h('p', {}, accReg ? 'С аккаунтом закладки, история и темы будут одинаковыми на всех твоих компьютерах.' : 'Подключи этот компьютер к своему аккаунту TenseiM.'), f, h('button', { type: 'button', class: 'link', onclick: () => { accReg = !accReg; acc.error = ''; accMailText = $('accMail').value; accDraw(); } }, accReg ? 'Уже есть аккаунт? Войти' : 'Нет аккаунта? Регистрация')]; foc = accMailText ? 'accWord' : 'accMail';
  }
  const keep = c.querySelector('#accWord')?.value; c.replaceChildren(logo(), ...kids); if (acc.step === 'form' && keep && $('accWord')) $('accWord').value = keep;
  const step = acc.step + acc.busy + !!acc.error; if (foc && step !== accLast) $(foc)?.focus(); accLast = step; decorate(c);
}

// ---------- сообщения от браузера ----------
Object.assign(ON, {
  who(m) { who = m; drawWho(); if (popKey === 'who' && whoPage === 'main') whoFill(); redrawTab('who'); },
  sync(m) {
    const typing = document.activeElement, id = typing?.id, at = typing?.selectionStart, off = m.mailOn === false && syn.mailOn !== false, same = JSON.stringify({ ...syn, at: 0, busy: 0 }) === JSON.stringify({ ...m, at: 0, busy: 0 }); syn = m; if (synPick >= m.clouds.length) synPick = 0; drawWho(); if (off && cur()?.url === 'tensei:account') { shown = ''; drawStage(); } if (popKey === 'who' && whoPage !== 'new' && whoPage !== 'edit') whoFill();
    if (cur()?.url === 'tensei:settings' && ['who', 'ext'].includes(tab) && !(tab === 'ext' && same) && !(typing?.closest?.('.opt') && typing.matches('input')) && !document.querySelector('.set .body [data-armed]')) { drawSettings(false); if (id === 'synPhrase' && $(id)) { $(id).focus(); $(id).setSelectionRange(at, at); } }
    if (!same || m.busy) { if (acc.step !== 'code' && acc.step !== 'form') accDraw(); } else if (acc.step === 'folder') accDraw();
  },
  syncPhrase(m) { if (m.mine) synShow = m.text; else if (!synJoin && !synText) synText = m.text; redrawTab('who'); },
  syncFail(m) { synSay = m.text; synAnew = !!m.anew; synRedraw(); }, syncDone(m) { synText = synSay = synShow = ''; synAnew = false; synMine = null; toast(m.join ? 'Компьютер подключён, собираю всё вместе' : 'Синхронизация включена'); },
  acc(m) { acc = m; if (m.step === 'form') accReg = m.mail ? m.reg : accReg; accDraw(); drawWho(); redrawTab('who'); if (popKey === 'who' && whoPage === 'main') whoFill(); },
  // Настройки с другого устройства: берём только знакомые и того же вида
  syncSet(m) {
    let n = 0; for (const [k, v] of Object.entries(m.set)) if (k in DEF && typeof v === typeof DEF[k] && Array.isArray(v) === Array.isArray(DEF[k]) && v !== null) { S[k] = v; n++; }
    if (!n) return; if (!FONTS[S.font]) S.font = DEF.font; if (S.custom.length !== 3 || S.custom.some(c => !/^#[0-9a-f]{6}$/i.test(c))) S.custom = [...DEF.custom]; animeAsk(picId()); restyle(); fillTiles(); shieldSend(); drawVpn(); sendLayout();
  }
});
drawWho();

// Узкое окно: лишние кнопки прячутся (они есть в меню), чтобы кнопки окна не уехали за край
const barFit = () => {
  const bar = $('bar'), all = [...document.querySelectorAll('#tools > .ib, #barL > .ib')].filter(x => x !== bMenu && x !== bWho); all.forEach(x => x.classList.remove('tight')); bar.classList.remove('slim');
  for (const x of [bPerf, bDl, ...all.filter(b => ![bPerf, bDl, bMode, $('bVpn')].includes(b)).reverse(), bMode, $('bVpn')]) { if (bar.scrollWidth <= bar.clientWidth) break; x?.classList.add('tight'); }
  if (bar.scrollWidth > bar.clientWidth) bar.classList.add('slim'); if (booted && S.bar) tbShade();
};
const barRo = new ResizeObserver(barFit); [$('bar'), $('nav'), $('wins'), bMenu, bMode, bWho].forEach(x => barRo.observe(x)); new MutationObserver(barFit).observe($('tools'), { subtree: true, childList: true, attributeFilter: ['hidden'] });
