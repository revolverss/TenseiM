'use strict';
// Раздел «О браузере»: обновления, связь с Windows. Раздел «Перенос данных».

let sys = { def: false, auto: false, ver: '' }, upd = { state: '' }, imports = null, impNote = {};
const redrawTab = t => { if (cur()?.url === 'tensei:settings' && tab === t) drawSettings(false); };
Object.assign(ON, {
  sys(m) { sys = m; redrawTab('about'); },
  upd(m) {
    const p = upd; upd = m; if (m.state !== 'found' || !m.quiet) $('news')?.remove(); if (m.state === 'load' && p.state === 'load' && $('updText')) { put($('updText'), updText()); const b = document.querySelector('.updbar i'); if (b) b.style.transform = `scaleX(${(upd.p || 0) / 100})`; return; } redrawTab('about');
    if (m.state === 'found' && m.quiet && !(cur()?.url === 'tensei:settings' && tab === 'about')) newsToast();
  },
  imports(m) { imports = m.list; if (!impSel) impSel = new Set(imports.length === 1 ? [imports[0].id] : []); redrawTab("import"); },
  imported(m) { if (!m.id) { impBusy = false; impSel = new Set(); } else impNote[m.id] = m.error ? m.error : (m.who ? `Создан профиль «${m.name}». ` : "") + (m.marks || m.hist ? `Перенесено: ${plural(m.marks, "закладка", "закладки", "закладок")}, ${plural(m.hist, "запись", "записи", "записей")} истории.` : m.full ? "" : "Всё уже перенесено, нового ничего нет.") + (m.full ? " В истории уже 5000 записей, остальное не влезло." : ""); redrawTab("import"); },
  copies(m) { const was = JSON.stringify(copies); copies = m.list; if (was !== JSON.stringify(copies)) redrawTab('import'); }
});
const updText = () => ({ check: 'Проверяю…', latest: `У тебя самая новая версия, ${sys.ver}.`, found: `Вышла версия ${upd.ver}, весит ${sizeOf(upd.size)}. Закладки и настройки останутся.`, load: `Скачиваю версию ${upd.ver}: ${upd.p || 0}%`, ready: `Версия ${upd.ver} готова. Она включится после перезапуска, вкладки вернутся.`, error: 'Не получилось: ' + upd.text }[upd.state] || 'При каждом запуске TenseiM смотрит на GitHub, нет ли новой версии.');
const updBar = () => { const i = h('i'); i.style.transform = `scaleX(${(upd.p || 0) / 100})`; return h('div', { class: 'updbar' }, i); };
const updBtn = () => upd.state === 'found' ? btn('Обновить', () => send('updGo')) : upd.state === 'ready' ? btn('Перезапустить', () => send('updRestart')) : ['check', 'load'].includes(upd.state) ? null : btn('Проверить обновления', () => send('updCheck'));
function newsToast() {
  $('news')?.remove(); const e = h('div', { id: 'news', class: 'float', role: 'status' }, h('div', {}, h('b', {}, 'Вышла версия ' + upd.ver), h('div', { class: 'sub' }, 'Закладки и настройки останутся.')), btn('Обновить', () => { end(); tab = 'about'; shown = ''; send('open', { page: 'settings' }); send('updGo'); }), h('button', { type: 'button', class: 'ib', title: 'Не сейчас', 'aria-label': 'Не сейчас', onclick: () => end() }, icon('x')));
  const end = () => popGone(e); document.body.append(e); decorate(e); e.style.left = innerWidth - e.offsetWidth - 24 + 'px'; e.style.top = innerHeight - e.offsetHeight - 24 + 'px'; sendLayout(); setTimeout(() => e.isConnected && end(), 15000);
}
const brand = n => h('img', { src: `brand/${n}.svg${location.search}`, alt: '', draggable: false }), go = url => () => send('newTab', { url });
const product = (pic, name, what, url) => h('div', { class: 'opt prod' }, h('div', {}, brand(pic), h('div', {}, name, h('div', { class: 'sub' }, what))), url ? btn('Открыть', go(url)) : h('span', { class: 'sub' }, 'Этот браузер'));
const aboutSect = reset => [
  h('div', { class: 'about' }, logo(), h('span', { class: 'chip' }, 'Версия ' + sys.ver)), h('p', { class: 'sub' }, 'Тенсей (転生) значит «перерождение».'),
  h('div', { class: 'opt' }, h('div', { id: 'updText', role: 'status' }, updText()), upd.state === 'load' ? updBar() : updBtn() || ''), sw('updates', 'Проверять при запуске', 'Новая версия не поставится, пока не нажмёшь кнопку.'),
  sub('Вместе с Windows', 'layout'), withPic('windows', opt('Браузер по умолчанию', sys.def ? 'Ссылки из других программ будут открываться здесь.' : 'Сейчас откроется окно Windows. Нажми там «Установить по умолчанию».', sys.def ? h('span', { class: 'sub' }, 'Уже выбран') : btn('Сделать основным', () => send('defBrowser')))),
  opt('Запускать вместе с Windows', 'TenseiM откроется сам, как только войдёшь в Windows.', h('button', { class: 'sw', type: 'button', role: 'switch', 'aria-checked': String(sys.auto), 'aria-label': 'Запускать вместе с Windows', onclick: () => send('autorun', { on: !sys.auto }) })),
  sys.auto ? '' : opt('Открываться быстрее', 'После включения компьютера TenseiM тихо подготовит свои файлы и закроется. Первый запуск станет быстрее, особенно с обычного жёсткого диска.', h('button', { class: 'sw', type: 'button', role: 'switch', 'aria-checked': String(!!sys.ready), 'aria-label': 'Открываться быстрее', onclick: () => send('warmUp', { on: !sys.ready }) })),
  sw('tray', 'Значок в трее', 'Живёт рядом с часами. Левой кнопкой открывает браузер, правой показывает меню.'),
  withPic('chromium', opt('Движок Chromium', 'WebView2 обновляется сам, вместе с Windows.', version)), reset,
  sub('Поддержка', 'chat'),
  withPic('telegram', opt('Что-то не работает или есть вопрос?', 'Напиши в Telegram, тебе ответят: @aethronhelp_bot', btn('Написать', go('https://t.me/aethronhelp_bot')))),
  opt('Отчёт для поддержки', 'Версия, Windows и ошибки с момента запуска. Адресов сайтов, почты и паролей там нет.', btn('Скопировать', () => send('report'))),
  h('h3', { class: 'corph' }, brand('aethron'), 'AETHRON Corporation'),
  product('tenseim', 'TenseiM', 'Браузер для Windows с темами и Game-режимом'), product('crowtone', 'Crowtone', 'Музыкальный плеер с медиатекой и плейлистами', 'https://crowtone.aethron.fun/'), product('fora', 'FORA Tweaks', 'Настройка Windows и игровые профили', 'https://fora-tweaks.aethron.fun/'),
  h('p', { class: 'sub gap' }, 'Браузер бесплатный. Ни профиль Crowtone, ни лицензия FORA PRO для него не нужны.')];
