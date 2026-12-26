'use strict';
// Пароли, перевод страниц и язык интерфейса. Сами пароли сюда не попадают: страница получает один пароль и только после подтверждения Windows.
let pwL = null, pwNever = [], pwBroken = false, pwBusy = false, pwFind = '', pwShown = {}, pwForm = null, pwRes = null, pwMore = 100, pwHow = false;
const pwBtns = h('button', { type: 'button', id: 'keyb', 'data-pop': 1, 'aria-label': 'Пароли этого сайта', title: 'Пароли этого сайта', onclick: () => pwPop() }, icon('key')); pwBtns.hidden = true; ($('shield') || $('star')).before(pwBtns);
const passGo = () => { tab = 'pass'; shown = ''; send('open', { page: 'settings' }); };
Object.assign(ON, {
  pw(m) { pwL = m.list; pwNever = m.never; pwBroken = m.broken; pwBusy = m.busy; for (const k in pwShown) if (!pwL.some(r => r.id === k)) delete pwShown[k]; redrawTab('pass'); if (popKey === 'pw') closePop(); },
  pwOne(m) { if (m.edit) { const r = pwL.find(x => x.id === m.id); pwForm = { row: m.id, host: r.h, user: r.u, pass: m.pass }; drawSettings(false); $('pwHost')?.focus(); return; } pwShown[m.id] = m.pass; pwDraw(); setTimeout(() => { if (pwShown[m.id]) { delete pwShown[m.id]; pwDraw(); } }, 30000); },
  pwNo(m) { const e = $('pwErr'); if (e) e.textContent = m.text; else toast(m.text); },
  pwDone() { pwForm = null; redrawTab('pass'); },
  pwIn(m) { pwRes = m; pwHow = false; redrawTab('pass'); },
  pwAsk(m) {
    $('pwAsk')?.remove(); const end = act => { e.remove(); sendLayout(); if (act) send('pwAns', { token: m.token, act }); };
    const e = h('div', { id: 'pwAsk', class: 'float', role: 'dialog', 'aria-label': 'Сохранить пароль' }, h('div', { class: 'pwq' }, icon('key'), h('div', {}, h('b', {}, m.upd ? `Обновить пароль для ${m.host}?` : `Сохранить пароль для ${m.host}?`), h('div', { class: 'sub' }, m.user || 'Без логина'))),
      h('div', { class: 'btns' }, Object.assign(btn('Никогда', () => end('never')), { title: 'Больше не предлагать на этом сайте' }), btn('Не сейчас', () => end('no')), main(btn(m.upd ? 'Обновить' : 'Сохранить', () => end('yes')))));
    document.body.append(e); decorate(e); e.style.left = Math.round(innerWidth - e.offsetWidth - 20) + 'px'; e.style.top = Math.round($('bar').getBoundingClientRect().bottom + 10) + 'px'; sendLayout(); setTimeout(() => e.isConnected && end(), 55000);
  },
  tr(m) { trGo(m.words, m.id); }
});
{ const was = ON.tabs; ON.tabs = m => { was(m); pwBtns.hidden = !cur()?.pw; }; }

function pwPop() {
  const b = pwBtns.getBoundingClientRect(), w = popW(), site = host(cur().url);
  const list = (pwL || []).filter(r => r.h === site);
  if (!pwL) { const go = ON.pw; ON.pw = m => { ON.pw = go; go(m); pwPop(); }; send('pwList'); return; }
  const p = openPop('pw', { x: b.left - 20, y: b.bottom + 10 }, w, [h('h4', {}, 'Войти на ' + site), h('div', { class: 'who-list' }, list.map(r => row(icon('user'), r.u || 'Без логина', '', () => { closePop(); send('pwFill', { row: r.id }); }))), sep(), item('key', 'Все пароли', passGo)], 'pw-pop'); if (p) pwBtns.classList.add('on');
}

// Перевод делает Google: он открывает страницу у себя, поэтому перед первым разом говорим об этом прямо
function trGo(words = '', id) {
  const go = () => send('translate', { words, ...(id ? { id } : {}) }); if (S.trOk) return go();
  toast(words ? 'Текст увидит Google Переводчик.' : 'Переводит Google. Он узнает адрес страницы и откроет её у себя, без твоего входа на сайт.', 'Перевести', () => { set('trOk', true, true); go(); });
}

