'use strict';
// Раздел «О приложении»: обновления, связь с Windows. Раздел «Перенос данных».

let sys = { def: false, auto: false, ver: '' }, upd = { state: '' }, imports = null, impNote = {};
const redrawTab = t => { if (cur()?.url === 'tensei:settings' && tab === t) drawSettings(false); };
Object.assign(ON, {
  sys(m) { sys = m; redrawTab('about'); },
  upd(m) {
    const p = upd; upd = m; if (m.state !== 'found' || !m.quiet) $('news')?.remove(); if (m.state === 'load' && p.state === 'load' && $('updText')) { put($('updText'), updText()); return; } redrawTab('about');
    if (m.state === 'found' && m.quiet && !(cur()?.url === 'tensei:settings' && tab === 'about')) newsToast();
  },
  imports(m) { imports = m.list; if (!impSel) impSel = new Set(imports.length === 1 ? [imports[0].id] : []); redrawTab("import"); },
  imported(m) { if (!m.id) { impBusy = false; impSel = new Set(); } else impNote[m.id] = m.error ? m.error : (m.who ? `Создан профиль «${m.name}». ` : "") + (m.marks || m.hist ? `Перенесено: ${plural(m.marks, "закладка", "закладки", "закладок")}, ${plural(m.hist, "запись", "записи", "записей")} истории.` : "Всё уже перенесено, нового нет."); redrawTab("import"); }
});
const updText = () => ({ check: 'Проверяю…', latest: `У тебя последняя версия — ${sys.ver}.`, found: `Вышла версия ${upd.ver}. Архив ${sizeOf(upd.size)}, закладки и настройки останутся.`, load: `Скачиваю версию ${upd.ver}: ${upd.p || 0}%`, ready: `Версия ${upd.ver} установлена. Она включится после перезапуска, вкладки вернутся.`, error: 'Не получилось: ' + upd.text }[upd.state] || 'TenseiM сам проверяет обновления на GitHub при запуске.');
const updBtn = () => upd.state === 'found' ? btn('Обновить', () => send('updGo')) : upd.state === 'ready' ? btn('Перезапустить', () => send('updRestart')) : ['check', 'load'].includes(upd.state) ? null : btn('Проверить обновления', () => send('updCheck'));
function newsToast() {
  $('news')?.remove(); const e = h('div', { id: 'news', class: 'float', role: 'status' }, h('div', {}, h('b', {}, 'Вышла версия ' + upd.ver), h('div', { class: 'sub' }, 'Закладки и настройки останутся.')), btn('Обновить', () => { end(); tab = 'about'; shown = ''; send('open', { page: 'settings' }); send('updGo'); }), h('button', { type: 'button', class: 'ib', title: 'Не сейчас', 'aria-label': 'Не сейчас', onclick: () => end() }, icon('x')));
  const end = () => { e.remove(); sendLayout(); }; document.body.append(e); decorate(e); e.style.left = innerWidth - e.offsetWidth - 24 + 'px'; e.style.top = innerHeight - e.offsetHeight - 24 + 'px'; sendLayout(); setTimeout(() => e.isConnected && end(), 15000);
}
const brand = n => h('img', { src: `brand/${n}.svg`, alt: '', draggable: false }), go = url => () => send('newTab', { url });
const product = (pic, name, what, url) => h('li', {}, brand(pic), h('div', {}, h('b', {}, name), h('span', { class: 'sub' }, what)), url ? btn('Открыть', go(url)) : h('span', { class: 'chip on' }, 'Это приложение'));
const aboutSect = () => [
  h('div', { class: 'abtop' }, brand('tenseim'), h('div', {}, h('b', {}, 'TenseiM'), h('span', { class: 'sub' }, 'TenseiM — продукт AETHRON')), h('span', { class: 'chip' }, 'Версия ' + sys.ver)),
  h('div', { class: 'abrow' }, h('p', { id: 'updText', role: 'status' }, upd.state ? updText() : S.updates ? 'TenseiM сам проверяет обновления на GitHub при запуске. Новая версия ставится только по твоей кнопке.' : 'Проверка при запуске выключена, новую версию можно поискать вручную.'), updBtn() || ''),
  h('div', { class: 'abrow' }, h('p', {}, 'Что-то не работает? Скопируй отчёт и пришли его в поддержку. В нём версия, Windows и ошибки этого запуска, без адресов сайтов, почты и паролей.'), btn('Скопировать отчёт', () => send('report'))),
  h('div', { class: 'corph' }, brand('aethron'), h('h3', {}, 'Корпорация AETHRON')),
  h('ul', { class: 'corp' }, product('tenseim', 'TenseiM', 'Браузер для Windows с темами и Game-режимом'), product('crowtone', 'Crowtone', 'Музыкальный плеер с медиатекой и плейлистами', 'https://electrontweaks.shop/crowtone'), product('fora', 'FORA Tweaks', 'Настройка Windows и игровые профили', 'https://electrontweaks.shop/electron-tweaks')),
  h('p', { class: 'sub' }, 'Продукты независимы: браузер бесплатный, профиль Crowtone и лицензия FORA PRO для него не нужны.'),
  h('button', { type: 'button', class: 'abhelp', onclick: go('https://t.me/aethronhelp_bot') }, h('i', {}, icon('send')), h('span', {}, h('b', {}, 'Есть вопросы? Нужна помощь?'), h('small', {}, 'Напиши в поддержку в Telegram: @aethronhelp_bot')), icon('fwd')),
  h('h3', {}, 'Система'), sw('updates', 'Проверять обновления при запуске', ''),
  opt('Браузер по умолчанию', sys.def ? 'Ссылки из других программ открываются в TenseiM.' : 'Откроется окно Windows. Нажми в нём «Установить по умолчанию».', sys.def ? h('span', { class: 'sub' }, 'Уже выбран') : btn('Сделать основным', () => send('defBrowser'))),
  opt('Запускать вместе с Windows', 'TenseiM откроется сам после входа в систему.', h('button', { class: 'sw', type: 'button', role: 'switch', 'aria-checked': String(sys.auto), 'aria-label': 'Запускать вместе с Windows', onclick: () => send('autorun', { on: !sys.auto }) })),
  opt('Движок Chromium', 'WebView2 обновляется вместе с Windows.', version)];
