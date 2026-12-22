'use strict';
// Кнопка VPN: установка Proton VPN, его окошко и честный показ, включён ли он сейчас.
let vpnS = { have: false, busy: false }, vpnOn = false, vpnAt = 0, vpnWarn = 0;
const bVpn = h('button', { type: 'button', class: 'ib g', id: 'bVpn', 'data-pop': 1, 'aria-label': 'VPN', onclick: () => vpnTap() }, h('span', {}, 'VPN'));
bDl.before(bVpn);
function drawVpn() { bVpn.hidden = !S.vpnBtn; bVpn.classList.toggle('live', !!vpnOn); bVpn.title = !vpnS.have ? 'VPN: подключить' : vpnOn ? 'VPN включён' : vpnOn === null ? 'VPN: состояние видно в окошке' : 'VPN выключен'; bVpn.setAttribute('aria-label', bVpn.title); }
// Состояние спрашиваем у движка через блокировщик: видно настоящее подключение, а не то, что было нажато
async function vpnAsk() {
  vpnAt = Date.now(); let m = null;
  if (vpnS.have && shieldId) try { m = await chrome.runtime.sendMessage(shieldId, { vpn: 1 }); } catch { }
  // Блокировщик выключен: спросить некого, и мы не притворяемся, что VPN выключен
  const on = !vpnS.have ? false : m == null ? null : m === 'fixed_servers' || m === 'pac_script'; if (on !== vpnOn) { vpnOn = on; vpnWarn = 0; } drawVpn(); vpnPriv();
}
function vpnPriv() { const t = cur(); if (vpnOn !== false && t?.priv && vpnWarn !== t.id) { vpnWarn = t.id; toast('Приватные вкладки идут мимо VPN: сайты увидят твой настоящий адрес', 'Понятно', () => { }); } }
function vpnTap() {
  if (vpnS.have) { closePop(); const r = bVpn.getBoundingClientRect(); send('vpn', { x: Math.min(innerWidth - 8, r.right + 60), y: r.bottom + 6 }); return; }
  if (openPop('vpn', under(bVpn, 330), 330, [h('div', { class: 'sform', id: 'vpnBox' })], 'site-pop')) vpnFill();
}
function vpnFill(error) {
  const b = $('vpnBox'); if (!b) return;
  b.replaceChildren(...[h('b', {}, 'Бесплатный VPN'), h('p', { class: 'sub' }, 'TenseiM скачает официальное расширение Proton VPN из магазина Chrome (около 3 МБ) и проверит его подпись.'),
    h('p', { class: 'sub' }, 'Нужен бесплатный аккаунт Proton. Вход идёт на сайте Proton, TenseiM не видит пароль. Защищён только браузер, приватные вкладки идут мимо VPN.'), error ? h('p', { class: 'err' }, 'Не получилось: ' + error) : null,
    btn(vpnS.busy ? `Скачиваю… ${Math.max(0, vpnS.step || 0)}%` : error ? 'Попробовать ещё раз' : 'Скачать Proton VPN', () => { if (!vpnS.busy) send('vpnGet'); })].filter(Boolean));
  sendLayout();
}
ON.vpn = m => { const was = vpnS; vpnS = m; if (popKey === 'vpn') { if (m.have) { closePop(); if (was.busy) vpnTap(); } else vpnFill(m.error); } bVpn.classList.toggle('on', !!m.open); vpnAsk(); if (cur()?.url === 'tensei:settings' && was.have !== m.have) drawSettings(false); };
const vpnTabs = ON.tabs, vpnShield = ON.shield;
ON.tabs = m => { vpnTabs(m); drawVpn(); vpnPriv(); if (vpnS.have && Date.now() - vpnAt > 20000) vpnAsk(); };
ON.shield = m => { vpnShield(m); vpnAsk(); };
addEventListener('focus', () => { if (vpnS.have) vpnAsk(); });
const vpnRow = () => vpnS.have ? opt('Proton VPN', 'Удаление выйдет из аккаунта Proton в браузере, сайты снова будут открываться напрямую.', h('div', { class: 'btns' }, btn('Удалить VPN', () => send('vpnDrop')))) : null;