function pwDraw() {
  const box = $('pwList'); if (!box) return; const q = pwFind.toLowerCase(), l = (pwL || []).filter(r => !q || (r.s + ' ' + r.h + ' ' + r.u).toLowerCase().includes(q));
  if (!pwL?.length) return box.replaceChildren(blank('key', 'Паролей пока нет', 'Войди на любой сайт, и TenseiM предложит запомнить пароль. Или перенеси их из другого браузера.'));
  if (!l.length) return box.replaceChildren(blank('key', 'Ничего не нашлось', 'Попробуй написать по-другому.'));
  const drop = r => { const b = ib('trash', 'Удалить', () => { const sure = btn('Точно?', () => send('pwDrop', { row: r.id })); b.replaceWith(sure); sure.focus(); setTimeout(() => sure.isConnected && sure.replaceWith(b), 3000); }); return b; };
  keepFocus(box, () => swap(box, [...l.slice(0, pwMore).map(r => h('div', { class: 'pw-row' }, fav('https://' + r.h + '/'), h('div', {}, h('b', {}, r.s), h('small', {}, r.u || 'Без логина'), pwShown[r.id] != null ? h('code', {}, pwShown[r.id]) : null),
    ib('eye', pwShown[r.id] != null ? 'Скрыть пароль' : 'Показать пароль', () => { if (pwShown[r.id] != null) { delete pwShown[r.id]; pwDraw(); } else send('pwShow', { row: r.id, act: 'show' }); }), ib('copy', 'Скопировать пароль', () => send('pwShow', { row: r.id, act: 'copy' })), ib('pen', 'Изменить', () => send('pwShow', { row: r.id, act: 'edit' })), drop(r))),
    ...(l.length > pwMore ? [btn('Показать ещё', () => { pwMore += 200; pwDraw(); })] : [])], { key: e => e.querySelector('b')?.textContent + e.querySelector('small')?.textContent }));
}
function pwEdit() {
  const f = pwForm, inp = (k, id, text, type, holder = '') => h('label', {}, h('span', {}, text), h('input', { class: 'field', id, type, value: f[k], spellcheck: false, autocomplete: 'off', placeholder: holder, oninput: e => { f[k] = e.target.value; $('pwErr').textContent = ''; } }));
  const form = h('form', { class: 'pw-form', onsubmit: e => { e.preventDefault(); send('pwSave', { ...(f.row ? { row: f.row } : {}), host: f.host, user: f.user, pass: f.pass }); } }, inp('host', 'pwHost', 'Сайт', 'text', 'example.com'), inp('user', 'pwUser', 'Логин или почта', 'text'), inp('pass', 'pwPass', 'Пароль', f.row ? 'text' : 'password'),
    h('p', { class: 'sub bad', id: 'pwErr', role: 'alert' }), h('div', { class: 'btns' }, main(h('button', { class: 'btn', type: 'submit' }, 'Сохранить')), btn('Отмена', () => { pwForm = null; drawSettings(false); })));
  return form;
}
function passSect() {
  if (!pwL) send('pwList'); setTimeout(pwDraw);
  const n = pwRes, card = n ? h('div', { class: 'pw-card', role: 'status' }, h('b', {}, 'Добавлено: ' + n.add), h('p', { class: 'sub' }, [n.had ? 'Уже были: ' + n.had + '.' : '', n.bad ? 'Не подошли: ' + n.bad + '.' : '', `В файле «${n.name}» все пароли лежат открытым текстом. Если он больше не нужен, лучше удалить.`].filter(Boolean).join(' ')), h('div', { class: 'btns' }, main(btn('Удалить файл', () => { send('pwWipe'); pwRes = null; drawSettings(false); })), btn('Оставить', () => { pwRes = null; drawSettings(false); }))) : null;
  return [h('p', { class: 'sub' }, 'Пароли лежат только на этом компьютере, в зашифрованном файле. В синхронизацию они не попадают. Перед тем как показать пароль, Windows проверит, что это ты.'),
    pwBusy ? h('p', { class: 'sub bad' }, 'Файл с паролями занят другой программой. Пароли целы, перезапусти TenseiM.') : pwBroken ? h('p', { class: 'sub bad' }, 'Старый список паролей не открылся. Так бывает после переустановки Windows или на другом компьютере: ключ был только у прежней Windows. Если пароли есть в файле или остались в другом браузере, перенеси их сюда. Если нет, придётся войти на сайты заново.') : null,
    h('div', { class: 'btns synbtn' }, main(btn('Перенести из браузера', () => { pwHow = !pwHow; pwRes = null; drawSettings(false); })), btn('Добавить', () => { pwForm = { host: '', user: '', pass: '' }; drawSettings(false); $('pwHost').focus(); }), pwL?.length ? btn('Выгрузить в файл', () => send('pwOut')) : ''),
    pwHow ? h('div', { class: 'pw-card' }, h('b', {}, 'Как перенести'), h('p', { class: 'sub' }, 'Другие браузеры сами пароли не отдадут, зато умеют сохранять их в файл CSV. Сохрани такой файл и выбери его здесь.'),
      h('ul', { class: 'sub how' }, h('li', {}, brandPic('chrome'), 'Chrome: «Google Менеджер паролей» → «Настройки» → «Экспорт паролей»'), h('li', {}, brandPic('edge'), 'Edge: «Настройки» → «Пароли» → «⋯» → «Экспорт паролей»'), h('li', {}, brandPic('firefox'), 'Firefox: меню → «Пароли» → «⋯» → «Экспортировать пароли»')), h('div', { class: 'btns' }, main(btn('Выбрать файл', () => send('pwIn'))))) : null, card, pwForm ? pwEdit() : null,
    sw('askPw', 'Предлагать сохранять пароли', 'После того как войдёшь на сайт. В приватных вкладках не спросит.'), sw('fillPw', 'Подставлять пароль сам', 'Когда нажмёшь на поле входа. Если выключить, останется кнопка с ключом в адресной строке.'),
    sub('Сохранённые', 'key'), finder('Найти сайт или логин', q => { pwFind = q; pwDraw(); }), h('div', { id: 'pwList' }),
    pwNever.length ? opt('Здесь не предлагать', 'Нажми на сайт, и TenseiM снова начнёт предлагать.', h('div', { class: 'chips' }, pwNever.map(d => h('button', { type: 'button', class: 'chip', onclick: () => send('pwNever', { host: d }) }, d, icon('x'))))) : null];
}