let impM = true, impH = true, impSel = null, impBusy = false, impApart = false;
function importSect() {
  if (!imports) { send('imports'); return [h('p', { class: 'sub' }, 'Ищу другие браузеры…')]; }
  const tog = (name, get, flip) => opt(name, '', h('button', { class: 'sw', type: 'button', role: 'switch', 'aria-checked': String(get()), 'aria-label': name, onclick: e => { const b = e.currentTarget; flip(); b.setAttribute('aria-checked', get()); } }));
  const kinds = [...new Set(imports.map(x => x.kind))], none = [['chrome', 'Google Chrome'], ['firefox', 'Mozilla Firefox'], ['edge', 'Microsoft Edge']].filter(k => !kinds.includes(k[0])).map(k => k[1]), n = impSel.size;
  const pick = x => h('button', { type: 'button', role: 'checkbox', 'aria-checked': String(impSel.has(x.id)), class: impSel.has(x.id) ? 'on' : '', disabled: impBusy, onclick: () => { impSel.has(x.id) ? impSel.delete(x.id) : impSel.add(x.id); redrawTab('import'); } }, h('i', { class: 'box' }, impSel.has(x.id) ? icon('tick') : null), h('span', {}, h('b', {}, x.name), h('small', {}, impNote[x.id] || 'Последний раз открыт: ' + ago(x.at))));
  const go = btn(impBusy ? 'Переношу…' : n > 1 ? `Перенести ${plural(n, 'профиль', 'профиля', 'профилей')}` : 'Перенести', () => { if (!impM && !impH) { toast('Включи закладки или историю'); return; } impBusy = true; impSel.forEach(id => { impNote[id] = 'Переношу…'; }); redrawTab('import'); send('import', { from: [...impSel], marks: impM, history: impH, apart: impApart }); }); go.classList.add('main'); go.disabled = !n || impBusy;
  return [h('p', { class: 'sub' }, 'Отметь профили, которые нужны. Данные копируются, в другом браузере ничего не меняется, повторный перенос не создаёт двойников.'),
    ...kinds.flatMap(k => [h('h4', {}, imports.find(x => x.kind === k).browser), h('div', { class: 'imp' }, imports.filter(x => x.kind === k).map(pick))]), none.length ? h('p', { class: 'sub' }, 'Не найдены на этом компьютере: ' + none.join(', ') + '.') : null,
    ...(imports.length ? [tog('Закладки', () => impM, () => { impM = !impM; }), tog('История', () => impH, () => { impH = !impH; }),
      opt('Куда', impApart ? 'Для каждого выбранного профиля появится свой профиль TenseiM.' : 'Всё добавится к закладкам и истории этого окна.', h('div', { class: 'seg gb' }, [[false, 'В этот профиль'], [true, 'В новые профили']].map(([v, t]) => h('button', { type: 'button', class: 'g' + (impApart === v ? ' on' : ''), 'aria-pressed': String(impApart === v), onclick: () => { impApart = v; redrawTab('import'); } }, t)))), h('div', { class: 'btns synbtn' }, go)] : []), 
    h('p', { class: 'sub gap' }, 'Пароли и входы на сайты перенести нельзя: другие браузеры хранят их зашифрованными, а движок не принимает пароли извне. Войди на сайт один раз, и TenseiM предложит сохранить пароль, если это включено в «Приватности».')];
}
