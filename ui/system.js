'use strict';
// Раздел «О браузере»: обновления, связь с Windows. Раздел «Перенос данных».

let sys = { def: false, auto: false, ver: '' }, upd = { state: '' }, imports = null, impNote = {};
const redrawTab = t => { if (cur()?.url === 'tensei:settings' && tab === t) drawSettings(false); };
Object.assign(ON, {
  sys(m) { sys = m; redrawTab('about'); },
  upd(m) {
    const p = upd; upd = m; if (m.state !== 'found' || !m.quiet) $('news')?.remove(); if (m.state === 'load' && p.state === 'load' && $('updText')) { put($('updText'), updText()); return; } redrawTab('about');
    if (m.state === 'found' && m.quiet && !(cur()?.url === 'tensei:settings' && tab === 'about')) newsToast();
  },
  imports(m) { imports = m.list; redrawTab('import'); },
  imported(m) { impNote[m.id] = m.error || (m.marks || m.hist ? `Перенесено: ${plural(m.marks, 'закладка', 'закладки', 'закладок')}, ${plural(m.hist, 'запись', 'записи', 'записей')} истории.` : 'Всё уже перенесено, нового нет.'); redrawTab('import'); }
});
const updText = () => ({ check: 'Проверяю…', latest: `У тебя последняя версия — ${sys.ver}.`, found: `Вышла версия ${upd.ver}. Архив ${sizeOf(upd.size)}, закладки и настройки останутся.`, load: `Скачиваю версию ${upd.ver}: ${upd.p || 0}%`, ready: `Версия ${upd.ver} установлена. Она включится после перезапуска, вкладки вернутся.`, error: 'Не получилось: ' + upd.text }[upd.state] || 'TenseiM сам проверяет обновления на GitHub при запуске.');
const updBtn = () => upd.state === 'found' ? btn('Обновить', () => send('updGo')) : upd.state === 'ready' ? btn('Перезапустить', () => send('updRestart')) : ['check', 'load'].includes(upd.state) ? null : btn('Проверить обновления', () => send('updCheck'));
function newsToast() {
  $('news')?.remove(); const e = h('div', { id: 'news', class: 'float', role: 'status' }, h('div', {}, h('b', {}, 'Вышла версия ' + upd.ver), h('div', { class: 'sub' }, 'Закладки и настройки останутся.')), btn('Обновить', () => { end(); tab = 'about'; shown = ''; send('open', { page: 'settings' }); send('updGo'); }), h('button', { type: 'button', class: 'ib', title: 'Не сейчас', 'aria-label': 'Не сейчас', onclick: () => end() }, icon('x')));
  const end = () => { e.remove(); sendLayout(); }; document.body.append(e); decorate(e); e.style.left = innerWidth - e.offsetWidth - 24 + 'px'; e.style.top = innerHeight - e.offsetHeight - 24 + 'px'; sendLayout(); setTimeout(() => e.isConnected && end(), 15000);
}
const aboutSect = () => [
  h('div', { class: 'about' }, logo(), h('span', { class: 'chip' }, 'Версия ' + sys.ver)), h('p', { class: 'sub' }, 'Тенсей (転生) значит «перерождение».'),
  h('div', { class: 'opt' }, h('div', { id: 'updText', role: 'status' }, updText()), updBtn() || ''), sw('updates', 'Проверять при запуске', 'Новая версия ставится только по твоей кнопке.'),
  opt('Браузер по умолчанию', sys.def ? 'Ссылки из других программ открываются в TenseiM.' : 'Откроется окно Windows. Нажми в нём «Установить по умолчанию».', sys.def ? h('span', { class: 'sub' }, 'Уже выбран') : btn('Сделать основным', () => send('defBrowser'))),
  opt('Запускать вместе с Windows', 'TenseiM откроется сам после входа в систему.', h('button', { class: 'sw', type: 'button', role: 'switch', 'aria-checked': String(sys.auto), 'aria-label': 'Запускать вместе с Windows', onclick: () => send('autorun', { on: !sys.auto }) })),
  opt('Движок Chromium', 'WebView2 обновляется вместе с Windows.', version)];
let impM = true, impH = true;
function importSect() {
  if (!imports) send('imports');
  const tog = (name, get, flip) => opt(name, '', h('button', { class: 'sw', type: 'button', role: 'switch', 'aria-checked': String(get()), 'aria-label': name, onclick: e => { const b = e.currentTarget; flip(); b.setAttribute('aria-checked', get()); } }));
  return [h('p', { class: 'sub' }, 'Данные копируются, в другом браузере ничего не меняется. Повторный перенос не создаёт двойников.'), tog('Закладки', () => impM, () => { impM = !impM; }), tog('История', () => impH, () => { impH = !impH; }),
    ...(imports || []).map(b => opt(b.name, impNote[b.id] || (b.have ? 'Найден на этом компьютере.' : 'На этом компьютере не найден.'), b.have ? btn('Перенести', () => { if (!impM && !impH) { toast('Включи закладки или историю'); return; } impNote[b.id] = 'Переношу…'; redrawTab('import'); send('import', { from: b.id, marks: impM, history: impH }); }) : '')),
    h('p', { class: 'sub gap' }, 'Пароли и входы на сайты перенести нельзя: Chrome и Firefox хранят их зашифрованными, а движок не принимает пароли извне. Войди на сайт один раз, и TenseiM предложит сохранить пароль, если это включено в «Приватности».')];
}