// Названия языков не переводятся, поэтому записаны кодами: «Русский» и «Українська»
const LANGS = [['ru', '\u0420\u0443\u0441\u0441\u043a\u0438\u0439'], ['uk', '\u0423\u043a\u0440\u0430\u0457\u043d\u0441\u044c\u043a\u0430'], ['en', 'English']];
function langSect() {
  return [h('p', { class: 'sub' }, 'Язык сменится сразу, вкладки не закроются.'), h('div', { class: 'imp' }, LANGS.map(([k, n]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(k === LANG), class: k === LANG ? 'on' : '', lang: k, onclick: () => { if (k === LANG) return; S.lang = k; send('settings', { data: S }); send('lang', { code: k }); } }, h('span', { class: 'code' }, { ru: 'RU', uk: 'UA', en: 'EN' }[k]), h('span', {}, h('b', {}, n)), h('i', { class: 'box' }, k === LANG ? icon('tick') : null)))),
    sys.lang && sys.lang !== LANG ? opt('Язык сайтов', 'Сайты и меню правой кнопки перейдут на этот язык после перезапуска. Вкладки вернутся.', btn('Перезапустить', () => send('langRestart'))) : null,
    withPic('google', opt('Перевод страниц', 'Нажми на странице правой кнопкой и выбери «Перевести страницу». Переведёт на язык браузера.', null))];
}
{ const all = Object.entries(SECT); for (const k of Object.keys(SECT)) delete SECT[k]; for (const [k, s] of all) { if (k === 'speed') SECT.lang = ['globe', 'Язык · Language', langSect]; SECT[k] = s; if (k === 'priv') SECT.pass = ['key', 'Пароли', passSect]; } }
