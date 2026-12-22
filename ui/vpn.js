'use strict';
// Встроенный VPN: одна кнопка и выбор страны. Состояние приходит от браузера, здесь только показ.
let vpnS = { state: 'off', cc: '', list: [], live: false }, vpnPage = 'main', vpnFind = '';
const landNames = new Intl.DisplayNames(['ru'], { type: 'region' }), land = cc => cc ? landNames.of(cc.toUpperCase()) : 'Любая страна';
const bVpn = h('button', { type: 'button', class: 'ib g', id: 'bVpn', 'data-pop': 1, 'aria-label': 'VPN', onclick: () => vpnTap() }, h('span', {}, 'VPN'));
bDl.before(bVpn);
function drawVpn() {
  const s = vpnS.state; bVpn.hidden = !S.vpnBtn && s === 'off' && !vpnS.live; // включённый VPN не прячем
  bVpn.classList.toggle('live', s === 'on'); bVpn.classList.toggle('wait', s === 'wait'); bVpn.classList.toggle('still', s === 'wait' && S.anim === 'off'); bVpn.classList.toggle('bad', s === 'error');
  bVpn.title = s === 'on' ? 'VPN включён: ' + land(vpnS.real) : s === 'wait' ? 'VPN подключается' : s === 'error' ? 'VPN не подключился' : 'VPN выключен'; bVpn.setAttribute('aria-label', bVpn.title);
}
function vpnTap() { vpnPage = 'main'; vpnFind = ''; if (openPop('vpn', under(bVpn, 320), 320, [h('div', { id: 'vpnBox' })], 'vpn-pop')) { bVpn.classList.add('on'); vpnFill(); } }
const flag = cc => h('i', { class: 'land' }, cc ? cc.toUpperCase() : icon('open'));
function vpnFill() {
  const b = $('vpnBox'); if (!b) return; const s = vpnS.state;
  if (vpnPage === 'list') { vpnLands(b); return; }
  const say = s === 'on' ? ['VPN включён', 'Сайты видят: ' + land(vpnS.real) + (vpnS.ip ? ', ' + vpnS.ip : '') + (vpnS.cc && vpnS.real !== vpnS.cc ? '. Свободного сервера в выбранной стране не нашлось' : '')]
    : s === 'wait' ? [vpnS.step >= 100 ? 'Меняю адрес…' : 'Подключаюсь…', vpnS.step >= 100 ? 'Несколько секунд' : (vpnS.step || 0) + '%. Первый раз это может занять до минуты']
    : s === 'error' ? ['Не получилось', vpnS.error[0].toUpperCase() + vpnS.error.slice(1).replace(/\.$/, '') + '.' + (vpnS.live ? ' Сайты закрыты, чтобы не показать твой настоящий адрес.' : '')] : ['VPN выключен', 'Сайты видят твой настоящий адрес'];
  const big = h('button', { type: 'button', class: 'vpn-go ' + s, 'aria-label': s === 'off' || s === 'error' ? 'Включить VPN' : 'Выключить VPN', 'aria-pressed': String(s === 'on'), onclick: () => send(s === 'off' || s === 'error' ? 'vpnOn' : 'vpnOff', { cc: vpnS.cc }) }, icon('power'));
  big.style.setProperty('--p', s === 'on' ? 100 : s === 'wait' ? Math.max(6, vpnS.step || 0) : 0);
  b.replaceChildren(...[big, h('b', { role: 'status' }, say[0]), h('p', { class: 'sub' + (s === 'error' ? ' err' : '') }, say[1]),
    h('button', { type: 'button', class: 'vpn-row g', onclick: () => { vpnPage = 'list'; vpnFill(); } }, flag(vpnS.cc), h('span', {}, h('small', {}, 'Страна'), land(vpnS.cc)), icon('fwd')),
    s === 'on' ? h('div', { class: 'btns' }, btn('Новый адрес', () => send('vpnCc', { cc: vpnS.cc })), btn('Обновить страницу', () => { closePop(); send('reload'); })) : null,
    s === 'error' && vpnS.live ? btn('Выключить VPN', () => send('vpnOff')) : null,
    h('p', { class: 'sub note' }, 'Бесплатно, через сеть Tor. Медленнее обычного, некоторые сайты просят проверку или не пускают. Защищён только браузер.')].filter(Boolean));
  sendLayout();
}
function vpnLands(b) {
  const q = vpnFind.trim().toLowerCase(), all = [...new Set([...vpnS.list, vpnS.cc].filter(Boolean))].map(cc => [cc, land(cc)]).sort((x, y) => x[1].localeCompare(y[1], 'ru'));
  const pick = cc => { vpnPage = 'main'; vpnFind = ''; if (cc !== vpnS.cc) { vpnS.cc = cc; send('vpnCc', { cc }); } vpnFill(); };
  const row = (cc, name) => h('button', { type: 'button', class: 'vpn-row g', 'aria-pressed': String(cc === vpnS.cc), onclick: () => pick(cc) }, flag(cc), h('span', {}, name), cc === vpnS.cc ? icon('tick') : null);
  const rows = () => { const r = all.filter(x => !vpnFind.trim() || x[1].toLowerCase().includes(vpnFind.trim().toLowerCase())).map(x => row(...x)); return [...(vpnFind.trim() ? [] : [row('', 'Любая страна (быстрее всего)')]), ...r, ...(r.length ? [] : [h('p', { class: 'sub' }, 'Такой страны сейчас нет')])]; };
  const list = h('div', { class: 'vpn-list' }, rows()), find = h('input', { class: 'field', type: 'text', placeholder: 'Найти страну', 'aria-label': 'Найти страну', value: vpnFind, oninput: e => { vpnFind = e.target.value; list.replaceChildren(...rows()); } });
  b.replaceChildren(h('div', { class: 'vpn-head' }, ib('back', 'Назад к VPN', () => { vpnPage = 'main'; vpnFind = ''; vpnFill(); }), h('b', {}, 'Страна')), find, list); sendLayout(); find.focus();
}
ON.vpn = m => {
  const was = vpnS; vpnS = m; drawVpn(); if (popKey === 'vpn' && vpnPage === 'main') vpnFill(); if (was.state === m.state) return;
  if (m.state === 'on' && popKey !== 'vpn') toast('VPN включён: ' + land(m.real), 'Обновить страницу', () => send('reload'));
  if (m.state === 'error' && popKey !== 'vpn') toast('VPN: ' + m.error, 'Открыть', () => { if (popKey !== 'vpn') vpnTap(); });
  if (m.state === 'off' && was.state === 'wait') toast('VPN выключен, сайты видят твой настоящий адрес');
};
const vpnTabs = ON.tabs; ON.tabs = m => { vpnTabs(m); drawVpn(); };