let copies = null, copiesAt = 0;
const copySect = () => { copies ||= []; if (Date.now() - copiesAt > 3000) { copiesAt = Date.now(); send('copies'); } return copies.length ? [sub('Запасные копии закладок', 'reborn'), h('p', { class: 'sub' }, 'Раз в день, если закладки изменились, TenseiM делает их копию. И ещё одну перед тем, как включить синхронизацию. Хранится десять последних. Кнопка вернёт пропавшие закладки, а нынешние не тронет.'), ...copies.map(c => opt(c.day, plural(c.n, 'закладка', 'закладки', 'закладок'), twice('Вернуть', () => send('copyTake', { copy: c.id }))))] : []; };
let impM = true, impH = true, impSel = null, impBusy = false, impApart = false;
function importSect() {
  if (!imports) { send('imports'); return [h('p', { class: 'sub' }, 'Ищу другие браузеры…')]; }
  const tog = (name, get, flip) => opt(name, '', h('button', { class: 'sw', type: 'button', role: 'switch', 'aria-checked': String(get()), 'aria-label': name, onclick: e => { const b = e.currentTarget; flip(); b.setAttribute('aria-checked', get()); } }));
  const kinds = [...new Set(imports.map(x => x.kind))], none = [['chrome', 'Google Chrome'], ['firefox', 'Mozilla Firefox'], ['edge', 'Microsoft Edge']].filter(k => !kinds.includes(k[0])), n = impSel.size;
  const pick = x => h('button', { type: 'button', role: 'checkbox', 'aria-checked': String(impSel.has(x.id)), class: impSel.has(x.id) ? 'on' : '', disabled: impBusy, onclick: () => { impSel.has(x.id) ? impSel.delete(x.id) : impSel.add(x.id); redrawTab('import'); } }, brandPic(x.kind), h('span', {}, h('b', {}, x.browser), h('small', {}, x.name), h('small', {}, impNote[x.id] || 'Последний раз открыт: ' + ago(x.at))), h('i', { class: 'box' }, impSel.has(x.id) ? icon('tick') : null));
  const go = btn(impBusy ? 'Переношу…' : n > 1 ? `Перенести ${plural(n, 'профиль', 'профиля', 'профилей')}` : 'Перенести', () => { if (!impM && !impH) { toast('Включи закладки или историю'); return; } impBusy = true; impSel.forEach(id => { impNote[id] = 'Переношу…'; }); redrawTab('import'); send('import', { from: [...impSel], marks: impM, history: impH, apart: impApart }); }); go.classList.add('main'); go.disabled = !n || impBusy;
  return [h('p', { class: 'sub' }, 'Отметь нужные профили. Данные копируются, в другом браузере ничего не поменяется. Если перенести ещё раз, двойников не будет.'),
    sub('Откуда', 'copy'), imports.length ? h('div', { class: 'imp' }, kinds.flatMap(k => imports.filter(x => x.kind === k).map(pick))) : null, none.length ? h('p', { class: 'sub nofind' }, none.map(k => brandPic(k[0])), 'Не нашёл на этом компьютере: ' + none.map(k => k[1]).join(', ') + '.') : null,
    ...(imports.length ? [sub('Что перенести', 'star'), tog('Закладки', () => impM, () => { impM = !impM; }), tog('История', () => impH, () => { impH = !impH; }),
      opt('Куда', impApart ? 'Для каждого выбранного профиля появится отдельный профиль TenseiM.' : 'Всё добавится к закладкам и истории этого окна.', h('div', { class: 'seg gb' }, [[false, 'В этот профиль'], [true, 'В новые профили']].map(([v, t]) => h('button', { type: 'button', class: 'g' + (impApart === v ? ' on' : ''), 'aria-pressed': String(impApart === v), onclick: () => { impApart = v; redrawTab('import'); } }, t)))), h('div', { class: 'btns synbtn' }, go)] : []), ...copySect(),
    sub('Пароли', 'key'), h('p', { class: 'sub' }, 'Пароли переносятся отдельно, файлом. А на сайтах придётся войти заново.'), h('div', { class: 'btns synbtn' }, btn('Перенести пароли', () => { pwHow = true; tab = 'pass'; drawSettings(true); }))];
}
