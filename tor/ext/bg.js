// Эту страницу открывает сам браузер, скрытно. Сайтам и чужим расширениям она недоступна, поэтому команд со стороны не бывает.
// port: порт Tor на этом компьютере, 0: открывать сайты напрямую. В ответе то, что движок действительно применил.
const N = chrome.privacy.network;
const put = (o, value) => new Promise(done => { const end = () => done(chrome.runtime.lastError ? chrome.runtime.lastError.message : ''); value === null ? o.clear({ scope: 'regular' }, end) : o.set({ value, scope: 'regular' }, end); });
const look = o => new Promise(done => o.get({}, v => done(v.value)));
const near = ['<local>', '127.0.0.1/8', '[::1]', '10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'];
async function apply(port) {
  const on = port > 0, bad = [
    // Имена сайтов ищет сам Tor, поэтому провайдер не видит, что открывают. WebRTC и угадывание адресов мимо Tor закрыты.
    await put(N.webRTCIPHandlingPolicy, on ? 'disable_non_proxied_udp' : null),
    await put(N.networkPredictionEnabled, on ? false : null),
    await put(chrome.proxy.settings, on ? { mode: 'fixed_servers', rules: { singleProxy: { scheme: 'socks5', host: '127.0.0.1', port }, bypassList: near } } : null)
  ].filter(Boolean);
  const p = await look(chrome.proxy.settings), one = p.rules && p.rules.singleProxy;
  return { mode: p.mode, port: p.mode === 'fixed_servers' && one ? one.port : 0, rtc: await look(N.webRTCIPHandlingPolicy), bad: bad.join('; ') };
}
let queue = Promise.resolve();
const point = port => queue = queue.then(() => apply(port)).catch(e => ({ port: -1, bad: String(e) }));